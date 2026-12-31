import { createContext, useContext, useEffect, useMemo, useState } from "react";

const CartContext = createContext(null);
const CART_KEY = "wp_cart_v2";

function variationKey(variation = {}) {
  return JSON.stringify(
    Object.keys(variation || {})
      .sort()
      .reduce((acc, k) => {
        if (variation[k]) acc[k] = String(variation[k]);
        return acc;
      }, {})
  );
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}, [items]);

  const addItem = (productId, qty = 1, variation = {}, notes = {}, shopId = "") => {
    const cleanQty = Math.max(1, Math.floor(Number(qty) || 1));
    const vKey = variationKey(variation);

    setItems((prev) => {
      const idx = prev.findIndex(
        (it) => it.productId === productId && variationKey(it.variation) === vKey
      );
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          qty: next[idx].qty + cleanQty,
          notes: {
            custom: notes.custom || next[idx].notes?.custom || "",
            gift: notes.gift || next[idx].notes?.gift || ""
          }
        };
        return next;
      }
      return [
        ...prev,
        {
          productId,
          qty: cleanQty,
          variation: variation || {},
          notes: {
            custom: notes.custom || "",
            gift: notes.gift || ""
          },
          shopId
        }
      ];
    });

    return { ok: true, msg: `Added ${cleanQty} item(s) to your bag.` };
  };

  const updateQty = (productId, variation, qty) => {
    const vKey = variationKey(variation);
    const nextQty = Math.floor(Number(qty) || 0);
    setItems((prev) =>
      nextQty <= 0
        ? prev.filter((it) => !(it.productId === productId && variationKey(it.variation) === vKey))
        : prev.map((it) =>
            it.productId === productId && variationKey(it.variation) === vKey
              ? { ...it, qty: nextQty }
              : it
          )
    );
  };

  const removeItem = (productId, variation) => {
    const vKey = variationKey(variation);
    setItems((prev) =>
      prev.filter((it) => !(it.productId === productId && variationKey(it.variation) === vKey))
    );
  };

  const clear = () => setItems([]);

  const count = useMemo(() => items.reduce((sum, it) => sum + Number(it.qty || 0), 0), [items]);

  return (
    <CartContext.Provider value={{ items, addItem, updateQty, removeItem, clear, count }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}