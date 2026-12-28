/* MotionEffects.jsx - Animations for the whole buyer site, mounted once in App.jsx (owner: Member 2)
   Legacy: old/js/motion.js, with the styles in styles/motion.css.
   It only adds decoration on top of React: it never changes text, data or React's own classes.
   People who turned on "reduce motion" on their device get no animations. */
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useCart } from "../orders/CartContext.jsx";
import { fireConfetti, flyToCart, heartBurst, ripple } from "./effects.js";
import "./motion-extras.css";

const REVEAL = ".home-section, .wp-card, .cat-card, .p2-shop-card, .shop-card, .extras-section, .review-item, .order-card, " +
  ".gift-card, .notif-item, .shop-category-section, .empty-box";
const TILT = ".collage-tile, .cat-card";
const RIPPLE = ".btn, .btn-primary, .btn-main, .add-cart-btn, .btn-explore-pill, .btn-planner-pill, .btn-addall, .btn-plan, .home-search button";
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Cards and sections fade up when they scroll into view */
function useScrollReveal(enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    const known = new WeakSet();
    const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      seen.unobserve(target);
      target.dataset.revealed = ""; // draws the line under section headings (motion-extras.css)
      const siblings = target.parentElement ? [...target.parentElement.children].filter((x) => x.matches(REVEAL)) : [];
      const delay = (Math.max(0, siblings.indexOf(target)) % 6) * 70; // cards in a row come one after another
      target.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }],
        { duration: 600, delay, easing: "cubic-bezier(.2, .7, .2, 1)", fill: "backwards" });
    }));
    const add = (el) => { if (!known.has(el)) { known.add(el); seen.observe(el); } };
    const scan = (node) => {
      if (node.nodeType !== 1) return;
      if (node.matches(REVEAL)) add(node);
      node.querySelectorAll(REVEAL).forEach(add);
    };
    scan(document.body);
    // Cards that arrive later (search results, reviews, another page)
    const added = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(scan)));
    added.observe(document.body, { childList: true, subtree: true });
    return () => { seen.disconnect(); added.disconnect(); };
  }, [enabled]);
}

/* Tilt on hover, ripple on buttons, hearts when a product is saved */
function usePointerEffects(enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    const find = (e, selector) => (e.target instanceof Element ? e.target.closest(selector) : null);
    const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const onMove = (e) => {
      const el = find(e, TILT);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-3px)`;
    };
    const onOut = (e) => {
      const el = find(e, TILT);
      if (el && !el.contains(e.relatedTarget)) el.style.transform = "";
    };
    const onDown = (e) => {
      const button = find(e, RIPPLE);
      if (button && !button.disabled) ripple(button, e.clientX, e.clientY);
    };
    const onClick = (e) => {
      const heart = find(e, ".wish-btn, .wish-inline");
      if (!heart) return;
      const box = heart.getBoundingClientRect();
      // Wait for React to update the heart, then celebrate only if it was saved (not removed, not sent to login)
      setTimeout(() => {
        if (heart.isConnected && heart.getAttribute("aria-pressed") === "true") heartBurst(heart, box.left + box.width / 2, box.top + box.height / 2);
      }, 30);
    };

    if (hasMouse) {
      document.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerout", onOut);
    }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("click", onClick);
    };
  }, [enabled]);
}

/* A gift flies to the cart whenever the cart count goes up, whichever button did it */
function useFlyToCart(enabled) {
  const { count } = useCart();
  const before = useRef(count);
  const lastClick = useRef(null);
  useEffect(() => {
    const remember = (e) => {
      if (!(e.target instanceof Element)) return;
      const r = e.target.getBoundingClientRect();
      lastClick.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, time: Date.now() };
    };
    document.addEventListener("click", remember, true); // also runs when a button is pressed with the keyboard
    return () => document.removeEventListener("click", remember, true);
  }, []);
  useEffect(() => {
    const from = lastClick.current;
    if (enabled && count > before.current && from && Date.now() - from.time < 1000) flyToCart(from.x, from.y);
    before.current = count;
  }, [count, enabled]);
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      document.body.classList.toggle("is-scrolled", window.scrollY > 10); // soft shadow under the navbar
      setShow(window.scrollY > 600);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); document.body.classList.remove("is-scrolled"); };
  }, []);
  return (
    <button type="button" className={`to-top ${show ? "show" : ""}`} aria-label="Back to top" tabIndex={show ? 0 : -1} aria-hidden={!show}
      onClick={() => window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" })}>↑</button>
  );
}

export default function MotionEffects() {
  const { pathname } = useLocation();
  const [reduce, setReduce] = useState(reduceMotion);
  useEffect(() => {
    const setting = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduce(setting.matches);
    setting.addEventListener("change", onChange);
    return () => setting.removeEventListener("change", onChange);
  }, []);

  const isAdmin = pathname.startsWith("/admin"); // the admin panel stays calm
  const enabled = !reduce && !isAdmin;
  useScrollReveal(enabled);
  usePointerEffects(enabled);
  useFlyToCart(enabled);
  useEffect(() => { if (enabled && pathname === "/order-confirmation") fireConfetti(); }, [enabled, pathname]);

  return isAdmin ? null : <BackToTop />;
}
