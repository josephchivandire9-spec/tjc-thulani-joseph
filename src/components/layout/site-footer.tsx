
import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { SocialLinks } from "@/components/public/social-links";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/constants/site";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = useRouterState({
    select: (s) => s.location.pathname,
  });

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };

    onScroll();

    window.addEventListener("scroll", onScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-all duration-300",
        scrolled
          ? "surface-glass border-border/70 shadow-lg shadow-black/10"
          : "border-border/40 bg-background/85 backdrop-blur-md",
      )}
    >
      <div className="container-tjc flex h-20 items-center justify-between gap-4">
        <Logo />

        {/* Desktop primary navigation */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-0.5 xl:flex"
        >
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{
                exact: item.to === "/",
              }}
              className={cn(
                "rounded-full px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors duration-200 hover:bg-gold/5 hover:text-foreground",
                pathname === item.to && "text-gold",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden 2xl:block">
            <SocialLinks title="Follow TJC" />
          </div>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="hidden border-gold/40 bg-transparent text-gold hover:bg-gold/10 sm:inline-flex"
          >
            <Link to="/auth">
              <ShieldCheck
                className="size-4"
                aria-hidden="true"
              />
              TJC OS
            </Link>
          </Button>

          {/* Mobile and tablet navigation */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild className="xl:hidden">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Open navigation menu"
                aria-expanded={open}
              >
                <Menu className="size-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>

            <SheetContent
              side="right"
              className="w-[86vw] border-border bg-background sm:w-96"
            >
              <SheetTitle className="sr-only">
                TJC OS navigation
              </SheetTitle>

              <div className="mb-7 mt-8 border-b border-border pb-5">
                <p className="font-display text-lg font-bold tracking-[0.14em] text-gold-gradient">
                  TJC OS
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Explore the official website
                </p>
              </div>

              <nav
                aria-label="Mobile"
                className="flex flex-col gap-1"
              >
                {PRIMARY_NAV.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeOptions={{
                      exact: item.to === "/",
                    }}
                    className={cn(
                      "rounded-lg px-3 py-3 font-display text-base text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
                      pathname === item.to &&
                        "bg-gold/5 text-gold",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-6 border-t border-border pt-6">
                <SocialLinks title="Follow TJC" />
              </div>

              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 border-t border-border pt-6">
                {SECONDARY_NAV.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="text-xs uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-gold"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              <Button
                asChild
                className="mt-8 w-full"
              >
                <Link to="/auth">
                  <ShieldCheck
                    className="size-4"
                    aria-hidden="true"
                  />
                  Enter TJC OS
                </Link>
              </Button>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
