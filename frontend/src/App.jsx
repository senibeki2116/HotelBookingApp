import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";

// ================= USER PAGES =================
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Profile = lazy(() => import("./pages/Profile"));
const EditProfile = lazy(() => import("./pages/EditProfile"));
const Wishlist = lazy(() => import("./pages/Wishlist"));

const Hotels = lazy(() => import("./pages/Hotels"));
const HotelDetails = lazy(() => import("./pages/HotelDetails"));
const Booking = lazy(() => import("./pages/Booking"));
const BookingConfirmation = lazy(() => import("./pages/BookingConfirmation"));
const MyBookings = lazy(() => import("./pages/MyBookings"));
const PaymentResult = lazy(() => import("./pages/PaymentResult"));
const DemoCheckout = lazy(() => import("./pages/DemoCheckout"));

// ================= ADMIN PAGES =================
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const HotelAdminDashboard = lazy(() => import("./pages/HotelAdminDashboard"));

const ManageHotels = lazy(() => import("./pages/ManageHotels"));
const AdminHotels = lazy(() => import("./pages/AdminHotels"));
const AddHotel = lazy(() => import("./pages/admin/AddHotel"));
const EditHotel = lazy(() => import("./pages/EditHotel"));
const AdminBooking = lazy(() => import("./pages/AdminBooking"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const HotelAdminBookings = lazy(() => import("./pages/HotelAdminBookings"));
const HotelAdminManagement = lazy(() => import("./pages/HotelAdminManagement"));

// ================= ROUTE GUARDS =================
import AdminRoute from "./components/AdminRoute";
import HotelAdminRoute from "./components/HotelAdminRoute";
import ProtectedRoute from "./components/ProtectedRoute";

// ================= COMPONENTS =================
import HotelChatbot from "./components/HotelChatbot";

// ================= LOADING COMPONENT =================
function PageLoading() {
  return (
    <div className="page-loading">
      <div className="page-loading-spinner"></div>
      <p>Loading page...</p>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          {/* USER PAGES */}
          <Route path="/" element={<Hotels />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/hotels/:id" element={<HotelDetails />} />

          {/* BOOKING */}
          <Route
            path="/booking/hotel/:id"
            element={
              <ProtectedRoute>
                <Booking />
              </ProtectedRoute>
            }
          />

          <Route
            path="/booking-confirmation/:id"
            element={
              <ProtectedRoute>
                <BookingConfirmation />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-booking"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bookings"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />

          {/* DEMO PAYMENT CHECKOUT */}
          <Route
            path="/demo-checkout/:bookingId"
            element={
              <ProtectedRoute>
                <DemoCheckout />
              </ProtectedRoute>
            }
          />

          {/* PAYMENT RESULT */}
          <Route
            path="/payment/result"
            element={
              <ProtectedRoute>
                <PaymentResult />
              </ProtectedRoute>
            }
          />

          {/* HOTEL ADMIN DASHBOARD ALIASES */}
          <Route
            path="/admin/hotel-dashboard"
            element={
              <HotelAdminRoute>
                <HotelAdminDashboard />
              </HotelAdminRoute>
            }
          />

          <Route
            path="/admin/hotel-dashbord"
            element={
              <HotelAdminRoute>
                <HotelAdminDashboard />
              </HotelAdminRoute>
            }
          />

          <Route
            path="/hotel-admin-dashboard"
            element={
              <HotelAdminRoute>
                <HotelAdminDashboard />
              </HotelAdminRoute>
            }
          />

          <Route
            path="/admin/hotel-bookings"
            element={
              <HotelAdminRoute>
                <HotelAdminBookings />
              </HotelAdminRoute>
            }
          />

          {/* WISHLIST */}
          <Route
            path="/wishlist"
            element={
              <ProtectedRoute>
                <Wishlist />
              </ProtectedRoute>
            }
          />

          {/* PROFILE */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile/edit"
            element={
              <ProtectedRoute>
                <EditProfile />
              </ProtectedRoute>
            }
          />

          {/* ADMIN DASHBOARD */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          <Route
            path="/AdminDashboard"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/dashboard"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          {/* ADMIN HOTELS */}
          <Route
            path="/admin/hotels"
            element={
              <AdminRoute>
                <AdminHotels />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/manage-hotels"
            element={
              <AdminRoute>
                <ManageHotels />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/add-hotel"
            element={
              <AdminRoute>
                <AddHotel />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/hotels/add"
            element={
              <AdminRoute>
                <AddHotel />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/hotels/edit/:id"
            element={
              <AdminRoute>
                <EditHotel />
              </AdminRoute>
            }
          />

          {/* ADMIN BOOKINGS */}
          <Route
            path="/admin/bookings"
            element={
              <AdminRoute>
                <AdminBooking />
              </AdminRoute>
            }
          />

          {/* ADMIN USERS */}
          <Route
            path="/admin/users"
            element={
              <AdminRoute>
                <AdminUsers />
              </AdminRoute>
            }
          />

          {/* ADMIN REPORTS */}
          <Route
            path="/admin/reports"
            element={
              <AdminRoute>
                <AdminReports />
              </AdminRoute>
            }
          />

          {/* HOTEL ADMIN MANAGEMENT */}
          <Route
            path="/admin/hotel-admins"
            element={
              <AdminRoute>
                <HotelAdminManagement />
              </AdminRoute>
            }
          />
        </Routes>
      </Suspense>

      {/* GLOBAL CHATBOT */}
      <HotelChatbot />
    </BrowserRouter>
  );
}

export default App;
