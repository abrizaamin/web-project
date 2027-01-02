/* HeroSlider.jsx - The big sliding banner at the top of the home page (owner: Member 2)
   Slide 1 is the welcome banner (buttons, search, 4 photos), then one slide for every craft.
   It moves by itself every 6 seconds, in a circle. It waits while the visitor points at it, types in it or swipes it,
   and there is a pause button. To change a slide, only edit the SLIDES list below. */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import HomeSearch from "./HomeSearch.jsx";
import "./hero-slider.css";

const SECONDS = 6;

const TILES = [
  { slug: "crochet", name: "Crochet", note: "Everlasting blooms", image: "/images/Crochet.jpeg" },
  { slug: "candles", name: "Scented Candles", note: "Cozy hand-poured", image: "/images/Candles.jpg" },
  { slug: "cakes", name: "Cakes", note: "Freshly baked", image: "/images/cake.jpg" },
  { slug: "paintings", name: "Paintings", note: "Original mini art", image: "/images/paintings.jpg" }
];

const SLIDES = [
  { slug: "cakes", name: "Cakes", title: "Tied with love.", image: "/images/cake.jpg", shape: "arch",
    text: "Custom cakes, cupcakes and brownies from home bakers, finished with a bow.", button: "Shop cakes" },
  { slug: "gift-baskets", name: "Gift baskets", title: "Gifts that hug back.", image: "/images/gift-baskets.jpg", shape: "circle",
    text: "Curated baskets for birthdays, Eid and “just because”. Tell us who it’s for, we’ll fill the potli.",
    button: "Shop gift baskets", planner: true },
  { slug: "crochet", name: "Crochet", title: "Flowers that never fade.", image: "/images/Crochet.jpeg", shape: "arch",
    text: "Bouquets, bears and keychains, made one stitch at a time.", button: "Shop crochet" },
  { slug: "candles", name: "Scented candles", title: "Light one, slow down.", image: "/images/Candles.jpg", shape: "arch",
    text: "Hand-poured candles for quiet evenings and good company.", button: "Shop candles" },
  { slug: "paintings", name: "Paintings", title: "Little art, big smiles.", image: "/images/paintings.jpg", shape: "arch",
    text: "Mini canvases, painted by hand for your desk, shelf or a friend.", button: "Shop paintings" },
  { slug: "pipe-cleaners", name: "Pipe cleaners", title: "Blooms you can keep.", image: "/images/pipe-cleaners.jpg", shape: "arch",
    text: "Fuzzy lilies, bows and keychains that need no water at all.", button: "Shop pipe cleaners" }
];

function WelcomeSlide() {
  return (
    <>
      <div className="hs-copy">
        <p className="hs-hand">Handcrafted across Pakistan</p>
        <h1>Handmade with <span className="text-shimmer">Heart</span>, Delivered with Care</h1>
        <p className="hs-text">Discover small-batch crochet bouquets, poured candles, custom cakes, paintings, pipe-cleaner blooms and curated gift baskets.</p>
        <div className="hs-actions">
          <Link to="/products" className="btn-explore-pill">Explore All Products</Link>
          <Link to="/gift-planner" className="btn-planner-pill">Try AI Gift Planner</Link>
        </div>
        <HomeSearch />
      </div>
      <div className="hs-tiles">
        {TILES.map((t) => (
          <Link key={t.slug} to={`/products?category=${t.slug}`} className="collage-tile">
            <img src={t.image} alt="" className="tile-bg-img" draggable="false" />
            <strong>{t.name}</strong>
            <small>{t.note}</small>
          </Link>
        ))}
      </div>
    </>
  );
}

function CraftSlide({ slide, near }) {
  return (
    <>
      <div className="hs-copy">
        <p className="hs-hand">{slide.name}</p>
        <h2>{slide.title}</h2>
        <p className="hs-text">{slide.text}</p>
        <div className="hs-actions">
          <Link to={`/products?category=${slide.slug}`} className="btn-explore-pill">{slide.button}</Link>
          {slide.planner ? <Link to="/gift-planner" className="btn-planner-pill">Plan a gift with AI</Link> : null}
        </div>
      </div>
      <div className={`hs-photo is-${slide.shape}`}>
        {/* The photo is only downloaded when the slide is about to be shown */}
        <span>{near ? <img src={slide.image} alt="" draggable="false" /> : null}</span>
      </div>
    </>
  );
}

export default function HeroSlider({ categories }) {
  // A craft that the admin has removed has no slide
  const crafts = SLIDES.filter((s) => !categories.length || categories.some((c) => c.slug === s.slug));
  const count = crafts.length + 1;
  const [current, setCurrent] = useState(0);
  const [before, setBefore] = useState(0);
  const [stopped, setStopped] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [waiting, setWaiting] = useState(false); // mouse or keyboard is inside the banner
  const [drag, setDrag] = useState(0);           // how far the finger has moved, in px
  const start = useRef(null);
  const active = current % count;

  const go = (to) => { setBefore(active); setCurrent((to + count) % count); };

  useEffect(() => {
    if (stopped || waiting || drag) return undefined;
    const next = () => { if (document.visibilityState === "visible") go(active + 1); };
    const timer = setInterval(next, SECONDS * 1000);
    return () => clearInterval(timer);
  }, [stopped, waiting, drag, active, count]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Swipe with a finger. Up and down still scrolls the page (touch-action in the css). */
  const onTouchStart = (e) => { const t = e.touches[0]; start.current = e.target.closest("input") ? null : { x: t.clientX, y: t.clientY }; };
  const onTouchMove = (e) => {
    if (!start.current) return;
    const dx = e.touches[0].clientX - start.current.x;
    const dy = e.touches[0].clientY - start.current.y;
    if (drag || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy))) setDrag(dx || 1);
  };
  const onTouchEnd = () => {
    if (Math.abs(drag) > 50) go(active + (drag < 0 ? 1 : -1));
    start.current = null;
    setDrag(0);
  };

  // Where a slide stands: 0 = on screen, 1 = waiting on the right, -1 = left. The row is a circle.
  const place = (i) => { let p = (i - active + count) % count; if (p > count / 2) p -= count; return p; };

  const slideProps = (i) => {
    const p = place(i);
    const seen = p === 0 || i === before || (drag !== 0 && Math.abs(p) === 1);
    return {
      className: `hs-slide ${seen ? "is-seen" : ""}`,
      style: { transform: `translateX(calc(${Math.max(-1, Math.min(1, p)) * 100}% + ${drag}px))`, transition: drag ? "none" : undefined },
      role: "group", "aria-roledescription": "slide", "aria-label": `${i + 1} of ${count}`,
      inert: p !== 0
    };
  };

  return (
    <section className="hero-slider" aria-roledescription="carousel" aria-label="Welcome and our crafts"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setWaiting(true); }} onPointerLeave={(e) => { if (!e.currentTarget.contains(document.activeElement)) setWaiting(false); }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setWaiting(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setWaiting(false); }}>
      <div className="hs-window" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
        <div {...slideProps(0)} data-slide="welcome"><WelcomeSlide /></div>
        {crafts.map((s, i) => (
          <div key={s.slug} {...slideProps(i + 1)} data-slide={s.slug}><CraftSlide slide={s} near={Math.abs(place(i + 1)) <= 1} /></div>
        ))}
      </div>
      <div className="hs-controls">
        <button type="button" className="hs-arrow" onClick={() => go(active - 1)} aria-label="Previous slide"><Icon d="M15 5l-7 7 7 7" /></button>
        <div className="hs-dots">
          {[{ name: "Welcome" }, ...crafts].map((s, i) => (
            <button key={s.name} type="button" className={i === active ? "is-on" : ""} aria-label={`Show ${s.name}`}
              aria-current={i === active ? "true" : undefined} onClick={() => go(i)}><i></i></button>
          ))}
        </div>
        <button type="button" className="hs-arrow" onClick={() => go(active + 1)} aria-label="Next slide"><Icon d="M9 5l7 7-7 7" /></button>
        <button type="button" className="hs-arrow hs-pause" onClick={() => setStopped(!stopped)} aria-label={stopped ? "Play the slides" : "Pause the slides"}>
          <Icon d={stopped ? "M8 5.5v13l10-6.5z" : "M9 6v12M15 6v12"} />
        </button>
      </div>
    </section>
  );
}

function Icon({ d }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
