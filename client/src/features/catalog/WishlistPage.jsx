/* WishlistPage.jsx - /wishlist  Products this buyer saved (owner: Member 2).  Legacy: old/js/wishlist.js */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { EmptyBox, ErrorBox, Loading, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useCart } from "../orders/CartContext.jsx";
import ProductCard from "./ProductCard.jsx";
import { useWishlist } from "./WishlistContext.jsx";

const BACK = { to: "/products", label: "Continue shopping" };

/* Products with colors or sizes go to the product page first, so the buyer picks one */
function CartAction({ product }) {
  const { items, addItem } = useCart();
  const toast = useToast();
  if (!(product.stock > 0)) return <button type="button" className="btn btn-primary" disabled>Out of stock</button>;
  if ((product.variations || []).some((v) => v.options && v.options.length)) {
    return <Link className="btn btn-primary" to={`/product/${product._id}`}>Choose options</Link>;
  }
  const add = () => {
    const inCart = items.filter((i) => i.productId === product._id).reduce((sum, i) => sum + Number(i.qty || 0), 0);
    if (inCart >= product.stock) { toast(`You already have all ${inCart} available in your cart.`, "error"); return; }
    toast(addItem(product._id, 1, {}, {}, product.shop._id).msg);
  };
  return <button type="button" className="btn btn-primary" onClick={add}>Add to cart</button>;
}

export default function WishlistPage() {
  useTitle("My Wishlist");
  const { isSaved, toggle, loaded } = useWishlist();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    api.get("/wishlist").then(({ data }) => setItems(data)).catch((err) => setError(getErrorMessage(err, "Could not load your wishlist.")));
  }, []);
  useEffect(() => { load(); }, [load]);

  // Clicking a heart here takes the card away at once
  const saved = (items || []).filter((p) => !loaded || isSaved(p._id));

  return (
    <Page back={BACK}>
      <main className="page-shell wishlist-page">
        <header>
          <h1>My Wishlist</h1>
          {items ? <p className="muted" aria-live="polite">{saved.length} saved item{saved.length === 1 ? "" : "s"}</p> : null}
        </header>
        <ErrorBox message={error} onRetry={load} />
        {!items && !error ? <Loading label="Loading your wishlist..." /> : null}
        {items && !saved.length ? (
          <EmptyBox icon="♡" title="Your wishlist is empty">
            <p className="muted">Tap the heart on any product to save it here for later.</p>
            <Link to="/products" className="btn btn-primary">Explore products</Link>
          </EmptyBox>
        ) : null}
        {saved.length ? (
          <div className="wp-grid">
            {saved.map((p) => (p.available ? (
              <ProductCard key={p._id} product={p}><div className="wp-card-actions"><CartAction product={p} /></div></ProductCard>
            ) : (
              <article className="product-card wp-card" key={p._id}>
                <h3 className="p2-card-title">{p.title}</h3>
                <p className="muted">This item is not available right now.</p>
                <button type="button" className="btn btn-outline" onClick={() => toggle(p._id)}>Remove</button>
              </article>
            )))}
          </div>
        ) : null}
      </main>
    </Page>
  );
}
