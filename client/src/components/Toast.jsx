/* Toast.jsx - Chhote pop-up messages (shared UI, owner: Member 1)
   const toast = useToast();  toast("Saved!");  toast("Oops", "error"); */
import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const idRef = useRef(0);

  const show = useCallback((message, type = "ok") => {
    const id = ++idRef.current;
    setItems((list) => [...list.slice(-3), { id, message: String(message), type }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3500);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="wp-toast-wrap" role="status" aria-live="polite">
        {items.map((t) => (
          // React text ko khud escape karta hai - XSS safe
          <div key={t.id} className={`wp-toast ${t.type === "error" ? "is-error" : "is-ok"}`}>{t.message}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
