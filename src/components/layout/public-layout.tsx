import type { ReactNode } from "react";
import { ShoppingBag } from "lucide-react";
import { PublicSiteMetadata } from "@/components/public/site-settings";
import { useStorefront } from "@/contexts/storefront-context";
import { usePlayer } from "@/components/public/player/player";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

function FloatingBagButton() {
  const { cart, setCartOpen } = useStorefront();
  const { current } = usePlayer();

  if (cart.length === 0) return null;

  return (
    <button
      type="button"
      onClick={() => setCartOpen(true)}
      aria-label={`Open bag with ${cart.length} items`}
      className={`fixed right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full border border-gold/50 bg-card/95 px-4 text-xs font-semibold text-foreground shadow-xl backdrop-blur-md transition-transform hover:scale-105 hover:border-gold ${
        current ? "bottom-24" : "bottom-5"
      }`}
    >
      <ShoppingBag className="size-4 text-gold" aria-hidden />
      <span className="numeric tabular-nums">Bag ({cart.length})</span>
    </button>
  );
}

export function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicSiteMetadata />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-gold focus:px-4 focus:py-2 focus:text-gold-foreground"
      >
        Skip to content
      </a>

      <SiteHeader />

      <main
        id="main"
        className="flex-1 pt-[4.25rem] sm:pt-[4.75rem]"
      >
        {children}
      </main>

      <SiteFooter />
      <FloatingBagButton />
    </div>
  );
}
