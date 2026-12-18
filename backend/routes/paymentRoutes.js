const express = require("express");
const router = express.Router();

const {
  processDemoPayment,
  getPaymentStatus,
  getPaymentReceipt,
} = require("../controllers/paymentController");

const { protect } = require("../middleware/authMiddleware");

router.post("/demo/:bookingId", protect, processDemoPayment);

router.get("/status/:bookingId", protect, getPaymentStatus);

router.get("/receipt/:bookingId", protect, getPaymentReceipt);

module.exports = router;
