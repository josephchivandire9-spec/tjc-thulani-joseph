import { useEffect, useState } from "react";

export function sharedItemElementId(id: string): string {
  return `tjc-item-${id}`;
}

/**
 * Reads ?item=<id> from the URL, smoothly scrolls the matching card/row into view
 * once rendered, and exposes highlightedId for a subtle gold focus outline.
 */
export function useSharedItemHighlight(ready: boolean): string | null {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("item")?.trim();
    if (!id) return;

    const el = document.getElementById(sharedItemElementId(id));
    if (!el) return;

    setHighlightedId(id);
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);

    const timer = window.setTimeout(() => {
      setHighlightedId(null);
    }, 6500);

    return () => window.clearTimeout(timer);
  }, [ready]);

  return highlightedId;
}
