import { useEffect, useState, useContext } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";
import "./Booking.css";

const API_URL = "http://localhost:5000";

const HOTEL_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80";

const getToday = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

function Booking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const auth = useContext(AuthContext);

  const token = auth?.token;

  const [hotel, setHotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("1");
  const [rooms, setRooms] = useState("1");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [paymentProvider, setPaymentProvider] = useState("demo");
  const [error, setError] = useState("");

  const today = getToday();

  // ==========================================
  // AUTHORIZATION
  // ==========================================

  const getAuthConfig = () => ({
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  // ==========================================
  // FETCH HOTEL
  // ==========================================

  useEffect(() => {
    let mounted = true;

    const fetchHotel = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/hotels/${id}`);

        if (mounted) {
          const hotelData = response.data?.hotel || response.data;

          setHotel(hotelData);
        }
      } catch (error) {
        console.error("HOTEL FETCH ERROR:", error);

        if (mounted) {
          setError("Unable to load hotel information.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    if (id) {
      fetchHotel();
    } else {
      setLoading(false);
    }

    return () => {
      mounted = false;
    };
  }, [id]);

  // ==========================================
  // CALCULATE BOOKING PRICE
  // ==========================================

  const nights =
    checkIn && checkOut
      ? Math.round(
          (new Date(`${checkOut}T00:00:00`) - new Date(`${checkIn}T00:00:00`)) /
            (1000 * 60 * 60 * 24),
        )
      : 0;

  const pricePerNight = Number(hotel?.price) || 0;
  const selectedRooms = Number(rooms);
  const selectedGuests = Number(guests);

  const availableRooms = Math.max(0, Number(hotel?.rooms) || 0);

  const totalPrice = pricePerNight * nights * selectedRooms;

  const formatPrice = (amount) =>
    Number(amount || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  // ==========================================
  // HOTEL IMAGE
  // ==========================================

  const getImageUrl = (image) => {
    if (!image) return HOTEL_FALLBACK_IMAGE;

    if (image.startsWith("http")) return image;

    if (image.startsWith("/uploads/")) {
      return `${API_URL}${image}`;
    }

    if (image.startsWith("uploads/")) {
      return `${API_URL}/${image}`;
    }

    return `${API_URL}/uploads/${image}`;
  };

  // ==========================================
  // HANDLE BOOKING
  // ==========================================

  const handleBooking = async (event) => {
    event.preventDefault();

    if (bookingLoading) return;

    setError("");

    if (!token) {
      navigate("/login");
      return;
    }

    // PHONE NUMBER
    const cleanPhoneNumber = String(phoneNumber || "").trim();

    if (!cleanPhoneNumber) {
      setError("Please enter your phone number.");
      return;
    }

    if (!/^[+0-9\s()-]{7,20}$/.test(cleanPhoneNumber)) {
      setError("Please enter a valid phone number.");
      return;
    }

    // DATES
    if (!checkIn || !checkOut) {
      setError("Please select your check-in and check-out dates.");
      return;
    }

    if (checkIn < today) {
      setError("Check-in date cannot be in the past.");
      return;
    }

    if (checkOut <= checkIn) {
      setError("Check-out date must be after check-in date.");
      return;
    }

    if (nights < 1) {
      setError("Your stay must be at least one night.");
      return;
    }

    // GUESTS AND ROOMS
    if (!Number.isInteger(selectedGuests) || selectedGuests < 1) {
      setError("Please select a valid number of guests.");
      return;
    }

    if (!Number.isInteger(selectedRooms) || selectedRooms < 1) {
      setError("Please select a valid number of rooms.");
      return;
    }

    if (selectedRooms > availableRooms) {
      setError(`Only ${availableRooms} rooms are available.`);
      return;
    }

    // PRICE
    if (pricePerNight <= 0 || totalPrice <= 0) {
      setError("Invalid hotel booking price.");
      return;
    }

    // PAYMENT
    const allowedMethods = ["demo", "pay_at_hotel", "bank_transfer"];

    if (!allowedMethods.includes(paymentProvider)) {
      setError("Please select a valid payment method.");
      return;
    }

    let createdBookingId = null;

    try {
      setBookingLoading(true);

      // STEP 1: PREPARE BOOKING DATA

      const bookingData = {
        hotelId: id,
        checkIn: checkIn,
        checkOut: checkOut,
        guests: selectedGuests,
        rooms: selectedRooms,

        // Always send phone number as a string.
        phoneNumber: cleanPhoneNumber,

        paymentProvider: paymentProvider,
      };

      console.log("========== BOOKING REQUEST ==========");
      console.log("URL:", `${API_URL}/api/bookings`);
      console.log("PHONE NUMBER:", bookingData.phoneNumber);
      console.log("BOOKING DATA:", bookingData);
      console.log("=====================================");

      // STEP 2: CREATE BOOKING

      const response = await axios.post(
        `${API_URL}/api/bookings`,
        bookingData,
        getAuthConfig(),
      );

      console.log("BOOKING SERVER RESPONSE:", response.data);

      const createdBooking = response.data?.booking || response.data;

      createdBookingId = createdBooking?._id;

      if (!createdBookingId) {
        throw new Error("Booking was not created. No booking ID was returned.");
      }

      console.log("BOOKING CREATED:", createdBookingId);

      // STEP 3: DEMO PAYMENT

      if (paymentProvider === "demo") {
        const paymentResponse = await axios.post(
          `${API_URL}/api/payments/demo/${createdBookingId}`,
          {
            outcome: "success",
          },
          getAuthConfig(),
        );

        console.log("DEMO PAYMENT RESULT:", paymentResponse.data);

        navigate(`/booking-confirmation/${createdBookingId}`, {
          replace: true,
        });

        return;
      }

      // STEP 4: OTHER PAYMENT METHODS

      navigate(`/booking-confirmation/${createdBookingId}`, { replace: true });
    } catch (err) {
      console.error("BOOKING ERROR:", err.response?.data || err.message);

      const serverMessage =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Unable to complete your booking.";

      if (createdBookingId) {
        setError(
          `Your booking was created, but payment or confirmation failed: ${serverMessage}`,
        );

        return;
      }

      setError(serverMessage);
    } finally {
      setBookingLoading(false);
    }
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="booking-loading-screen">
        <div className="booking-spinner"></div>
        <h2>Loading hotel...</h2>
        <p>Please wait a moment.</p>
      </div>
    );
  }

  // ==========================================
  // HOTEL NOT FOUND
  // ==========================================

  if (!hotel) {
    return (
      <div className="booking-error-screen">
        <div className="booking-error-box">
          <div className="error-icon">!</div>
          <h2>Hotel Not Found</h2>
          <p>We couldn't find the hotel you're looking for.</p>

          <Link to="/hotels" className="return-hotels-btn">
            Return to Hotels
          </Link>
        </div>
      </div>
    );
  }

  // ==========================================
  // MAIN BOOKING PAGE
  // ==========================================

  return (
    <div className="booking-page">
      <div className="booking-topbar">
        <Link to={`/hotels/${id}`} className="back-hotel-link">
          <span>←</span>
          Back to hotel
        </Link>

        <div className="secure-label">🔒 Secure reservation</div>
      </div>

      <div className="booking-header">
        <div>
          <span className="booking-eyebrow">RESERVATION</span>
          <h1>Complete your booking</h1>
          <p>Choose your dates and tell us about your stay.</p>
        </div>

        <div className="booking-step">
          <span className="step-circle">1</span>
          Reservation details
        </div>
      </div>

      <div className="booking-layout">
        {/* HOTEL INFORMATION */}

        <div className="hotel-card">
          <div className="hotel-photo-wrapper">
            <img
              src={getImageUrl(hotel.image)}
              alt={hotel.name}
              className="hotel-photo"
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = HOTEL_FALLBACK_IMAGE;
              }}
            />

            <div className="rating-badge">
              <span>★</span>
              {hotel.rating || 5}
            </div>
          </div>

          <div className="hotel-card-content">
            <span className="hotel-category">HOTEL</span>

            <h2>{hotel.name}</h2>

            <p className="hotel-location">📍 {hotel.location}</p>

            <div className="hotel-divider"></div>

            <div className="hotel-info-row">
              <div className="info-icon">🛏</div>

              <div>
                <small>Available rooms</small>
                <strong>{availableRooms} rooms</strong>
              </div>
            </div>

            <div className="hotel-divider"></div>

            <div className="nightly-price">
              <small>Price per night</small>

              <div>
                <strong>ETB {formatPrice(pricePerNight)}</strong>

                <span>/ room</span>
              </div>
            </div>
          </div>
        </div>

        {/* RESERVATION FORM */}

        <div className="reservation-card">
          <div className="reservation-title">
            <h2>Reservation details</h2>
            <p>Select your dates, guests, rooms and payment method.</p>
          </div>

          {error && (
            <div className="booking-message booking-error">
              <span>!</span>
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleBooking}>
            {/* 01 STAY DATES */}

            <div className="form-section">
              <div className="section-heading">
                <span className="section-number">01</span>

                <div>
                  <h3>Stay dates</h3>
                  <p>When will you be staying?</p>
                </div>
              </div>

              <div className="date-fields">
                <div className="input-group">
                  <label>CHECK-IN</label>

                  <div className="input-wrapper">
                    <span className="input-icon">📅</span>

                    <input
                      type="date"
                      value={checkIn}
                      min={today}
                      required
                      onChange={(event) => {
                        const value = event.target.value;
                        setCheckIn(value);

                        if (checkOut && value >= checkOut) {
                          setCheckOut("");
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="date-arrow">→</div>

                <div className="input-group">
                  <label>CHECK-OUT</label>

                  <div className="input-wrapper">
                    <span className="input-icon">📅</span>

                    <input
                      type="date"
                      value={checkOut}
                      min={checkIn || today}
                      required
                      onChange={(event) => setCheckOut(event.target.value)}
                    />
                  </div>
                </div>
              </div>

              {nights > 0 && (
                <div className="stay-duration">
                  🌙
                  <span>Your stay:</span>
                  <strong>
                    {nights} {nights === 1 ? "night" : "nights"}
                  </strong>
                </div>
              )}
            </div>

            {/* 02 GUESTS AND ROOMS */}

            <div className="form-section">
              <div className="section-heading">
                <span className="section-number">02</span>

                <div>
                  <h3>Guests & rooms</h3>
                  <p>Tell us who is staying.</p>
                </div>
              </div>

              <div className="guest-room-fields">
                <div className="input-group">
                  <label>GUESTS</label>

                  <div className="input-wrapper">
                    <span className="input-icon">👥</span>

                    <select
                      value={guests}
                      onChange={(event) => setGuests(event.target.value)}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
                        <option key={number} value={number}>
                          {number} {number === 1 ? "Guest" : "Guests"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="input-group">
                  <label>ROOMS</label>

                  <div className="input-wrapper">
                    <span className="input-icon">🛏</span>

                    <select
                      value={rooms}
                      onChange={(event) => setRooms(event.target.value)}
                      disabled={availableRooms < 1}
                    >
                      {Array.from(
                        { length: Math.min(availableRooms, 8) },
                        (_, index) => index + 1,
                      ).map((number) => (
                        <option key={number} value={number}>
                          {number} {number === 1 ? "Room" : "Rooms"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* 03 CONTACT INFORMATION */}

            <div className="form-section">
              <div className="section-heading">
                <span className="section-number">03</span>

                <div>
                  <h3>Contact information</h3>
                  <p>How can the hotel contact you?</p>
                </div>
              </div>

              <div className="input-group">
                <label htmlFor="booking-phone">PHONE NUMBER</label>

                <div className="input-wrapper">
                  <span className="input-icon">📱</span>

                  <input
                    id="booking-phone"
                    name="phoneNumber"
                    type="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    placeholder="09XXXXXXXX"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 04 PAYMENT METHOD */}

            <div className="form-section">
              <div className="section-heading">
                <span className="section-number">04</span>

                <div>
                  <h3>Payment method</h3>
                  <p>Choose how you want to pay.</p>
                </div>
              </div>

              <div className="input-group">
                <label>SELECT PAYMENT METHOD</label>

                <div className="input-wrapper">
                  <span className="input-icon">💳</span>

                  <select
                    value={paymentProvider}
                    onChange={(event) => setPaymentProvider(event.target.value)}
                  >
                    <option value="demo">Demo Payment</option>
                    <option value="pay_at_hotel">Pay at Hotel</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div className="payment-method-info">
                {paymentProvider === "demo" && (
                  <>
                    <strong>Demo Payment</strong>
                    <p>
                      This is a simulated payment. No real money will be
                      charged.
                    </p>
                  </>
                )}

                {paymentProvider === "pay_at_hotel" && (
                  <>
                    <strong>Pay at Hotel</strong>
                    <p>
                      Pay directly at the hotel. Payment remains pending until
                      the hotel confirms receipt.
                    </p>
                  </>
                )}

                {paymentProvider === "bank_transfer" && (
                  <>
                    <strong>Bank Transfer</strong>
                    <p>
                      Contact the hotel administrator for official bank account
                      details. Your payment requires verification.
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* PRICE SUMMARY */}

            <div className="price-summary">
              <div className="summary-heading">
                <h3>Price summary</h3>
              </div>

              <div className="price-row">
                <span>Price per room / night</span>
                <strong>ETB {formatPrice(pricePerNight)}</strong>
              </div>

              <div className="price-row">
                <span>
                  {nights} {nights === 1 ? "night" : "nights"}
                  {" × "}
                  {selectedRooms} {selectedRooms === 1 ? "room" : "rooms"}
                </span>

                <strong>ETB {formatPrice(totalPrice)}</strong>
              </div>

              <div className="summary-line"></div>

              <div className="total-row">
                <div>
                  <span>Total</span>
                  <small>Estimated reservation amount</small>
                </div>

                <strong>ETB {formatPrice(totalPrice)}</strong>
              </div>
            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              className="confirm-booking-button"
              disabled={
                bookingLoading ||
                availableRooms < 1 ||
                pricePerNight <= 0 ||
                !checkIn ||
                !checkOut ||
                nights < 1
              }
            >
              {bookingLoading ? (
                <>
                  <span className="button-loader"></span>
                  Processing...
                </>
              ) : paymentProvider === "demo" ? (
                <>
                  <span>💳</span>
                  Complete Demo Payment
                  <span>→</span>
                </>
              ) : (
                <>
                  Confirm Booking
                  <span>→</span>
                </>
              )}
            </button>

            <div className="booking-security">
              🔒
              <p>
                {paymentProvider === "demo"
                  ? "Demo payment only. No real money will be charged."
                  : "Your reservation will be submitted for the selected payment method."}
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Booking;
