/* WishlistContext.jsx - Which products has this buyer saved? (owner: Member 2)
   const { isSaved, toggle, count, loaded } = useWishlist(); */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../components/Toast.jsx";

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [ids, setIds] = useState([]);
  const [loaded, setLoaded] = useState(false); // true once the list has arrived from the server
  const busy = useRef(new Set()); // products being saved right now (ignores double clicks)
  const buyerId = user && user.role === "buyer" ? user._id : null;

  useEffect(() => {
    setIds([]);
    setLoaded(false);
    if (!buyerId) return undefined;
    let alive = true;
    api.get("/wishlist/ids").then(({ data }) => { if (alive) { setIds(data); setLoaded(true); } }).catch(() => { /* hearts just stay empty */ });
    return () => { alive = false; };
  }, [buyerId]);

  const isSaved = useCallback((productId) => ids.includes(productId), [ids]);

  const toggle = useCallback(async (productId) => {
    if (!user) {
      toast("Please log in to save products.");
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    if (user.role !== "buyer") { toast("Wishlist is for buyer accounts.", "error"); return; }
    if (busy.current.has(productId)) return;
    busy.current.add(productId);

    const wasSaved = ids.includes(productId);
    const setSaved = (saved) => setIds((list) => (saved ? [productId, ...list.filter((x) => x !== productId)] : list.filter((x) => x !== productId)));
    setSaved(!wasSaved); // change the heart at once, put it back if the server says no
    try {
      if (wasSaved) await api.delete(`/wishlist/${productId}`);
      else await api.post("/wishlist", { productId });
      toast(wasSaved ? "Removed from your wishlist." : "Saved to your wishlist ♥");
    } catch (err) {
      setSaved(wasSaved);
      toast(getErrorMessage(err), "error");
    } finally {
      busy.current.delete(productId);
    }
  }, [user, ids, toast, navigate, location.pathname, location.search]);

  const value = useMemo(() => ({ isSaved, toggle, count: ids.length, loaded }), [isSaved, toggle, ids.length, loaded]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used inside <WishlistProvider>");
  return ctx;
}
