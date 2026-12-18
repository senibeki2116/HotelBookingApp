const crypto = require("crypto");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");

const getUserId = (req) => req.user?._id || req.user?.id;

// ==========================================
// 1. PROCESS DEMO PAYMENT
// POST /api/payments/demo/:bookingId
// ==========================================

exports.processDemoPayment = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { bookingId } = req.params;
    const { outcome } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in to continue.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    if (!["success", "failed"].includes(outcome)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment outcome.",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: userId,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (booking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled bookings cannot be paid.",
      });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This booking has already been paid.",
      });
    }

    if (!Number.isFinite(booking.totalPrice) || booking.totalPrice <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking amount.",
      });
    }

    const transactionReference = `STY-DEMO-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    const paymentDate = new Date();

    booking.paymentProvider = "demo";
    booking.paymentMethod = "Demo Payment";
    booking.paymentReference = transactionReference;
    booking.merchantReference = transactionReference;
    booking.processorReference = null;
    booking.checkoutUrl = null;

    if (outcome === "success") {
      booking.paymentStatus = "paid";
      booking.status = "confirmed";
      booking.paidAt = paymentDate;
      booking.paymentNotes =
        "Successful demo payment. No real money was charged.";
    } else {
      booking.paymentStatus = "failed";
      booking.status = "pending";
      booking.paidAt = null;
      booking.paymentNotes = "Failed demo payment. No real money was charged.";
    }

    await booking.save();

    return res.status(200).json({
      success: outcome === "success",
      message:
        outcome === "success"
          ? "Payment completed successfully!"
          : "Payment failed. Please try again.",
      payment: {
        bookingId: booking._id,
        transactionReference,
        amount: booking.totalPrice,
        currency: booking.paymentCurrency || "ETB",
        paymentMethod: booking.paymentMethod,
        paymentStatus: booking.paymentStatus,
        bookingStatus: booking.status,
        paidAt: booking.paidAt,
        demo: true,
        notice: "NO REAL MONEY WAS CHARGED",
      },
    });
  } catch (error) {
    console.error("DEMO PAYMENT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process payment.",
    });
  }
};

// ==========================================
// 2. GET PAYMENT STATUS
// GET /api/payments/status/:bookingId
// ==========================================

exports.getPaymentStatus = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { bookingId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: userId,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    return res.status(200).json({
      success: true,
      payment: {
        bookingId: booking._id,
        amount: booking.totalPrice,
        currency: booking.paymentCurrency || "ETB",
        paymentProvider: booking.paymentProvider,
        paymentMethod: booking.paymentMethod,
        paymentReference: booking.paymentReference,
        paymentStatus: booking.paymentStatus,
        bookingStatus: booking.status,
        paidAt: booking.paidAt,
      },
    });
  } catch (error) {
    console.error("PAYMENT STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve payment status.",
    });
  }
};

// ==========================================
// 3. GET PAYMENT RECEIPT
// GET /api/payments/receipt/:bookingId
// ==========================================

exports.getPaymentReceipt = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { bookingId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: userId,
    })
      .populate("user", "name email")
      .populate("hotel", "name location");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (
      booking.paymentProvider !== "demo" ||
      booking.paymentStatus !== "paid"
    ) {
      return res.status(400).json({
        success: false,
        message: "Receipt is available only after successful payment.",
        paymentStatus: booking.paymentStatus,
      });
    }

    return res.status(200).json({
      success: true,

      receipt: {
        receiptNumber: `STAYORA-${booking._id}`,

        transactionReference: booking.paymentReference,

        paymentProvider: booking.paymentProvider,

        customer: booking.user?.name,

        customerEmail: booking.user?.email,

        hotel: booking.hotel?.name,

        hotelLocation: booking.hotel?.location,

        bookingId: booking._id,

        checkIn: booking.checkIn,

        checkOut: booking.checkOut,

        guests: booking.guests,

        rooms: booking.rooms,

        amount: booking.totalPrice,

        currency: booking.paymentCurrency || "ETB",

        paymentStatus: booking.paymentStatus,

        paymentMethod: booking.paymentMethod,

        paidAt: booking.paidAt,

        issuedAt: new Date(),

        demo: true,

        notice: "DEMO PAYMENT - NO REAL MONEY WAS CHARGED",
      },
    });
  } catch (error) {
    console.error("PAYMENT RECEIPT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve payment receipt.",
    });
  }
};
