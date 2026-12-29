import { Link } from "@tanstack/react-router";
import { usePublicSiteSettings } from "@/components/public/site-settings";
import { useStorefront } from "@/contexts/storefront-context";
import { MORE_NAV, PRIMARY_NAV, SECONDARY_NAV, SITE } from "@/constants/site";

export function SiteFooter() {
  const { settings } = usePublicSiteSettings();
  const { setLibraryOpen } = useStorefront();

  const copyright =
    settings.copyright ||
    `© ${new Date().getFullYear()} ${settings.siteName || SITE.name}`;

  return (
    <footer className="border-t border-border bg-card/60">
      <div className="container-tjc flex flex-col gap-10 py-14 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-sm space-y-2.5">
          <Link to="/" className="block font-display text-2xl font-extrabold tracking-[0.06em] text-foreground hover:text-gold">
            TJC OS
          </Link>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-gold/85">
            TJC Thulani Joseph
          </p>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          <nav aria-label="Listen & Shop" className="flex flex-col gap-2.5">
            <h2 className="mb-1 text-xs font-semibold text-gold">Listen & Shop</h2>
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="text-left text-sm text-muted-foreground transition-colors hover:text-gold"
            >
              My Library
            </button>
          </nav>

          <nav aria-label="World" className="flex flex-col gap-2.5">
            <h2 className="mb-1 text-xs font-semibold text-gold">World</h2>
            {MORE_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <nav aria-label="More" className="flex flex-col gap-2.5">
            <h2 className="mb-1 text-xs font-semibold text-gold">More</h2>
            {SECONDARY_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/verify"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Verify Licence
            </Link>
            <Link
              to="/tjc-os"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              TJC OS
            </Link>
          </nav>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-tjc flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p className="numeric">{copyright}</p>
          <p>{SITE.fullName}</p>
        </div>
      </div>
    </footer>
  );
}
