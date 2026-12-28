/* effects.js - The small one-time effects. Each one adds an element to the page and removes it when it has finished.
   Other members can use the confetti:  import { fireConfetti } from "../motion/effects.js"; */

function addTemporary(parent, className, ms, text = "") {
  const el = document.createElement("span");
  el.className = className;
  el.textContent = text;
  el.setAttribute("aria-hidden", "true");
  parent.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

export function ripple(button, x, y) {
  const r = button.getBoundingClientRect();
  const size = Math.max(r.width, r.height);
  button.classList.add("has-ripple");
  const el = addTemporary(button, "ripple", 650);
  Object.assign(el.style, { width: `${size}px`, height: `${size}px`, left: `${x - r.left - size / 2}px`, top: `${y - r.top - size / 2}px` });
}

export function heartBurst(button, x, y) {
  button.animate([{ transform: "scale(1)" }, { transform: "scale(1.45)", offset: 0.35 }, { transform: "scale(.9)", offset: 0.6 }, { transform: "scale(1)" }],
    { duration: 550, easing: "ease-out" });
  for (let i = 0; i < 7; i += 1) {
    const angle = (Math.PI * 2 * i) / 7;
    const heart = addTemporary(document.body, "heart-burst", 950, "♥");
    heart.style.left = `${x - 7}px`;
    heart.style.top = `${y - 7}px`;
    heart.style.setProperty("--x", `${Math.cos(angle) * 38}px`);
    heart.style.setProperty("--y", `${Math.sin(angle) * 38 - 12}px`);
  }
}

export function flyToCart(x, y) {
  const cart = [...document.querySelectorAll(".nav-cart, .nav-cart-mini")].find((el) => el.offsetParent !== null);
  if (!cart) return;
  const end = cart.getBoundingClientRect();
  const dx = end.left + end.width / 2 - x;
  const dy = end.top + end.height / 2 - y;
  const gift = addTemporary(document.body, "fly-dot", 800, "🎁");
  gift.style.left = `${x - 13}px`;
  gift.style.top = `${y - 13}px`;
  gift.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.5)`, opacity: 0.2 }],
    { duration: 750, easing: "cubic-bezier(.5, -.3, .6, 1)", fill: "forwards" });
  setTimeout(() => cart.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 450, easing: "ease-out" }), 740);
}

export function fireConfetti(count = 70) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#d98a9b", "#a94b63", "#a9bc8b", "#f9dde3", "#6b2a3a", "#e0c27a"];
  for (let i = 0; i < count; i += 1) {
    const el = addTemporary(document.body, "confetti", 4200);
    el.style.left = `${Math.random() * 100}vw`;
    el.style.background = colors[i % colors.length];
    el.style.animationDelay = `${Math.random() * 0.5}s`;
    el.style.setProperty("--dx", `${Math.random() * 200 - 100}px`);
    el.style.setProperty("--r", `${Math.random() * 900 + 200}deg`);
    el.style.setProperty("--t", `${Math.random() * 1.4 + 2}s`);
    if (i % 3 === 0) el.style.borderRadius = "50%";
  }
}
