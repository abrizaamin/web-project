/* main.jsx - React app ka entry point (owner: Member 1) */
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./components/Toast.jsx";

// Legacy CSS (order zaroori hai): base -> page (scoped .pg-*) -> design refresh
import "./styles/theme.css";
import "./styles/layout.css";
import "./styles/home.css";
import "./styles/products.css";
import "./styles/product.css";
import "./styles/shop.css";
import "./styles/cart.css";
import "./styles/checkout.css";
import "./styles/orders.css";
import "./styles/auth.css";
import "./styles/planner.css";
import "./styles/seller.css";
import "./styles/admin.css";
import "./styles/features.css";
import "./styles/member1.css";
import "./styles/motion.css"; // animations. The React part is features/motion/MotionEffects.jsx
import "./styles/premium.css"; // premium look (fonts, colours, components) - keep it last so it wins

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// App ban gayi: index.html wala spinning-logo splash hata do
requestAnimationFrame(() => { if (window.__hideSplash) window.__hideSplash(); });
