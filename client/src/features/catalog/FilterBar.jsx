/* FilterBar.jsx - The slim filter bar above the products (owner: Member 2)
   Big screens:       Search | Price | Delivers to | Rating | Shop | In stock | Sort
   Phones + tablets:  Search | Filters | Sort   ("Filters" opens one panel with all the same options)
   ProductsPage keeps the filters in the URL. This file only shows them and calls onChange({ name: value }). */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatPKR } from "../../components/Feedback.jsx";
import "./filters.css";

const CITIES = ["Lahore", "Karachi", "Islamabad", "Faisalabad", "Multan"];
const SORT_OPTIONS = [
  ["relevance", "Recommended"], ["best-selling", "Best Selling"], ["top-rated", "Top Rated"],
  ["newest", "Newest"], ["price-asc", "Price: Low to High"], ["price-desc", "Price: High to Low"]
];
const PRICE_RANGES = [["", "", "Any price"], ["", "500", "Under Rs 500"], ["500", "1000", "Rs 500 – 1,000"], ["1000", "2000", "Rs 1,000 – 2,000"], ["2000", "", "Rs 2,000 & above"]];
const RATINGS = [["", "Any rating"], ["4", "4 & above"], ["3", "3 & above"]];

const wholeNumber = (v) => (v === "" || !(Number(v) >= 0) ? "" : String(Math.min(9999999, Math.floor(Number(v)))));

function priceText(min, max) {
  if (min && max) return `${formatPKR(Number(min))} – ${Number(max).toLocaleString("en-US")}`;
  if (min) return `${formatPKR(Number(min))} & above`;
  return max ? `Under ${formatPKR(Number(max))}` : "";
}

/* Text box that waits until you stop typing, so we don't call the server for every letter */
function TypingInput({ value, onCommit, ...rest }) {
  const [text, setText] = useState(value);
  const timer = useRef(null);
  const commit = useRef(onCommit);
  commit.current = onCommit;

  useEffect(() => { clearTimeout(timer.current); setText(value); }, [value]); // e.g. "Clear filters" or the back button
  useEffect(() => () => clearTimeout(timer.current), []);

  const onChange = (e) => {
    const next = e.target.value;
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit.current(next), 350);
  };
  return <input {...rest} value={text} onChange={onChange} />;
}

/* true on phones and tablets. The number is also used in filters.css */
const SMALL = "(max-width: 1100px)";
function useSmallScreen() {
  const [small, setSmall] = useState(() => window.matchMedia(SMALL).matches);
  useEffect(() => {
    const media = window.matchMedia(SMALL);
    const update = () => setSmall(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return small;
}

/* A button that opens a small panel. Closes with a click outside or Escape. `value` is the chosen text, for example "Karachi". */
function FilterMenu({ id, label, value, title = label, alignRight = false, children }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const escape = (e) => { if (e.key === "Escape") { setOpen(false); button.current.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  const close = () => { setOpen(false); button.current.focus(); };
  return (
    <div className="filter-menu" ref={box}>
      <button type="button" id={id} ref={button} className={`filter-btn ${value ? "is-on" : ""}`} aria-haspopup="dialog" aria-expanded={open}
        aria-label={value ? `${title}: ${value}` : title} onClick={() => setOpen((o) => !o)}>
        <span>{value || label}</span>
        <svg viewBox="0 0 12 8" width="10" height="7" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open ? <div className={`filter-panel ${alignRight ? "align-right" : ""}`} role="dialog" aria-label={title}>{children(close)}</div> : null}
    </div>
  );
}

function Option({ on, onClick, children }) {
  return <button type="button" className={`filter-option ${on ? "is-on" : ""}`} aria-pressed={on} onClick={onClick}><span>{children}</span>{on ? <b aria-hidden="true">✓</b> : null}</button>;
}

/* ---------- The options. Used in the small panels AND in the phone panel ---------- */
function PriceOptions({ f, onChange, onPick }) {
  const wrongPrice = f.min && f.max && Number(f.min) > Number(f.max);
  return (
    <>
      <div className="filter-options">
        {PRICE_RANGES.map(([min, max, text]) => <Option key={text} on={f.min === min && f.max === max} onClick={() => onPick({ min, max })}>{text}</Option>)}
      </div>
      <p className="filter-sub">Your own range (PKR)</p>
      <div className="filter-price">
        <TypingInput type="number" inputMode="numeric" min="0" step="50" className="filter-input" placeholder="Min" aria-label="Minimum price" value={f.min} onCommit={(v) => onChange({ min: wholeNumber(v) })} />
        <span aria-hidden="true">–</span>
        <TypingInput type="number" inputMode="numeric" min="0" step="50" className="filter-input" placeholder="Max" aria-label="Maximum price" value={f.max} onCommit={(v) => onChange({ max: wholeNumber(v) })} />
      </div>
      {wrongPrice ? <p className="filter-note" role="alert">Min is bigger than Max, so nothing can match.</p> : null}
    </>
  );
}

function CityOptions({ f, onPick }) {
  return (
    <div className="filter-options">
      <Option on={!f.city} onClick={() => onPick({ city: "" })}>Any city</Option>
      {CITIES.map((c) => <Option key={c} on={f.city === c} onClick={() => onPick({ city: c })}>{c}</Option>)}
    </div>
  );
}

function RatingOptions({ f, onPick }) {
  return (
    <div className="filter-options">
      {RATINGS.map(([value, text]) => (
        <Option key={text} on={f.rating === value} onClick={() => onPick({ rating: value })}>
          {value ? <i className="filter-stars" aria-hidden="true">{"★".repeat(value)}{"☆".repeat(5 - value)}</i> : null}{text}
        </Option>
      ))}
    </div>
  );
}

function ShopOptions({ f, shops, onPick }) {
  const [word, setWord] = useState("");
  const rows = shops.filter((s) => s.name.toLowerCase().includes(word.trim().toLowerCase()));
  return (
    <>
      {shops.length > 6 ? <input type="search" className="filter-input" placeholder="Find a shop..." aria-label="Find a shop" maxLength="40" value={word} onChange={(e) => setWord(e.target.value)} /> : null}
      <div className="filter-options">
        <Option on={!f.shop} onClick={() => onPick({ shop: "" })}>All shops</Option>
        {rows.map((s) => <Option key={s._id} on={f.shop === s._id} onClick={() => onPick({ shop: s._id })}>{s.name}</Option>)}
        {!rows.length ? <p className="filter-note">No shop with this name.</p> : null}
      </div>
    </>
  );
}

function StockSwitch({ f, onChange }) {
  return (
    <button type="button" id="fStock" role="switch" aria-checked={f.stock === "1"} className={`filter-btn filter-switch ${f.stock ? "is-on" : ""}`}
      onClick={() => onChange({ stock: f.stock ? "" : "1" })}><i aria-hidden="true"></i><span>In stock</span></button>
  );
}

/* Phones + tablets: every filter in one panel. The products behind it change at once, the last button only closes it */
function FilterSheet({ f, shops, countText, onChange, onClear, onClose }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab") return;
      const items = [...box.current.querySelectorAll("button:not(:disabled), input")]; // keep the Tab key inside the panel
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0]).focus(); }
    };
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind doesn't scroll
    document.addEventListener("keydown", onKey);
    box.current.querySelector("button").focus();
    return () => { document.body.style.overflow = before; document.removeEventListener("keydown", onKey); };
  }, []);

  return createPortal(
    <div className="filter-sheet-wrap">
      <div className="filter-backdrop" onClick={onClose}></div>
      <div className="filter-sheet" role="dialog" aria-modal="true" aria-label="Filters" ref={box}>
        <header><h2>Filters</h2><button type="button" aria-label="Close filters" onClick={onClose}>✕</button></header>
        <div className="filter-sheet-body">
          <section><h3>Price</h3><PriceOptions f={f} onChange={onChange} onPick={onChange} /></section>
          <section><h3>Delivers to</h3><CityOptions f={f} onPick={onChange} /></section>
          <section><h3>Customer rating</h3><RatingOptions f={f} onPick={onChange} /></section>
          <section><h3>Shop</h3><ShopOptions f={f} shops={shops} onPick={onChange} /></section>
          <section><h3>Availability</h3><StockSwitch f={f} onChange={onChange} /></section>
        </div>
        <footer>
          <button type="button" className="btn btn-outline" onClick={onClear}>Clear all</button>
          <button type="button" className="btn btn-primary" onClick={onClose}>{countText ? `Show ${countText}` : "Show products"}</button>
        </footer>
      </div>
    </div>,
    document.body
  );
}

/* f = the filters from the URL, shops = [{ _id, name }], sort = the order used now, defaultSort = the order when none is chosen */
export default function FilterBar({ f, shops, sort, defaultSort, countText, onChange, onClear }) {
  const small = useSmallScreen();
  const [sheet, setSheet] = useState(false);
  const sheetButton = useRef(null);
  useEffect(() => { if (!small) setSheet(false); }, [small]); // e.g. the tablet was turned
  const shop = shops.find((s) => s._id === f.shop);
  const active = [f.min || f.max, f.city, f.rating, f.shop, f.stock].filter(Boolean).length;
  const closeSheet = () => { setSheet(false); if (sheetButton.current) sheetButton.current.focus(); };
  const pickAndClose = (close) => (changes) => { onChange(changes); close(); };

  return (
    <div className="filter-bar" role="group" aria-label="Filter and sort products">
      <div className="filter-search">
        <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m13.2 13.2 4.3 4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <TypingInput type="search" id="fQ" aria-label="Search products" maxLength="60" placeholder="Sunflower, candle, cake..." value={f.q}
          onCommit={(v) => onChange({ q: v.trim() ? v : "" })} />
      </div>

      {small ? (
        <button type="button" id="fAll" ref={sheetButton} className={`filter-btn ${active ? "is-on" : ""}`} aria-haspopup="dialog" aria-expanded={sheet} onClick={() => setSheet(true)}>
          <svg viewBox="0 0 18 14" width="16" height="13" aria-hidden="true"><path d="M1 3h16M1 11h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="12" cy="3" r="2.2" fill="#fff" stroke="currentColor" strokeWidth="1.8" /><circle cx="6" cy="11" r="2.2" fill="#fff" stroke="currentColor" strokeWidth="1.8" /></svg>
          <span>Filters</span>{active ? <b className="filter-number">{active}</b> : null}
        </button>
      ) : (
        <>
          <FilterMenu id="fPrice" label="Price" value={priceText(f.min, f.max)}>{(close) => <PriceOptions f={f} onChange={onChange} onPick={pickAndClose(close)} />}</FilterMenu>
          <FilterMenu id="fCity" label="Delivers to" value={f.city}>{(close) => <CityOptions f={f} onPick={pickAndClose(close)} />}</FilterMenu>
          <FilterMenu id="fRating" label="Rating" title="Customer rating" value={f.rating ? `${f.rating}★ & above` : ""}>{(close) => <RatingOptions f={f} onPick={pickAndClose(close)} />}</FilterMenu>
          <FilterMenu id="fShop" label="Shop" value={f.shop ? (shop ? shop.name : "Shop chosen") : ""}>{(close) => <ShopOptions f={f} shops={shops} onPick={pickAndClose(close)} />}</FilterMenu>
          <StockSwitch f={f} onChange={onChange} />
        </>
      )}

      <div className="filter-sort">
        <FilterMenu id="fSort" title="Sort by" label={<><small>Sort: </small>{(SORT_OPTIONS.find(([v]) => v === sort) || SORT_OPTIONS[0])[1]}</>} alignRight>
          {(close) => (
            <div className="filter-options">
              {SORT_OPTIONS.map(([value, text]) => <Option key={value} on={sort === value} onClick={() => pickAndClose(close)({ sort: value === defaultSort ? "" : value })}>{text}</Option>)}
            </div>
          )}
        </FilterMenu>
      </div>

      {small && sheet ? <FilterSheet f={f} shops={shops} countText={countText} onChange={onChange} onClear={onClear} onClose={closeSheet} /> : null}
    </div>
  );
}
