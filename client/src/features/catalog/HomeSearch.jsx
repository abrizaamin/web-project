/* HomeSearch.jsx - Search box with suggestions while you type (owner: Member 2).  Legacy: old/js/home.js
   Keyboard: up/down arrows move, Enter opens, Escape closes. */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../lib/api.js";
import { formatPKR } from "../../components/Feedback.jsx";

const POPULAR = ["bouquet", "vanilla", "birthday", "eid"];
const searchUrl = (q) => (q ? `/products?q=${encodeURIComponent(q)}` : "/products");

export default function HomeSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [options, setOptions] = useState([]); // [{ to, label, hint }]
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef(null);
  const q = text.trim();

  useEffect(() => {
    if (q.length < 2) { setOptions([]); setOpen(false); return undefined; }
    const controller = new AbortController();
    const timer = setTimeout(() => { // wait until typing stops
      api.get("/products/suggestions", { params: { q }, signal: controller.signal }).then(({ data }) => {
        setOptions([
          ...data.categories.map((c) => ({ to: `/products?category=${encodeURIComponent(c.slug)}`, label: `${c.emoji} ${c.name}`, hint: "Category" })),
          ...data.shops.map((s) => ({ to: `/shop/${s._id}`, label: s.name, hint: "Shop" })),
          ...data.products.map((p) => ({ to: `/product/${p._id}`, label: p.title, hint: formatPKR(p.price) })),
          { to: searchUrl(q), label: `See all results for “${q}”`, hint: "↵" }
        ]);
        setActive(-1);
        setOpen(Boolean(box.current && box.current.contains(document.activeElement)));
      }).catch(() => { /* search still works with Enter */ });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q]);

  const onKeyDown = (e) => {
    if (e.key === "Escape" && open) {
      e.preventDefault(); // close the list but keep the text (a second Escape clears it)
      setOpen(false);
      setActive(-1);
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && options.length) {
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i === -1 && step === -1 ? options.length - 1 : (i + step + options.length) % options.length));
    }
  };

  const submit = (e) => {
    e.preventDefault();
    navigate(open && options[active] ? options[active].to : searchUrl(q));
  };

  // Close when the focus leaves the whole box (not when moving from the input to a suggestion)
  const onBlur = (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); };

  return (
    <div className="home-search" ref={box} onBlur={onBlur}>
      <form role="search" onSubmit={submit} autoComplete="off">
        <label htmlFor="homeSearch" className="visually-hidden">Search handmade products</label>
        <input type="search" id="homeSearch" maxLength="60" placeholder="Search crochet, candles, cakes, shops..." value={text}
          role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls="homeSuggest"
          aria-activedescendant={open && active >= 0 ? `suggest-${active}` : undefined}
          onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} onFocus={() => setOpen(options.length > 0)} />
        <button type="submit">Search</button>
      </form>
      <ul className="search-suggest" id="homeSuggest" role="listbox" aria-label="Suggestions" hidden={!open}>
        {options.map((o, i) => (
          <li key={o.to + o.label} id={`suggest-${i}`} role="option" aria-selected={i === active}>
            <Link to={o.to} tabIndex={-1} className={i === active ? "is-active" : ""}><span>{o.label}</span><small>{o.hint}</small></Link>
          </li>
        ))}
      </ul>
      <div className="popular-searches">
        <span className="muted">Popular:</span>
        {POPULAR.map((word) => <Link key={word} to={searchUrl(word)}>{word}</Link>)}
      </div>
    </div>
  );
}
