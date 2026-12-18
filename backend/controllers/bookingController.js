const mongoose = require("mongoose");
const Hotel = require("../models/Hotel");
const Booking = require("../models/Booking");

// =========================================================
// PAYMENT METHODS
// =========================================================

const PAYMENT_METHODS = {
  demo: "Demo Payment",
  pay_at_hotel: "Pay at Hotel",
  bank_transfer: "Bank Transfer",
};

// =========================================================
// HELPER FUNCTIONS
// =========================================================

const getUserId = (req) => req.user?._id || req.user?.id;

const normalizePaymentMethod = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const isDemoPayment = (booking) => {
  const provider = normalizePaymentMethod(booking.paymentProvider);
  const method = normalizePaymentMethod(booking.paymentMethod);

  return (
    provider === "demo" ||
    provider === "demo_payment" ||
    method === "demo" ||
    method === "demo_payment"
  );
};

const getPaymentSubmissionStatus = (booking) =>
  Boolean(
    booking.paymentReference ||
    booking.bankTransferReference ||
    booking.paymentSubmittedAt,
  );

// =========================================================
// CREATE BOOKING
// =========================================================

exports.createBooking = async (req, res) => {
  try {
    const { hotelId, checkIn, checkOut, guests, rooms, phoneNumber } =
      req.body || {};

    const paymentProvider =
      req.body?.paymentProvider || req.body?.paymentMethod;

    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!hotelId || !checkIn || !checkOut) {
      return res.status(400).json({
        success: false,
        message: "Hotel, check-in and check-out dates are required.",
      });
    }

    if (!isValidId(hotelId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid hotel ID.",
      });
    }

    const normalizedPhoneNumber = String(phoneNumber || "").trim();

    if (!normalizedPhoneNumber) {
      return res.status(400).json({
        success: false,
        message: "Phone number is required.",
      });
    }

    if (!/^\+?[0-9\s()-]{7,20}$/.test(normalizedPhoneNumber)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid phone number.",
      });
    }

    const selectedPaymentMethod = normalizePaymentMethod(paymentProvider);

    if (
      !Object.prototype.hasOwnProperty.call(
        PAYMENT_METHODS,
        selectedPaymentMethod,
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid payment method.",
        allowedMethods: Object.keys(PAYMENT_METHODS),
      });
    }

    const guestCount = Number(guests);
    const roomCount = Number(rooms);

    if (!Number.isInteger(guestCount) || guestCount < 1) {
      return res.status(400).json({
        success: false,
        message: "Guests must be at least 1.",
      });
    }

    if (!Number.isInteger(roomCount) || roomCount < 1) {
      return res.status(400).json({
        success: false,
        message: "Rooms must be at least 1.",
      });
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    if (
      Number.isNaN(checkInDate.getTime()) ||
      Number.isNaN(checkOutDate.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking dates.",
      });
    }

    if (checkOutDate <= checkInDate) {
      return res.status(400).json({
        success: false,
        message: "Check-out must be after check-in.",
      });
    }

    const hotel = await Hotel.findById(hotelId);

    if (!hotel) {
      return res.status(404).json({
        success: false,
        message: "Hotel not found.",
      });
    }

    const availableRooms = Number(hotel.rooms) || 0;

    if (roomCount > availableRooms) {
      return res.status(400).json({
        success: false,
        message: `Only ${availableRooms} rooms available.`,
      });
    }

    const millisecondsPerDay = 1000 * 60 * 60 * 24;

    const nights = Math.ceil(
      (checkOutDate.getTime() - checkInDate.getTime()) / millisecondsPerDay,
    );

    const pricePerNight = Number(hotel.price) || 0;
    const totalPrice = pricePerNight * nights * roomCount;

    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid hotel booking price.",
      });
    }

    const booking = await Booking.create({
      user: userId,
      hotel: hotel._id,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      guests: guestCount,
      rooms: roomCount,
      phoneNumber: normalizedPhoneNumber,
      totalPrice,
      status: "pending",
      paymentProvider: selectedPaymentMethod,
      paymentMethod: PAYMENT_METHODS[selectedPaymentMethod],
      paymentStatus: "pending",
      paymentCurrency: "ETB",
    });

    const populatedBooking = await Booking.findById(booking._id)
      .populate("user", "name email")
      .populate("hotel", "name location price image");

    return res.status(201).json({
      success: true,
      message: "Booking created successfully.",
      booking: populatedBooking,
      summary: {
        hotel: hotel.name,
        pricePerNight,
        nights,
        guests: guestCount,
        rooms: roomCount,
        totalPrice,
        paymentProvider: selectedPaymentMethod,
        paymentMethod: PAYMENT_METHODS[selectedPaymentMethod],
        paymentStatus: "pending",
      },
    });
  } catch (error) {
    console.error("CREATE BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to create booking.",
    });
  }
};

// =========================================================
// GET MY BOOKINGS
// =========================================================

exports.getMyBookings = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const bookings = await Booking.find({ user: userId })
      .populate("hotel")
      .sort({ createdAt: -1 });

    return res.status(200).json(bookings);
  } catch (error) {
    console.error("GET MY BOOKINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to get bookings.",
    });
  }
};

// =========================================================
// GET SINGLE BOOKING
// =========================================================

exports.getBookingById = async (req, res) => {
  try {
    const bookingId = req.params.id;

    if (!isValidId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findById(bookingId)
      .populate("hotel")
      .populate("user", "name email");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const userId = getUserId(req);
    const role = String(req.user?.role || "").toLowerCase();

    if (role === "hoteladmin" || role === "hotel_admin") {
      const hotel = await Hotel.findOne({ hotelAdmin: userId });

      if (!hotel || booking.hotel?._id?.toString() !== hotel._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this booking.",
        });
      }
    } else if (
      role !== "admin" &&
      (!userId || booking.user?._id?.toString() !== userId.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this booking.",
      });
    }

    return res.status(200).json(booking);
  } catch (error) {
    console.error("GET BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to get booking.",
    });
  }
};

// =========================================================
// CANCEL BOOKING
// =========================================================

exports.deleteBooking = async (req, res) => {
  try {
    console.log("\n========== CANCEL BOOKING REQUEST ==========");

    const bookingId = req.params.id;

    console.log("BOOKING ID:", bookingId);
    console.log("REQUEST USER:", req.user?._id);
    console.log("REQUEST ROLE:", req.user?.role);

    if (!isValidId(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const userId = getUserId(req);
    const role = String(req.user?.role || "").toLowerCase();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    // DEBUGGING INFORMATION
    console.log("BOOKING USER:", String(booking.user));
    console.log("LOGGED-IN USER:", String(userId));
    console.log("BOOKING STATUS:", booking.status);
    console.log("PAYMENT PROVIDER:", booking.paymentProvider);
    console.log("PAYMENT METHOD:", booking.paymentMethod);
    console.log("PAYMENT STATUS:", booking.paymentStatus);

    // Verify booking ownership
    if (
      String(booking.user) !== String(userId) &&
      role !== "admin" &&
      role !== "superadmin"
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to cancel this booking.",
      });
    }

    if (booking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This booking is already cancelled.",
      });
    }

    const demoPayment = isDemoPayment(booking);

    console.log("IS DEMO PAYMENT:", demoPayment);

    // Demo payment cancellation
    if (demoPayment) {
      booking.status = "cancelled";
      booking.paymentStatus = "cancelled";
      booking.paymentNotes =
        "Demo booking cancelled. No real money was charged.";

      await booking.save();

      console.log("DEMO BOOKING CANCELLED:", booking._id);

      return res.status(200).json({
        success: true,
        message: "Demo booking cancelled successfully.",
        booking,
      });
    }

    // Prevent automatic cancellation of paid bookings
    if (booking.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message:
          "This booking has already been paid. Please contact support for cancellation and refund assistance.",
      });
    }

    // Prevent cancellation while payment is being verified
    if (
      getPaymentSubmissionStatus(booking) &&
      booking.paymentStatus === "pending"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payment is awaiting verification. Please contact the hotel before cancelling.",
      });
    }

    // Cancel unpaid booking
    booking.status = "cancelled";
    booking.paymentStatus = "cancelled";

    await booking.save();

    console.log("BOOKING CANCELLED SUCCESSFULLY:", booking._id);
    console.log("============================================\n");

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully.",
      booking,
    });
  } catch (error) {
    console.error("CANCEL BOOKING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to cancel booking.",
    });
  }
};

// =========================================================
// GET ALL BOOKINGS - ADMIN
// =========================================================

exports.getAllBookings = async (req, res) => {
  try {
    const role = String(req.user?.role || "").toLowerCase();

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (role !== "admin" && role !== "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required.",
      });
    }

    const bookings = await Booking.find()
      .populate("user", "name email")
      .populate("hotel", "name location price image")
      .sort({ createdAt: -1 });

    return res.status(200).json(bookings);
  } catch (error) {
    console.error("GET ALL BOOKINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to get all bookings.",
    });
  }
};

// =========================================================
// GET BOOKINGS FOR HOTEL ADMIN
// =========================================================

exports.getMyHotelBookings = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const hotel = await Hotel.findOne({ hotelAdmin: userId });

    if (!hotel) {
      return res.status(404).json({
        success: false,
        message: "No hotel is assigned to this hotel admin.",
      });
    }

    const bookings = await Booking.find({ hotel: hotel._id })
      .populate("user", "name email")
      .populate("hotel", "name location price image")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json(bookings);
  } catch (error) {
    console.error("GET HOTEL ADMIN BOOKINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to get hotel bookings.",
    });
  }
};

// =========================================================
// UPDATE BOOKING STATUS - HOTEL ADMIN
// =========================================================

exports.updateBookingStatus = async (req, res) => {
  try {
    const userId = getUserId(req);
    const role = String(req.user?.role || "").toLowerCase();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { status } = req.body || {};

    if (!["confirmed", "cancelled"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking status.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const hotel = await Hotel.findOne({ hotelAdmin: userId });

    if (!hotel || booking.hotel.toString() !== hotel._id.toString()) {
      if (role !== "admin" && role !== "superadmin") {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to manage this booking.",
        });
      }
    }

    if (booking.status === "cancelled" && status === "confirmed") {
      return res.status(400).json({
        success: false,
        message: "A cancelled booking cannot be confirmed again.",
      });
    }

    if (status === "cancelled") {
      const demoPayment = isDemoPayment(booking);

      if (booking.paymentStatus === "paid" && !demoPayment) {
        return res.status(400).json({
          success: false,
          message: "A refund process is required before cancellation.",
        });
      }

      if (
        !demoPayment &&
        getPaymentSubmissionStatus(booking) &&
        booking.paymentStatus === "pending"
      ) {
        return res.status(400).json({
          success: false,
          message: "Verify the submitted payment before cancelling.",
        });
      }

      booking.status = "cancelled";
      booking.paymentStatus = "cancelled";

      if (demoPayment) {
        booking.paymentNotes =
          "Demo booking cancelled. No real money was charged.";
      }
    } else {
      booking.status = "confirmed";
    }

    await booking.save();

    const updatedBooking = await Booking.findById(booking._id)
      .populate("user", "name email")
      .populate("hotel", "name location price image");

    return res.status(200).json({
      success: true,
      message: `Booking ${status} successfully.`,
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("UPDATE BOOKING STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to update booking status.",
    });
  }
};

// =========================================================
// SELECT BOOKING PAYMENT METHOD
// =========================================================

exports.selectBookingPaymentMethod = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (String(booking.user) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this booking.",
      });
    }

    if (booking.status === "cancelled" || booking.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This booking cannot be changed.",
      });
    }

    if (booking.paymentStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This booking is not awaiting payment.",
      });
    }

    const requestedMethod = normalizePaymentMethod(
      req.body?.paymentProvider || req.body?.paymentMethod,
    );

    if (
      !Object.prototype.hasOwnProperty.call(PAYMENT_METHODS, requestedMethod)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid payment method.",
        allowedMethods: Object.keys(PAYMENT_METHODS),
      });
    }

    booking.paymentProvider = requestedMethod;
    booking.paymentMethod = PAYMENT_METHODS[requestedMethod];
    booking.paymentCurrency = "ETB";

    await booking.save();

    return res.status(200).json({
      success: true,
      message: `${PAYMENT_METHODS[requestedMethod]} selected successfully.`,
      booking,
    });
  } catch (error) {
    console.error("SELECT PAYMENT METHOD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to select payment method.",
    });
  }
};

// =========================================================
// SUBMIT BANK TRANSFER DETAILS
// =========================================================

exports.submitBankTransferPayment = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const {
      bankTransferReference,
      bankName,
      accountHolderName,
      paymentProofUrl,
    } = req.body || {};

    if (!bankTransferReference || !String(bankTransferReference).trim()) {
      return res.status(400).json({
        success: false,
        message: "Bank transfer reference is required.",
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (String(booking.user) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to submit payment.",
      });
    }

    if (booking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Payment cannot be submitted for a cancelled booking.",
      });
    }

    if (normalizePaymentMethod(booking.paymentProvider) !== "bank_transfer") {
      return res.status(400).json({
        success: false,
        message: "This booking does not use bank transfer.",
      });
    }

    if (booking.paymentStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This booking cannot accept payment submission.",
      });
    }

    if (booking.paymentSubmittedAt || booking.bankTransferReference) {
      return res.status(400).json({
        success: false,
        message: "Payment details have already been submitted.",
      });
    }

    booking.bankTransferReference = String(bankTransferReference).trim();
    booking.bankName = bankName ? String(bankName).trim() : null;
    booking.accountHolderName = accountHolderName
      ? String(accountHolderName).trim()
      : null;
    booking.paymentProofUrl = paymentProofUrl
      ? String(paymentProofUrl).trim()
      : null;
    booking.paymentSubmittedAt = new Date();

    await booking.save();

    return res.status(200).json({
      success: true,
      message: "Bank transfer details submitted. Waiting for verification.",
      booking,
    });
  } catch (error) {
    console.error("SUBMIT BANK TRANSFER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to submit bank transfer details.",
    });
  }
};

// =========================================================
// VERIFY BANK TRANSFER / PAY AT HOTEL
// =========================================================

exports.verifyBookingPayment = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const hotel = await Hotel.findOne({ hotelAdmin: userId });

    if (!hotel) {
      return res.status(404).json({
        success: false,
        message: "No hotel is assigned to this hotel admin.",
      });
    }

    if (String(booking.hotel) !== String(hotel._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to verify this booking.",
      });
    }

    if (booking.status === "cancelled" || booking.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This booking cannot be verified.",
      });
    }

    if (booking.paymentStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This booking is not awaiting payment verification.",
      });
    }

    const provider = normalizePaymentMethod(booking.paymentProvider);

    if (provider === "bank_transfer") {
      if (!booking.bankTransferReference || !booking.paymentSubmittedAt) {
        return res.status(400).json({
          success: false,
          message: "The customer has not submitted bank transfer details.",
        });
      }
    } else if (provider !== "pay_at_hotel") {
      return res.status(400).json({
        success: false,
        message: "Only Bank Transfer and Pay at Hotel can be verified.",
      });
    }

    booking.paymentStatus = "paid";
    booking.status = "confirmed";
    booking.paidAt = new Date();
    booking.paymentVerifiedBy = userId;
    booking.paymentVerifiedAt = new Date();

    await booking.save();

    const updatedBooking = await Booking.findById(booking._id)
      .populate("user", "name email")
      .populate("hotel", "name location price image");

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully.",
      booking: updatedBooking,
    });
  } catch (error) {
    console.error("VERIFY BOOKING PAYMENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to verify booking payment.",
    });
  }
};
