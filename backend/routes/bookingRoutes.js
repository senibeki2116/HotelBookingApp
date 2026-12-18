const express = require("express");
const router = express.Router();

const {
  createBooking,
  getMyBookings,
  getBookingById,
  deleteBooking,
  getAllBookings,
  getMyHotelBookings,
  updateBookingStatus,
  selectBookingPaymentMethod,
  submitBankTransferPayment,
  verifyBookingPayment,
} = require("../controllers/bookingController");

const { protect } = require("../middleware/authMiddleware");

// Create booking
router.post("/", protect, createBooking);

// My bookings
router.get("/my-bookings", protect, getMyBookings);

// Hotel admin bookings
router.get("/my-hotel", protect, getMyHotelBookings);
router.get("/hotel-admin/my-bookings", protect, getMyHotelBookings);

// Admin bookings
router.get("/admin/all", protect, getAllBookings);

// Update booking
router.patch("/:id/status", protect, updateBookingStatus);

// Select payment method
router.patch("/:id/payment-method", protect, selectBookingPaymentMethod);

// Submit bank transfer
router.post("/:id/bank-transfer", protect, submitBankTransferPayment);

// Verify payment
router.patch("/:id/verify-payment", protect, verifyBookingPayment);

// Get booking by ID - keep last
router.get("/:id", protect, getBookingById);

// Delete booking - keep last
router.delete("/:id", protect, deleteBooking);

module.exports = router;
