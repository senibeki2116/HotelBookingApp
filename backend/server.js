require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

// ========================================
// ROUTE IMPORTS
// ========================================

const roomRoutes = require("./routes/roomRoutes");
const hotelRoutes = require("./routes/hotelRoutes");
const userRoutes = require("./routes/userRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const adminRoutes = require("./routes/adminRoutes");
const aiRoutes = require("./routes/aiRoutes");

// ========================================
// DATABASE
// ========================================

const connectDB = require("./config/db");

console.log("=================================");
console.log("🔥 SERVER.JS IS RUNNING");
console.log("🔥 SERVER FILE:", __filename);
console.log("=================================");

console.log("🔥 ADMIN ROUTES OBJECT:", typeof adminRoutes);

const app = express();

// ========================================
// MIDDLEWARE
// ========================================

const frontendOrigins = [
  process.env.FRONTEND_URL || "http://localhost:5174",
  "http://localhost:5173",
  "http://localhost:5174",
];

app.use(
  cors({
    origin: frontendOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ========================================
// DATABASE CONNECTION
// ========================================

connectDB();

// ========================================
// STATIC FILES
// ========================================

app.use("/uploads", express.static(path.join(__dirname, "Uploads")));

// ========================================
// API ROUTES
// ========================================

app.use("/api/users", userRoutes);

app.use("/api/hotels", hotelRoutes);

app.use("/api/bookings", bookingRoutes);

// CHAPA PAYMENT ROUTES
app.use("/api/payments", paymentRoutes);

console.log("💳 PAYMENT ROUTES REGISTERED");

app.use("/api/reviews", reviewRoutes);

console.log("🔥 REVIEW ROUTES REGISTERED");

console.log("🔥 REGISTERING ADMIN ROUTES");

app.use("/api/admin", adminRoutes);

console.log("🔥 ADMIN ROUTES REGISTERED");

app.use("/api/rooms", roomRoutes);

app.use("/api/ai", aiRoutes);

// ========================================
// ADMIN TEST ROUTE
// ========================================

app.get("/admin-test", (req, res) => {
  res.json({
    success: true,
    message: "SERVER.JS TEST ROUTE WORKS",
  });
});

// ========================================
// ROOT ROUTE
// ========================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Stayora Hotel Booking Backend is Running!",
    paymentProvider: "Chapa",
  });
});

// ========================================
// 404 HANDLER
// ========================================

app.use((req, res) => {
  console.log("❌ 404 REQUEST:");
  console.log("METHOD:", req.method);
  console.log("URL:", req.originalUrl);

  res.status(404).json({
    success: false,
    message: "Route not found",
    method: req.method,
    url: req.originalUrl,
  });
});

// ========================================
// ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {
  console.error("SERVER ERROR:", err);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

// ========================================
// START SERVER
// ========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log("=================================");
  console.log(`🚀 Stayora server running on port ${PORT}`);
  console.log(`📁 Server file: ${__filename}`);
  console.log("💳 Chapa payment routes: /api/payments");
  console.log("=================================");
});
