/* ProductCard.jsx - Product card + stars, heart and photo (owner: Member 2)
   Used on: products, home, product detail, shop and wishlist pages. Legacy: productCardHtml in old/js/core.js */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatPKR } from "../../components/Feedback.jsx";
import { useCategories } from "./useCategories.js";
import { useWishlist } from "./WishlistContext.jsx";
import "./catalog.css";

export function Stars({ value, count }) {
  const full = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  const label = count === undefined ? `${value} out of 5` : `${value} out of 5, ${count} reviews`;
  return <span className="stars" role="img" aria-label={label} title={label}>{"★".repeat(full) + "☆".repeat(5 - full)}</span>;
}

/* Photo, or the category emoji when there is no photo or it fails to load */
export function ProductImage({ src, alt, emoji = "🎁", className = "p2-thumb-img", fallbackClass = "p2-emoji-fallback" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  if (!src || failed) return <span className={fallbackClass} aria-hidden="true">{emoji}</span>;
  return <img src={src} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}

/* Small round shop logo for the shop cards. Shows nothing when the shop has no logo (or it can't be loaded) */
export function ShopLogo({ shop }) {
  const [failed, setFailed] = useState(false);
  if (!shop.logo || failed) return null;
  return <img src={shop.logo} alt="" className="shop-card-logo" loading="lazy" onError={() => setFailed(true)} />;
}

export function WishButton({ product, inline = false }) {
  const { isSaved, toggle } = useWishlist();
  const saved = isSaved(product._id);
  const text = inline ? (saved ? "♥ Saved" : "♡ Save to wishlist") : (saved ? "♥" : "♡");
  return (
    <button type="button" className={`${inline ? "wish-inline" : "wish-btn"} ${saved ? "is-on" : ""}`} aria-pressed={saved}
      aria-label={`${saved ? "Remove" : "Save"} ${product.title} ${saved ? "from" : "to"} wishlist`} onClick={() => toggle(product._id)}>
      {text}
    </button>
  );
}

export function stockText(stock) {
  if (!(stock > 0)) return "Out of stock";
  return stock <= 3 ? `Only ${stock} left` : "In stock";
}

/* children = extra buttons under the card (the wishlist page uses this) */
export default function ProductCard({ product, badge, showSold = false, children }) {
  const { categoryOf } = useCategories();
  const category = categoryOf(product.category);
  return (
    <article className="product-card wp-card">
      <WishButton product={product} />
      {badge ? <span className="wp-card-badge">{badge}</span> : null}
      <Link to={`/product/${product._id}`} className="p2-card-link">
        <div className="p2-thumb-wrap">
          <ProductImage src={product.images && product.images[0]} alt={product.title} emoji={category.emoji} />
        </div>
        <h3 className="p2-card-title">{product.title}</h3>
        <div className="p2-card-meta">{category.emoji} {category.name}</div>
        <div className="p2-card-seller">by {product.shop ? product.shop.name : "Maker Shop"}</div>
        <div className="wp-card-rating">
          {product.ratingCount
            ? <><Stars value={product.ratingAvg} count={product.ratingCount} /> <small>({product.ratingCount})</small></>
            : <small className="muted">No reviews yet</small>}
          {showSold ? <small className="wp-sold">· {product.soldCount || 0} sold</small> : null}
        </div>
        <div className="p2-card-footer-row">
          <div className="p2-card-price">{formatPKR(product.price)}</div>
          <span className={`badge-stock ${product.stock > 0 ? "" : "is-out"}`}>{stockText(product.stock)}</span>
        </div>
      </Link>
      {children}
    </article>
  );
}
