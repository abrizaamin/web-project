/* useCategories.js - The category list, loaded once and shared by every page (owner: Member 2)
   const { categories, categoryOf } = useCategories();   categoryOf("crochet").name */
import { useCallback, useEffect, useState } from "react";
import api from "../../lib/api.js";

let cached = null;  // the list, after the first load
let loading = null; // the request that is running now

function loadCategories() {
  if (!loading) {
    loading = api.get("/categories")
      .then(({ data }) => { cached = data; return data; })
      .finally(() => { loading = null; });
  }
  return loading;
}

/* The admin categories page calls this after a change */
export function forgetCategories() { cached = null; }

export function useCategories() {
  const [categories, setCategories] = useState(cached || []);

  useEffect(() => {
    // The list may have arrived between the first render and this effect
    if (cached) { setCategories(cached); return undefined; }
    let alive = true;
    loadCategories().then((list) => { if (alive) setCategories(list); }).catch(() => { /* pages still work, just without category names */ });
    return () => { alive = false; };
  }, []);

  const categoryOf = useCallback(
    (slug) => categories.find((c) => c.slug === slug) || { slug, name: slug || "Handmade", emoji: "🎁", subCategories: [] },
    [categories]
  );
  return { categories, categoryOf };
}
