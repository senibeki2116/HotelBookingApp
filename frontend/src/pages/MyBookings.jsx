import { useEffect, useState, useContext, useCallback } from "react";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";
import fallbackImg from "../images/regImage.png";
import "./MyBookings.css";

const API_URL = "http://localhost:5000";

// =====================================================
// HELPER FUNCTIONS
// =====================================================

const getBookingImageUrl = (image) => {
  if (!image || typeof image !== "string") return fallbackImg;

  if (image.startsWith("http")) return image;
  if (image.startsWith("/uploads/")) return `${API_URL}${image}`;
  if (image.startsWith("uploads/")) return `${API_URL}/${image}`;

  return `${API_URL}/uploads/${image}`;
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatAmount = (amount, currency = "ETB") => {
  const number = Number(amount || 0);

  return `${currency} ${number.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

// =====================================================
// PAYMENT METHOD NORMALIZATION
// =====================================================

const normalizePaymentProvider = (booking) => {
  const aliases = {
    demo: "demo",
    demo_payment: "demo",
    "demo payment": "demo",
    pay_at_hotel: "pay_at_hotel",
    "pay at hotel": "pay_at_hotel",
    bank_transfer: "bank_transfer",
    "bank transfer": "bank_transfer",
  };

  const values = [booking?.paymentProvider, booking?.paymentMethod];

  for (const rawValue of values) {
    const value = String(rawValue || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");

    if (aliases[value]) {
      return aliases[value];
    }
  }

  return "";
};

const getPaymentMethod = (provider) => {
  const methods = {
    demo: "Demo Payment",
    pay_at_hotel: "Pay at Hotel",
    bank_transfer: "Bank Transfer",
  };

  return methods[provider] || "Not selected";
};

// =====================================================
// NORMALIZE BOOKINGS API RESPONSE
// =====================================================

const normalizeBookingsResponse = (data) => {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.bookings)) {
    return data.bookings;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  if (Array.isArray(data?.data?.bookings)) {
    return data.data.bookings;
  }

  return [];
};

// =====================================================
// MY BOOKINGS COMPONENT
// =====================================================

function MyBookings() {
  const { token } = useContext(AuthContext);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Review states
  const [reviewedBookingIds, setReviewedBookingIds] = useState([]);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Receipt states
  const [receipt, setReceipt] = useState(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState(null);

  // Cancellation states
  const [cancellingBookingId, setCancellingBookingId] = useState(null);

  // =====================================================
  // AUTH CONFIGURATION
  // =====================================================

  const getAuthConfig = useCallback(
    () => ({
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }),
    [token],
  );

  // =====================================================
  // FETCH MY BOOKINGS
  // =====================================================

  const fetchBookings = useCallback(async () => {
    if (!token) {
      setBookings([]);
      setLoading(false);
      return [];
    }

    try {
      setErrorMessage("");

      const response = await axios.get(
        `${API_URL}/api/bookings/my-bookings`,
        getAuthConfig(),
      );

      const bookingData = normalizeBookingsResponse(response.data);

      setBookings(bookingData);

      console.log("MY BOOKINGS:", bookingData);

      return bookingData;
    } catch (error) {
      console.error(
        "FETCH BOOKINGS ERROR:",
        error.response?.data || error.message,
      );

      setErrorMessage(
        error.response?.data?.message ||
          "Unable to load your reservations. Please try again.",
      );

      throw error;
    }
  }, [token, getAuthConfig]);

  // =====================================================
  // FETCH BOOKINGS AND REVIEWS ON PAGE LOAD
  // =====================================================

  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      if (!token) {
        setBookings([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorMessage("");

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      try {
        const [bookingsResult, reviewsResult] = await Promise.allSettled([
          axios.get(`${API_URL}/api/bookings/my-bookings`, config),
          axios.get(`${API_URL}/api/reviews/my`, config),
        ]);

        if (!active) return;

        // BOOKINGS
        if (bookingsResult.status === "fulfilled") {
          const bookingData = normalizeBookingsResponse(
            bookingsResult.value.data,
          );

          setBookings(bookingData);

          console.log("MY BOOKINGS DATA:", bookingData);
        } else {
          const error = bookingsResult.reason;

          console.error(
            "BOOKINGS ERROR:",
            error.response?.data || error.message,
          );

          setErrorMessage(
            error.response?.data?.message ||
              "Unable to load your reservations.",
          );
        }

        // REVIEWS
        if (reviewsResult.status === "fulfilled") {
          const reviewsData = reviewsResult.value.data;

          const reviews = Array.isArray(reviewsData)
            ? reviewsData
            : Array.isArray(reviewsData?.reviews)
              ? reviewsData.reviews
              : [];

          setReviewedBookingIds(
            reviews
              .map((review) =>
                typeof review.booking === "object"
                  ? review.booking?._id
                  : review.booking,
              )
              .filter(Boolean)
              .map(String),
          );
        } else {
          console.error(
            "REVIEWS ERROR:",
            reviewsResult.reason.response?.data || reviewsResult.reason.message,
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      active = false;
    };
  }, [token]);

  // =====================================================
  // LOAD PAYMENT RECEIPT
  // =====================================================

  const viewReceipt = async (bookingId) => {
    if (!token) {
      alert("Please log in to view your receipt.");
      return;
    }

    setLoadingReceiptId(bookingId);

    try {
      const response = await axios.get(
        `${API_URL}/api/payments/receipt/${bookingId}`,
        getAuthConfig(),
      );

      const receiptData = response.data?.receipt;

      if (!receiptData) {
        throw new Error("Receipt information was not returned.");
      }

      setReceipt(receiptData);
    } catch (error) {
      console.error("RECEIPT ERROR:", error.response?.data || error.message);

      alert(
        error.response?.data?.message ||
          error.message ||
          "Unable to load your payment receipt.",
      );
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const closeReceipt = () => {
    setReceipt(null);
  };

  const printReceipt = () => {
    window.print();
  };

  // =====================================================
  // CANCEL BOOKING
  // =====================================================

  const deleteBooking = async (bookingId) => {
    if (!bookingId) {
      alert("Invalid booking ID.");
      return;
    }

    if (!token) {
      alert("Your session has expired. Please log in again.");
      return;
    }

    if (cancellingBookingId) return;

    const confirmed = window.confirm(
      "Are you sure you want to cancel this reservation?",
    );

    if (!confirmed) return;

    setCancellingBookingId(bookingId);

    try {
      const deleteUrl = `${API_URL}/api/bookings/${bookingId}`;

      console.log("========== CANCELLATION REQUEST ==========");
      console.log("BOOKING ID:", bookingId);
      console.log("DELETE URL:", deleteUrl);

      const response = await axios.delete(deleteUrl, getAuthConfig());

      console.log("CANCELLATION SUCCESS:", response.data);

      // Update the booking immediately.
      setBookings((previousBookings) =>
        previousBookings.map((booking) =>
          String(booking._id) === String(bookingId)
            ? {
                ...booking,
                ...(response.data?.booking || {}),
                status: "cancelled",
                paymentStatus:
                  response.data?.booking?.paymentStatus || "cancelled",
              }
            : booking,
        ),
      );

      alert(
        response.data?.message ||
          "Your reservation has been cancelled successfully.",
      );

      // Refresh bookings from the database.
      await fetchBookings();
    } catch (error) {
      console.error("========== CANCELLATION ERROR ==========");
      console.error("ERROR:", error);
      console.error("HTTP STATUS:", error.response?.status);
      console.error("SERVER RESPONSE:", error.response?.data);
      console.error("ERROR MESSAGE:", error.message);

      let message =
        error.response?.data?.message ||
        error.message ||
        "Unable to cancel your reservation.";

      if (error.response?.status === 404) {
        message =
          "Cancellation endpoint not found. Please check your backend booking routes.";
      } else if (error.response?.status === 401) {
        message = "Your session has expired. Please log in again.";
      } else if (error.response?.status === 403) {
        message = "You are not authorized to cancel this reservation.";
      } else if (error.response?.status === 400) {
        message =
          error.response?.data?.message ||
          "This reservation cannot currently be cancelled.";
      } else if (!error.response) {
        message =
          "Cannot connect to the server. Please check that your backend is running.";
      }

      alert(message);
    } finally {
      setCancellingBookingId(null);
    }
  };

  // =====================================================
  // REVIEW ELIGIBILITY
  // =====================================================

  const canReviewBooking = (booking) => {
    if (!booking || booking.status !== "confirmed" || !booking.checkOut) {
      return false;
    }

    const checkoutTime = new Date(booking.checkOut).getTime();

    return Number.isFinite(checkoutTime) && checkoutTime <= Date.now();
  };

  const openReviewForm = (booking) => {
    setReviewTarget(booking);
    setRating(5);
    setComment("");
  };

  const closeReviewForm = () => {
    if (submittingReview) return;

    setReviewTarget(null);
    setRating(5);
    setComment("");
  };

  // =====================================================
  // SUBMIT HOTEL REVIEW
  // =====================================================

  const submitReview = async (event) => {
    event.preventDefault();

    if (!reviewTarget || !token) return;

    if (comment.trim().length < 5) {
      alert("Please write at least 5 characters in your review.");
      return;
    }

    if (comment.trim().length > 1000) {
      alert("Your review cannot exceed 1000 characters.");
      return;
    }

    setSubmittingReview(true);

    try {
      await axios.post(
        `${API_URL}/api/reviews`,
        {
          hotelId: reviewTarget.hotel?._id || reviewTarget.hotel?.id,
          bookingId: reviewTarget._id,
          rating,
          comment: comment.trim(),
        },
        getAuthConfig(),
      );

      setReviewedBookingIds((previous) => [
        ...previous,
        String(reviewTarget._id),
      ]);

      setReviewTarget(null);
      setRating(5);
      setComment("");

      alert("Thank you! Your review was submitted successfully.");
    } catch (error) {
      console.error(
        "REVIEW SUBMISSION ERROR:",
        error.response?.data || error.message,
      );

      alert(
        error.response?.data?.message ||
          "Unable to submit your review. Please try again.",
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  // =====================================================
  // LOADING SCREEN
  // =====================================================

  if (loading) {
    return (
      <div className="bookings-loading">
        <div className="loading-spinner" />
        <p>Preparing your reservations...</p>
      </div>
    );
  }

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "confirmed",
  ).length;

  const paidCount = bookings.filter(
    (booking) => String(booking.paymentStatus).toLowerCase() === "paid",
  ).length;

  // =====================================================
  // MAIN PAGE
  // =====================================================

  return (
    <main className="my-bookings-page">
      {/* PAGE HEADING */}

      <section className="bookings-heading">
        <div className="heading-content">
          <span className="heading-eyebrow">
            STAYORA <span>/</span> YOUR JOURNEY
          </span>

          <h1>Your reservations.</h1>

          <p>
            Every journey starts with a great stay. Manage your reservations and
            share your experiences.
          </p>
        </div>

        <div className="booking-overview">
          <div className="overview-item">
            <span className="overview-number">{bookings.length}</span>
            <span className="overview-label">Total bookings</span>
          </div>

          <div className="overview-divider" />

          <div className="overview-item">
            <span className="overview-number">{confirmedCount}</span>
            <span className="overview-label">Confirmed</span>
          </div>

          <div className="overview-divider" />

          <div className="overview-item">
            <span className="overview-number">{paidCount}</span>
            <span className="overview-label">Paid</span>
          </div>
        </div>
      </section>

      {/* BOOKINGS CONTENT */}

      <section className="bookings-content">
        <div className="bookings-section-heading">
          <div>
            <span className="section-eyebrow">YOUR TRAVEL HISTORY</span>
            <h2>My bookings</h2>
          </div>

          <span className="booking-count">
            {bookings.length}{" "}
            {bookings.length === 1 ? "reservation" : "reservations"}
          </span>
        </div>

        {/* ERROR MESSAGE */}

        {errorMessage && (
          <div className="booking-error">
            <p>{errorMessage}</p>
            <button type="button" onClick={fetchBookings}>
              Try again
            </button>
          </div>
        )}

        {/* EMPTY BOOKINGS */}

        {bookings.length === 0 ? (
          <div className="empty-bookings">
            <div className="empty-bookings-icon">⌂</div>

            <span className="section-eyebrow">YOUR NEXT ADVENTURE</span>

            <h2>No reservations yet</h2>

            <p>
              Your next memorable stay is waiting. Explore our hotels and find a
              place you'll love.
            </p>
          </div>
        ) : (
          <div className="booking-list">
            {bookings.map((booking) => {
              const hotel =
                booking.hotel && typeof booking.hotel === "object"
                  ? booking.hotel
                  : {};

              const bookingId = String(booking._id);

              const hasReviewed = reviewedBookingIds.includes(bookingId);

              const eligibleForReview = canReviewBooking(booking);

              const isReviewOpen = String(reviewTarget?._id) === bookingId;

              const paymentStatus = String(
                booking.paymentStatus || "pending",
              ).toLowerCase();

              const isPaid = paymentStatus === "paid";

              const paymentProvider = normalizePaymentProvider(booking);
              const requiresSupportCancellation =
                isPaid && paymentProvider !== "demo";

              const isCancelled =
                String(booking.status).toLowerCase() === "cancelled";

              const isCancelling = String(cancellingBookingId) === bookingId;

              return (
                <article className="booking-card" key={booking._id}>
                  <div className="booking-card-main">
                    {/* HOTEL IMAGE */}

                    <div className="booking-photo-wrap">
                      <img
                        className="booking-image"
                        src={getBookingImageUrl(hotel.image)}
                        alt={hotel.name || "Hotel"}
                        onError={(event) => {
                          event.currentTarget.src = fallbackImg;
                        }}
                      />

                      <span className="photo-label">YOUR STAY</span>
                    </div>

                    {/* BOOKING INFORMATION */}

                    <div className="booking-information">
                      <div className="hotel-title-row">
                        <div>
                          <span className="hotel-category">
                            HOTEL RESERVATION
                          </span>

                          <h3>{hotel.name || "Hotel"}</h3>

                          <p className="hotel-location">
                            <span>⌖</span>
                            {hotel.location || "Location not available"}
                          </p>
                        </div>

                        <span
                          className={`booking-status ${
                            booking.status === "confirmed"
                              ? "status-confirmed"
                              : isCancelled
                                ? "status-cancelled"
                                : "status-pending"
                          }`}
                        >
                          <span className="status-dot" />
                          {booking.status || "Pending"}
                        </span>
                      </div>

                      {/* PAYMENT METHOD */}

                      <div className="payment-status-row">
                        <span className="payment-label">Payment method:</span>

                        <strong>{getPaymentMethod(paymentProvider)}</strong>
                      </div>

                      {/* PAYMENT STATUS */}

                      <div className="payment-status-row">
                        <span className="payment-label">Payment status:</span>

                        <span
                          className={`payment-status payment-${paymentStatus}`}
                        >
                          <span className="status-dot" />
                          {paymentStatus}
                        </span>
                      </div>

                      {/* DEMO PAYMENT */}

                      {paymentProvider === "demo" && isPaid && (
                        <div className="payment-instruction">
                          <strong>Demo Payment Successful</strong>

                          <p>
                            Your simulated payment was successful. No real money
                            was charged.
                          </p>
                        </div>
                      )}

                      {/* PAY AT HOTEL */}

                      {!isCancelled &&
                        !isPaid &&
                        paymentProvider === "pay_at_hotel" && (
                          <div className="payment-instruction">
                            <strong>Pay at Hotel</strong>

                            <p>
                              Please pay directly at the hotel during your
                              arrival. Your payment will remain pending until
                              the hotel confirms it.
                            </p>
                          </div>
                        )}

                      {/* BANK TRANSFER */}

                      {!isCancelled &&
                        !isPaid &&
                        paymentProvider === "bank_transfer" && (
                          <div className="payment-instruction">
                            <strong>Bank Transfer</strong>

                            <p>
                              Contact the hotel administrator for official bank
                              account details. Your transfer must be verified by
                              the hotel before payment is marked as paid.
                            </p>

                            {booking.bankTransferReference && (
                              <p>
                                Transfer reference:{" "}
                                <strong>{booking.bankTransferReference}</strong>
                              </p>
                            )}
                          </div>
                        )}

                      {/* STAY DATES */}

                      <div className="stay-dates">
                        <div className="stay-date-box">
                          <span className="date-caption">CHECK-IN</span>

                          <strong>{formatDate(booking.checkIn)}</strong>

                          <span className="date-subtitle">Arrival date</span>
                        </div>

                        <div className="date-connector">
                          <span>→</span>
                        </div>

                        <div className="stay-date-box">
                          <span className="date-caption">CHECK-OUT</span>

                          <strong>{formatDate(booking.checkOut)}</strong>

                          <span className="date-subtitle">Departure date</span>
                        </div>
                      </div>

                      {/* BOOKING DETAILS */}

                      <div className="booking-meta">
                        <div className="meta-item">
                          <span className="meta-icon">♙</span>

                          <span>
                            <small>Guests</small>
                            <strong>{booking.guests ?? "—"}</strong>
                          </span>
                        </div>

                        <div className="meta-item">
                          <span className="meta-icon">▦</span>

                          <span>
                            <small>Rooms</small>
                            <strong>{booking.rooms ?? "—"}</strong>
                          </span>
                        </div>

                        <div className="meta-item">
                          <span className="meta-icon">#</span>

                          <span>
                            <small>Booking ID</small>
                            <strong>{bookingId.slice(-8).toUpperCase()}</strong>
                          </span>
                        </div>

                        <div className="meta-price">
                          <small>Total price</small>

                          <strong>
                            {formatAmount(
                              booking.totalPrice,
                              booking.paymentCurrency || "ETB",
                            )}
                          </strong>
                        </div>
                      </div>

                      {/* ACTION BUTTONS */}

                      <div className="booking-card-footer">
                        <div className="booking-actions">
                          {/* RECEIPT */}

                          {!isCancelled && isPaid && (
                            <button
                              type="button"
                              className="receipt-btn"
                              onClick={() => viewReceipt(booking._id)}
                              disabled={loadingReceiptId === booking._id}
                            >
                              {loadingReceiptId === booking._id
                                ? "Loading receipt..."
                                : "View Receipt ↗"}
                            </button>
                          )}

                          {/* REVIEW */}

                          {eligibleForReview &&
                            (hasReviewed ? (
                              <button
                                className="reviewed-btn"
                                type="button"
                                disabled
                              >
                                ✓ Review submitted
                              </button>
                            ) : (
                              <button
                                className="review-btn"
                                type="button"
                                onClick={() => openReviewForm(booking)}
                              >
                                Write a review <span>↗</span>
                              </button>
                            ))}

                          {/* CANCEL RESERVATION */}

                          {!isCancelled && (
                            <button
                              type="button"
                              className="cancel-btn"
                              onClick={() => deleteBooking(booking._id)}
                              disabled={
                                Boolean(cancellingBookingId) ||
                                requiresSupportCancellation
                              }
                              title={
                                requiresSupportCancellation
                                  ? "Paid reservations require support to cancel and request a refund."
                                  : undefined
                              }
                              aria-label={`Cancel reservation for ${
                                hotel.name || "hotel"
                              }`}
                            >
                              {isCancelling
                                ? "Cancelling..."
                                : requiresSupportCancellation
                                  ? "Contact support to cancel"
                                  : "Cancel reservation"}
                            </button>
                          )}

                          {/* CANCELLED LABEL */}

                          {isCancelled && (
                            <span className="cancelled-label">
                              ✓ Reservation cancelled
                            </span>
                          )}
                        </div>

                        {eligibleForReview && hasReviewed && (
                          <span className="review-thank-you">
                            Thank you for your feedback!
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* REVIEW FORM */}

                  {isReviewOpen && (
                    <form className="review-form" onSubmit={submitReview}>
                      <div className="review-form-heading">
                        <div>
                          <span className="section-eyebrow">
                            SHARE YOUR EXPERIENCE
                          </span>

                          <h3>How was your stay?</h3>

                          <p>
                            Your feedback helps other travelers choose their
                            perfect stay.
                          </p>
                        </div>

                        <button
                          type="button"
                          className="review-close"
                          onClick={closeReviewForm}
                          disabled={submittingReview}
                          aria-label="Close review form"
                        >
                          ×
                        </button>
                      </div>

                      <label className="review-label">
                        Rate your experience
                      </label>

                      <div
                        className="rating-stars"
                        role="group"
                        aria-label="Choose a rating"
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={star <= rating ? "star active" : "star"}
                            onClick={() => setRating(star)}
                            aria-label={`${star} star${star === 1 ? "" : "s"}`}
                            aria-pressed={rating === star}
                          >
                            ★
                          </button>
                        ))}

                        <span className="rating-value">{rating}/5</span>
                      </div>

                      <label
                        className="review-label"
                        htmlFor={`review-comment-${booking._id}`}
                      >
                        Tell us about your stay
                      </label>

                      <textarea
                        id={`review-comment-${booking._id}`}
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        placeholder="Tell other travelers about your experience..."
                        minLength={5}
                        maxLength={1000}
                        rows={5}
                        required
                      />

                      <div className="review-form-footer">
                        <span>{comment.length}/1000 characters</span>

                        <div className="review-form-actions">
                          <button
                            type="button"
                            className="review-cancel-btn"
                            onClick={closeReviewForm}
                            disabled={submittingReview}
                          >
                            Cancel
                          </button>

                          <button
                            type="submit"
                            className="review-submit-btn"
                            disabled={
                              submittingReview || comment.trim().length < 5
                            }
                          >
                            {submittingReview
                              ? "Submitting..."
                              : "Publish review →"}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* PAYMENT RECEIPT MODAL */}

      {receipt && (
        <div className="receipt-overlay">
          <div className="receipt-modal" id="payment-receipt">
            <div className="receipt-header">
              <div>
                <span className="section-eyebrow">STAYORA PAYMENT</span>

                <h2>Payment Receipt</h2>

                <p>Thank you for choosing Stayora.</p>
              </div>

              <button
                type="button"
                className="receipt-close"
                onClick={closeReceipt}
                aria-label="Close receipt"
              >
                ×
              </button>
            </div>

            <div className="receipt-success">
              <span>✓</span>
              <strong>Payment successful</strong>
            </div>

            <div className="receipt-details">
              <div>
                <small>Receipt number</small>
                <strong>{receipt.receiptNumber || "—"}</strong>
              </div>

              <div>
                <small>Customer</small>
                <strong>{receipt.customer || "—"}</strong>
              </div>

              <div>
                <small>Email</small>
                <strong>{receipt.customerEmail || "—"}</strong>
              </div>

              <div>
                <small>Hotel</small>
                <strong>{receipt.hotel || "—"}</strong>
              </div>

              <div>
                <small>Hotel location</small>
                <strong>{receipt.hotelLocation || "—"}</strong>
              </div>

              <div>
                <small>Booking ID</small>
                <strong>
                  {String(receipt.bookingId || "")
                    .slice(-8)
                    .toUpperCase() || "—"}
                </strong>
              </div>

              <div>
                <small>Transaction reference</small>
                <strong>{receipt.transactionReference || "—"}</strong>
              </div>

              <div>
                <small>Check-in</small>
                <strong>{formatDate(receipt.checkIn)}</strong>
              </div>

              <div>
                <small>Check-out</small>
                <strong>{formatDate(receipt.checkOut)}</strong>
              </div>

              <div>
                <small>Guests</small>
                <strong>{receipt.guests ?? "—"}</strong>
              </div>

              <div>
                <small>Rooms</small>
                <strong>{receipt.rooms ?? "—"}</strong>
              </div>

              <div>
                <small>Payment date</small>
                <strong>{formatDate(receipt.paidAt)}</strong>
              </div>

              <div>
                <small>Payment method</small>
                <strong>
                  {getPaymentMethod(normalizePaymentProvider(receipt))}
                </strong>
              </div>
            </div>

            <div className="receipt-total">
              <span>Total paid</span>

              <strong>
                {formatAmount(receipt.amount, receipt.currency || "ETB")}
              </strong>
            </div>

            <div className="receipt-actions">
              <button type="button" onClick={printReceipt}>
                Print Receipt
              </button>

              <button type="button" onClick={closeReceipt}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default MyBookings;
