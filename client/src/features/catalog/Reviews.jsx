/* Reviews.jsx - Ratings and reviews on the product page (owner: Member 2)
   Only a buyer whose order was delivered gets the form. The server checks this again when they post. */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { ErrorBox, FieldError, Loading, fmtDate } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import { Stars } from "./ProductCard.jsx";

const MAX_TEXT = 600;

function ReviewForm({ productId, review, onSaved }) {
  const toast = useToast();
  const [rating, setRating] = useState(review ? review.rating : 0);
  const [text, setText] = useState(review ? review.text : "");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!rating) found.rating = "Please choose 1 to 5 stars.";
    if (text.trim().length < 5) found.text = "Please write at least a few words.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api.post("/reviews", { productId, rating, text: text.trim() });
      toast(review ? "Your review was updated." : "Thank you! Your review is live.");
      onSaved();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <strong>{review ? "Update your review" : "Write a review"}</strong>
      {review && review.hidden ? <p className="muted">Your review was hidden by the admin, so other buyers can't see it.</p> : null}
      <div className="star-input" role="radiogroup" aria-label="Your rating">
        {[5, 4, 3, 2, 1].map((n) => [ // 5 comes first because the CSS shows them in reverse
          <input key={`i${n}`} type="radio" name="stars" id={`star${n}`} value={n} checked={rating === n} onChange={() => setRating(n)} />,
          <label key={`l${n}`} htmlFor={`star${n}`} title={`${n} star${n > 1 ? "s" : ""}`}>★<span className="visually-hidden">{n} star{n > 1 ? "s" : ""}</span></label>
        ])}
      </div>
      <FieldError text={errors.rating} />
      <div className="field review-text">
        <label htmlFor="reviewText" className="visually-hidden">Your review</label>
        <textarea className="textarea" id="reviewText" maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="How was the quality, packing and delivery?" />
        <FieldError text={errors.text} />
      </div>
      <button type="submit" className="btn btn-matcha" disabled={busy}>{busy ? "Saving..." : review ? "Update review" : "Post review"}</button>
    </form>
  );
}

export default function Reviews({ productId, onRatingChange }) {
  const { user } = useAuth();
  const isBuyer = Boolean(user && user.role === "buyer");
  const [data, setData] = useState(null); // { summary, items, page, pages }
  const [mine, setMine] = useState(null); // { canReview, message, review }
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: first } = await api.get("/reviews", { params: { product: productId } });
      setData(first);
      setError("");
      return first;
    } catch (err) {
      setError(getErrorMessage(err, "Could not load reviews."));
      return null;
    }
  }, [productId]);

  const loadMine = useCallback(async () => {
    try {
      const res = await api.get("/reviews/mine", { params: { product: productId } });
      setMine(res.data);
    } catch { setMine(null); }
  }, [productId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (isBuyer) loadMine(); else setMine(null); }, [isBuyer, loadMine]);

  const onSaved = async () => {
    const [fresh] = await Promise.all([load(), loadMine()]);
    if (fresh && onRatingChange) onRatingChange(fresh.summary);
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const { data: next } = await api.get("/reviews", { params: { product: productId, page: data.page + 1 } });
      setData((old) => ({ ...next, items: [...old.items, ...next.items.filter((r) => !old.items.some((x) => x._id === r._id))] }));
    } catch (err) {
      setError(getErrorMessage(err, "Could not load more reviews."));
    } finally {
      setLoadingMore(false);
    }
  };

  let form = null;
  if (!user) {
    form = <div className="review-note">Bought this item? <Link to={`/login?next=${encodeURIComponent(`/product/${productId}`)}`}>Log in</Link> to write a review.</div>;
  } else if (isBuyer && mine) {
    form = mine.canReview
      ? <ReviewForm key={mine.review ? mine.review._id : "new"} productId={productId} review={mine.review} onSaved={onSaved} />
      : <div className="review-note">{mine.message}</div>;
  }

  const summary = data ? data.summary : null;
  return (
    <section className="extras-section" id="reviews" aria-labelledby="reviewsTitle">
      <h2 id="reviewsTitle">Ratings &amp; Reviews</h2>
      <ErrorBox message={error} onRetry={load} />
      {!data && !error ? <Loading label="Loading reviews..." /> : null}
      {data ? (
        <div className="reviews-wrap">
          <div className="review-score">
            <div className="big">{summary.count ? summary.average : "–"}</div>
            <Stars value={summary.average} count={summary.count} />
            <div className="muted">{summary.count} review{summary.count === 1 ? "" : "s"}</div>
            <div className="review-bars">
              {[5, 4, 3, 2, 1].map((n) => (
                <div className="review-bar" key={n}>
                  <span>{n}★</span>
                  <span className="track"><span className="fill" style={{ width: `${summary.count ? Math.round((summary.stars[n] / summary.count) * 100) : 0}%` }}></span></span>
                  <span>{summary.stars[n]}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            {form}
            <div className="review-list">
              {data.items.length ? data.items.map((r) => (
                <article className="review-item" key={r._id}>
                  <header><span>{r.userName} <span className="verified">✓ Verified purchase</span></span><Stars value={r.rating} /></header>
                  <p>{r.text}</p>
                  <small className="muted">{fmtDate(r.createdAt)}</small>
                </article>
              )) : <p className="muted">No reviews yet. Be the first after your order arrives!</p>}
            </div>
            {data.page < data.pages ? (
              <div className="catalog-pager"><button type="button" className="btn btn-outline btn-sm" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading..." : "Show more reviews"}</button></div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
