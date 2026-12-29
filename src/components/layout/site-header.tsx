import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200",
        scrolled
          ? "border-border bg-background/95 backdrop-blur-xl"
          : "border-border/50 bg-background/80 backdrop-blur-md",
      )}
    >
      <div className="container-tjc flex h-[4.25rem] items-center justify-center sm:h-[4.75rem]">
        <Link
          to="/"
          className="group flex flex-col items-center leading-none"
          aria-label="TJC OS — TJC Thulani Joseph"
        >
          <span className="font-display text-xl font-extrabold tracking-[0.06em] text-foreground transition-colors group-hover:text-gold sm:text-2xl">
            TJC OS
          </span>
          <span className="mt-1 text-[0.7rem] font-medium tracking-[0.22em] text-gold/90 uppercase">
            TJC Thulani Joseph
          </span>
        </Link>
      </div>
    </header>
  );
}
