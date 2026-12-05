/* motion.js - Animations: scroll reveal, tilt, wishlist pop, fly-to-cart, ripple, confetti, back-to-top.
   "Reduce motion" setting wale users ke liye effects band. Ye file sirf dikhawat ke liye hai,
   is mein koi data ya security wala kaam nahi. */
(function () {
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Navbar shadow + back to top ---------- */
  const toTop = document.createElement("button");
  toTop.type = "button";
  toTop.className = "to-top";
  toTop.setAttribute("aria-label", "Back to top");
  toTop.textContent = "↑";
  toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(toTop));
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      document.body.classList.toggle("is-scrolled", y > 10);
      toTop.classList.toggle("show", y > 600);
      ticking = false;
    });
  }, { passive: true });

  /* ---------- Confetti (globally available) ---------- */
  window.wpConfetti = function (count) {
    if (reduce) return;
    const colors = ["#d98a9b", "#a94b63", "#a9bc8b", "#f9dde3", "#6b2a3a", "#e0c27a"];
    const n = count || 70;
    for (let i = 0; i < n; i++) {
      const c = document.createElement("span");
      c.className = "confetti";
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = colors[i % colors.length];
      c.style.setProperty("--dx", (Math.random() * 200 - 100) + "px");
      c.style.setProperty("--r", (Math.random() * 900 + 200) + "deg");
      c.style.setProperty("--t", (Math.random() * 1.4 + 2) + "s");
      c.style.animationDelay = Math.random() * 0.5 + "s";
      if (i % 3 === 0) c.style.borderRadius = "50%";
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4200);
    }
  };

  if (reduce) return; // baaki sab sirf motion wale users ke liye

  /* ---------- Scroll reveal ---------- */
  const SELECTOR = ".home-section, .wp-card, .cat-card, .p2-shop-card, .shop-card, .extras-section, .review-item, .order-card, " +
    ".stitched-card, .gift-card, .notif-item, .shop-category-section, .how-sell, .sr-card, .empty-box, .shop-strip";
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        el.classList.add("is-visible", "revealed");
        io.unobserve(el);
        // animation ke baad reveal classes hata do taake hover effects normal chalen
        const d = parseInt(el.style.getPropertyValue("--d"), 10) || 0;
        setTimeout(() => { el.classList.remove("reveal", "is-visible"); el.style.removeProperty("--d"); }, 650 + d);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });

    const prepare = (el) => {
      if (el.classList.contains("reveal") || el.classList.contains("revealed") || el.closest(".site-drawer")) return;
      // ek hi parent ke bachon ko thora thora der se (stagger)
      const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((x) => x.matches(SELECTOR)) : [];
      const i = Math.max(0, sibs.indexOf(el));
      el.style.setProperty("--d", `${(i % 6) * 70}ms`);
      el.classList.add("reveal");
      io.observe(el);
    };
    const scan = (root) => {
      if (root.nodeType !== 1) return;
      if (root.matches(SELECTOR)) prepare(root);
      root.querySelectorAll(SELECTOR).forEach(prepare);
    };
    document.addEventListener("DOMContentLoaded", () => {
      scan(document.body);
      // JS se baad mein banne wale cards (filters, reviews) bhi animate hon
      new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan)))
        .observe(document.body, { childList: true, subtree: true });
    });
  }

  /* ---------- 3D tilt (sirf mouse wale devices) ---------- */
  if (finePointer) {
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest && e.target.closest(".collage-tile, .cat-card");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-3px)`;
    });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest && e.target.closest(".collage-tile, .cat-card");
      if (el && !el.contains(e.relatedTarget)) el.style.transform = "";
    });
  }

  /* ---------- Ripple on buttons ---------- */
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest && e.target.closest(".btn, .btn-primary, .btn-main, .add-cart-btn, .btn-explore-pill, .btn-planner-pill, .btn-addall, .home-search button");
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height);
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = (e.clientX - r.left - size / 2) + "px";
    s.style.top = (e.clientY - r.top - size / 2) + "px";
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    b.style.overflow = "hidden";
    b.appendChild(s);
    setTimeout(() => s.remove(), 650);
  });

  /* ---------- Wishlist heart pop + burst ---------- */
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-wish]");
    if (!btn) return;
    const x = e.clientX, y = e.clientY;
    setTimeout(() => { // core.js ka handler pehle chal kar state update karta hai
      const id = btn.getAttribute("data-wish");
      const now = document.querySelector(`[data-wish="${CSS.escape(id)}"]`);
      if (!now || now.getAttribute("aria-pressed") !== "true") return;
      document.querySelectorAll(`[data-wish="${CSS.escape(id)}"]`).forEach((b) => {
        b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
      });
      for (let i = 0; i < 7; i++) {
        const h = document.createElement("span");
        h.className = "heart-burst";
        h.textContent = "♥";
        const ang = (Math.PI * 2 * i) / 7;
        h.style.left = x - 7 + "px";
        h.style.top = y - 7 + "px";
        h.style.setProperty("--x", Math.cos(ang) * 38 + "px");
        h.style.setProperty("--y", Math.sin(ang) * 38 - 12 + "px");
        document.body.appendChild(h);
        setTimeout(() => h.remove(), 950);
      }
    }, 0);
  });

  /* ---------- Fly to cart ---------- */
  let before = 0;
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest("#addToCartBtn, #buyNowBtn, [data-add], #addAll, [data-again]")) before = typeof cartCount === "function" ? cartCount() : 0;
  }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("#addToCartBtn, [data-add], #addAll");
    if (!b) return;
    const start = b.getBoundingClientRect();
    setTimeout(() => {
      if (typeof cartCount !== "function" || cartCount() <= before) return; // add nahi hua (stock waghera)
      const target = Array.from(document.querySelectorAll(".nav-cart, .nav-cart-mini")).find((el) => el.offsetParent !== null);
      if (!target) return;
      const end = target.getBoundingClientRect();
      const dot = document.createElement("span");
      dot.className = "fly-dot";
      dot.textContent = "🎁";
      dot.style.left = start.left + start.width / 2 - 13 + "px";
      dot.style.top = start.top + start.height / 2 - 13 + "px";
      document.body.appendChild(dot);
      requestAnimationFrame(() => {
        dot.style.transform = `translate(${end.left + end.width / 2 - (start.left + start.width / 2)}px, ${end.top + end.height / 2 - (start.top + start.height / 2)}px) scale(.5)`;
        dot.style.opacity = ".2";
      });
      setTimeout(() => {
        dot.remove();
        target.classList.remove("bump"); void target.offsetWidth;
        target.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 450, easing: "ease-out" });
      }, 760);
    }, 30);
  });
})();
