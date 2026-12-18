const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    // =========================================
    // CUSTOMER
    // =========================================
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // =========================================
    // HOTEL
    // =========================================
    hotel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hotel",
      required: true,
    },

    // =========================================
    // BOOKING DATES
    // =========================================
    checkIn: {
      type: Date,
      required: true,
    },

    checkOut: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          return value > this.checkIn;
        },
        message: "Check-out date must be after check-in date.",
      },
    },

    // =========================================
    // GUESTS AND ROOMS
    // =========================================
    guests: {
      type: Number,
      required: true,
      min: [1, "At least one guest is required."],
    },

    rooms: {
      type: Number,
      required: true,
      min: [1, "At least one room is required."],
      default: 1,
    },

    // =========================================
    // TOTAL PRICE (ETB)
    // =========================================
    totalPrice: {
      type: Number,
      required: true,
      min: [0, "Total price cannot be negative."],
    },

    // =========================================
    // BOOKING STATUS
    // =========================================
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending",
    },

    // =========================================
    // PAYMENT STATUS
    // =========================================
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled", "refunded"],
      default: "pending",
    },

    // =========================================
    // CUSTOMER PHONE NUMBER
    // =========================================
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },

    // =========================================
    // PAYMENT METHOD
    // =========================================
    paymentProvider: {
      type: String,
      enum: ["demo", "pay_at_hotel", "bank_transfer", null],
      default: null,
    },

    paymentMethod: {
      type: String,
      enum: ["Demo Payment", "Pay at Hotel", "Bank Transfer", null],
      default: null,
    },

    // =========================================
    // PAYMENT REFERENCES
    // =========================================
    paymentReference: {
      type: String,
      default: null,
      trim: true,
    },

    merchantReference: {
      type: String,
      default: null,
      trim: true,
    },

    processorReference: {
      type: String,
      default: null,
      trim: true,
    },

    checkoutUrl: {
      type: String,
      default: null,
      trim: true,
    },

    // =========================================
    // BANK TRANSFER INFORMATION
    // =========================================
    bankTransferReference: {
      type: String,
      default: null,
      trim: true,
    },

    bankName: {
      type: String,
      default: null,
      trim: true,
    },

    accountHolderName: {
      type: String,
      default: null,
      trim: true,
    },

    paymentProofUrl: {
      type: String,
      default: null,
      trim: true,
    },

    paymentSubmittedAt: {
      type: Date,
      default: null,
    },

    // =========================================
    // PAYMENT VERIFICATION
    // =========================================
    paymentVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    paymentVerifiedAt: {
      type: Date,
      default: null,
    },

    paymentNotes: {
      type: String,
      default: null,
      trim: true,
    },

    // =========================================
    // PAYMENT CURRENCY
    // =========================================
    paymentCurrency: {
      type: String,
      default: "ETB",
      uppercase: true,
      trim: true,
    },

    // =========================================
    // SUCCESSFUL PAYMENT DATE
    // =========================================
    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// =========================================
// DATABASE INDEXES
// =========================================
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ hotel: 1, createdAt: -1 });
bookingSchema.index({ paymentStatus: 1 });

// =========================================
// EXPORT MODEL
// =========================================
module.exports = mongoose.model("Booking", bookingSchema);
