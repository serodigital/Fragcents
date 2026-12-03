import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { useAuth } from "../Context/Auth";

const API_URL = process.env.REACT_APP_API_URL || "";
const MAX_COMMENT_LENGTH = 1000;

const emptySummary = {
  average: 0,
  count: 0,
  distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

const Stars = ({ value }) => (
  <span className="sd-stars" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <span key={n} className={n <= Math.round(value) ? "on" : ""}>
        ★
      </span>
    ))}
  </span>
);

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const ProductReviews = ({ productId }) => {
  const { auth } = useAuth();
  const isLoggedIn = Boolean(auth?.token);
  const isAdmin = [1, 2].includes(auth?.user?.role);

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(emptySummary);
  const [myReview, setMyReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      const { data } = await axios.get(
        `${API_URL}/api/products/${productId}/reviews`,
      );
      setReviews(data.reviews || []);
      setSummary(data.summary || emptySummary);
      setLoadError(false);
    } catch (error) {
      console.error("Error loading reviews:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  const loadMine = useCallback(async () => {
    if (!auth?.token) {
      setMyReview(null);
      return;
    }
    try {
      const { data } = await axios.get(
        `${API_URL}/api/products/${productId}/reviews/mine`,
        { headers: { Authorization: `Bearer ${auth.token}` } },
      );
      setMyReview(data.review || null);
      if (data.review) {
        setRating(data.review.rating);
        setComment(data.review.comment || "");
      }
    } catch (error) {
      setMyReview(null);
    }
  }, [productId, auth?.token]);

  // Start fresh whenever the product (or the login) changes
  useEffect(() => {
    setLoading(true);
    setRating(0);
    setComment("");
    setEditing(false);
    setMyReview(null);
    loadReviews();
    loadMine();
  }, [productId, loadReviews, loadMine]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!rating) {
      toast.error("Please choose a star rating");
      return;
    }

    setSaving(true);
    try {
      const { data } = await axios.post(
        `${API_URL}/api/products/${productId}/reviews`,
        { rating, comment: comment.trim() },
        { headers: { Authorization: `Bearer ${auth.token}` } },
      );

      if (data.success) {
        toast.success(
          myReview ? "Review updated" : "Thank you for your review!",
        );
        setMyReview(data.review);
        setEditing(false);
        await loadReviews();
      } else {
        toast.error(data.message || "Could not save your review");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not save your review",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (reviewId) => {
    if (!window.confirm("Delete this review?")) return;

    try {
      await axios.delete(`${API_URL}/api/reviews/${reviewId}`, {
        headers: { Authorization: `Bearer ${auth.token}` },
      });
      toast.success("Review deleted");

      if (myReview && myReview._id === reviewId) {
        setMyReview(null);
        setRating(0);
        setComment("");
        setEditing(false);
      }
      await loadReviews();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not delete the review",
      );
    }
  };

  const cancelEditing = () => {
    setEditing(false);
    setRating(myReview ? myReview.rating : 0);
    setComment(myReview ? myReview.comment || "" : "");
  };

  const showForm = isLoggedIn && (!myReview || editing);

  return (
    <section className="sd-reviews" id="reviews">
      <h2 className="sd-reviews-title">Customer Reviews</h2>

      {loading && <p className="text-muted">Loading reviews...</p>}

      {!loading && loadError && (
        <p className="text-muted">
          We couldn't load the reviews right now. Please try again in a moment.
        </p>
      )}

      {!loading && !loadError && (
        <>
          {/* Summary */}
          <div className="sd-reviews-summary">
            <div className="sd-reviews-score">
              <div className="sd-reviews-average">
                {summary.count ? summary.average.toFixed(1) : "–"}
              </div>
              <Stars value={summary.average} />
              <div className="sd-reviews-count">
                {summary.count === 0
                  ? "No reviews yet"
                  : `Based on ${summary.count} ${
                      summary.count === 1 ? "review" : "reviews"
                    }`}
              </div>
            </div>

            <div className="sd-reviews-bars">
              {[5, 4, 3, 2, 1].map((n) => {
                const pct = summary.count
                  ? (summary.distribution[n] / summary.count) * 100
                  : 0;
                return (
                  <div className="sd-dist-row" key={n}>
                    <span>{n}★</span>
                    <div className="sd-dist-bar">
                      <div style={{ width: `${pct}%` }} />
                    </div>
                    <span>{summary.distribution[n]}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Write / edit a review */}
          <div className="sd-review-form-wrap">
            {!isLoggedIn && (
              <p className="mb-0">
                <Link to="/login">Log in</Link> to write a review.
              </p>
            )}

            {isLoggedIn && myReview && !editing && (
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span>You reviewed this fragrance. Thank you!</span>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => setEditing(true)}
                >
                  Edit my review
                </button>
              </div>
            )}

            {showForm && (
              <form onSubmit={handleSubmit}>
                <h3 className="sd-review-form-title">
                  {myReview ? "Edit your review" : "Write a review"}
                </h3>

                <div
                  className="sd-star-input"
                  role="radiogroup"
                  aria-label="Your rating"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      className={n <= (hover || rating) ? "on" : ""}
                      onClick={() => setRating(n)}
                      onMouseEnter={() => setHover(n)}
                      onMouseLeave={() => setHover(0)}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <label htmlFor="review-comment" className="form-label mt-3">
                  Your review (optional)
                </label>
                <textarea
                  id="review-comment"
                  name="comment"
                  className="form-control"
                  rows="4"
                  maxLength={MAX_COMMENT_LENGTH}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="What did you think of the scent, longevity and packaging?"
                />
                <div className="form-text text-end">
                  {comment.length}/{MAX_COMMENT_LENGTH}
                </div>

                <div className="d-flex gap-2 mt-2">
                  <button
                    type="submit"
                    className="btn btn-warning"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : myReview
                        ? "Update review"
                        : "Submit review"}
                  </button>
                  {myReview && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={cancelEditing}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* The reviews */}
          {reviews.length === 0 ? (
            <p className="text-muted mt-4 mb-0">
              No reviews yet. Be the first to review this fragrance.
            </p>
          ) : (
            <ul className="sd-review-list">
              {reviews.map((review) => {
                const canDelete =
                  isAdmin || (myReview && myReview._id === review._id);
                return (
                  <li key={review._id} className="sd-review-item">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                      <div>
                        <Stars value={review.rating} />
                        <div className="sd-review-meta">
                          <strong>{review.name}</strong> ·{" "}
                          {formatDate(review.createdAt)}
                        </div>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleDelete(review._id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                    {review.comment && (
                      <p className="sd-review-comment">{review.comment}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

export default ProductReviews;
