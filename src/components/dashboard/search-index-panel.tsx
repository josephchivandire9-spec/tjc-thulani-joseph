import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, Globe, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import { isBeatRecord } from "@/types/storefront";

const SITE_ORIGIN = "https://my-page.tjc-thulani-joseph-os.workers.dev";

const CORE_ROUTES: Array<{ path: string; priority: string; changefreq: string; label: string }> = [
  { path: "/", priority: "1.0", changefreq: "daily", label: "Home" },
  { path: "/music", priority: "0.9", changefreq: "weekly", label: "Music Catalog" },
  { path: "/beats", priority: "0.9", changefreq: "weekly", label: "Beat Store & Licensing" },
  { path: "/videos", priority: "0.8", changefreq: "weekly", label: "Videos" },
  { path: "/gallery", priority: "0.7", changefreq: "weekly", label: "Gallery" },
  { path: "/blog", priority: "0.8", changefreq: "weekly", label: "Blog" },
  { path: "/news", priority: "0.7", changefreq: "weekly", label: "News & Releases" },
  { path: "/projects", priority: "0.7", changefreq: "monthly", label: "Projects" },
  { path: "/biography", priority: "0.7", changefreq: "monthly", label: "Biography" },
  { path: "/verify", priority: "0.8", changefreq: "weekly", label: "Licence Verification" },
  { path: "/contact", priority: "0.6", changefreq: "monthly", label: "Contact & Bookings" },
  { path: "/policies", priority: "0.5", changefreq: "monthly", label: "Policies & Terms" },
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(raw: string | null | undefined): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return new Date().toISOString().slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10);
}

interface IndexBundle {
  songs: ContentRecord[];
  beats: ContentRecord[];
  videos: ContentRecord[];
  gallery: ContentRecord[];
  posts: ContentRecord[];
  news: ContentRecord[];
  projects: ContentRecord[];
}

async function fetchPublished(resource: string): Promise<ContentRecord[]> {
  const res = await services()
    .repository<ContentRecord>(resource)
    .list({ status: "published", perPage: 100 });
  if (res.error) return [];
  return res.data.items.filter((item) => item.deleted_at === null);
}

function downloadTextFile(filename: string, contents: string, mime: string) {
  const blob = new Blob([contents], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function SearchIndexPanel() {
  const [copiedKey, setCopiedKey] = useState<"sitemap" | "llms" | null>(null);

  const query = useQuery<IndexBundle>({
    queryKey: ["admin", "seo", "search-index"],
    queryFn: async () => {
      const [catalog, videos, gallery, posts, news, projects] = await Promise.all([
        fetchPublished("songs"),
        fetchPublished("videos"),
        fetchPublished("gallery"),
        fetchPublished("posts"),
        fetchPublished("news"),
        fetchPublished("projects"),
      ]);
      const songs = catalog.filter((item) => !isBeatRecord(item));
      const beats = catalog.filter((item) => isBeatRecord(item));
      return { songs, beats, videos, gallery, posts, news, projects };
    },
    staleTime: 30_000,
  });

  const bundle = query.data;

  const sitemapXml = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const urls: string[] = [];

    for (const route of CORE_ROUTES) {
      urls.push(
        `  <url>\n    <loc>${escapeXml(`${SITE_ORIGIN}${route.path}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${route.changefreq}</changefreq>\n    <priority>${route.priority}</priority>\n  </url>`,
      );
    }

    if (bundle) {
      const collections: Array<{ path: string; items: ContentRecord[]; priority: string }> = [
        { path: "/music", items: bundle.songs, priority: "0.8" },
        { path: "/beats", items: bundle.beats, priority: "0.8" },
        { path: "/videos", items: bundle.videos, priority: "0.7" },
        { path: "/gallery", items: bundle.gallery, priority: "0.6" },
        { path: "/blog", items: bundle.posts, priority: "0.7" },
        { path: "/news", items: bundle.news, priority: "0.7" },
        { path: "/projects", items: bundle.projects, priority: "0.6" },
      ];

      for (const collection of collections) {
        for (const item of collection.items) {
          const loc = `${SITE_ORIGIN}${collection.path}?item=${encodeURIComponent(item.id)}`;
          const lastmod = toIsoDate(item.updated_at ?? item.published_at);
          urls.push(
            `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${collection.priority}</priority>\n  </url>`,
          );
        }
      }
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  }, [bundle]);

  const llmsTxt = useMemo(() => {
    const lines: string[] = [
      "# TJC | Thulani Joseph",
      "",
      "> Official digital headquarters for Thulani Joseph (TJC OS) — Zambian Gospel/Christian artist, producer, songwriter, and beat store.",
      "",
      `Official URL: ${SITE_ORIGIN}`,
      "",
      "## Core Pages",
      ...CORE_ROUTES.map((r) => `- [${r.label}](${SITE_ORIGIN}${r.path})`),
      "",
      "## Plans & Licensing",
      "- Free Plan ($0): Unlimited streaming of published music and beat previews.",
      "- Downloads & Membership: Pay per song download or upgrade to Supporter / All-Access VIP.",
      "- Beat Licensing: 4-tier system (Basic, Premium, Unlimited, Exclusive) under TJC-AGR-v1.0 with permanent QR-verified certificates at /verify.",
    ];

    if (bundle) {
      const appendList = (heading: string, path: string, items: ContentRecord[]) => {
        if (items.length === 0) return;
        lines.push("", `## ${heading} (${items.length})`);
        for (const item of items.slice(0, 60)) {
          const title = (item.title ?? "Untitled").replace(/\s+/g, " ").trim();
          const url = `${SITE_ORIGIN}${path}?item=${encodeURIComponent(item.id)}`;
          const desc = item.description
            ? `: ${item.description.replace(/\s+/g, " ").trim().slice(0, 120)}`
            : "";
          lines.push(`- [${title}](${url})${desc}`);
        }
      };

      appendList("Published Songs", "/music", bundle.songs);
      appendList("Published Beats", "/beats", bundle.beats);
      appendList("Published Videos", "/videos", bundle.videos);
      appendList("Published Gallery", "/gallery", bundle.gallery);
      appendList("Blog Posts", "/blog", bundle.posts);
      appendList("News & Updates", "/news", bundle.news);
      appendList("Projects", "/projects", bundle.projects);
    }

    return `${lines.join("\n")}\n`;
  }, [bundle]);

  const totalItems = bundle
    ? bundle.songs.length +
      bundle.beats.length +
      bundle.videos.length +
      bundle.gallery.length +
      bundle.posts.length +
      bundle.news.length +
      bundle.projects.length
    : 0;

  async function handleCopy(key: "sitemap" | "llms", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(key === "sitemap" ? "sitemap.xml copied" : "llms.txt copied");
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Could not copy automatically. Use the Download button instead.");
    }
  }

  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.24em] text-gold">
            <Sparkles className="size-3.5" aria-hidden />
            Google & AI Search Index
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Live sitemap.xml &amp; llms.txt Exporter
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Automatically includes every published song, beat, video, photo, blog post, news item,
            and project using shareable deep links. Copy or download either file whenever you publish new releases.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 px-4 py-2.5 text-right">
          <p className="text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">
            Indexed items
          </p>
          <p className="numeric font-mono text-2xl font-bold text-gold tabular-nums">
            {query.isPending ? "…" : totalItems}
          </p>
        </div>
      </div>

      {bundle && (
        <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "Songs", count: bundle.songs.length },
            { label: "Beats", count: bundle.beats.length },
            { label: "Videos", count: bundle.videos.length },
            { label: "Gallery", count: bundle.gallery.length },
            { label: "Blog", count: bundle.posts.length },
            { label: "News", count: bundle.news.length },
            { label: "Projects", count: bundle.projects.length },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-border/70 bg-background/50 px-3 py-2">
              <p className="text-muted-foreground">{stat.label}</p>
              <p className="numeric font-mono text-base font-semibold text-foreground tabular-nums">
                {stat.count}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-background/50 p-4">
          <div className="flex items-center gap-2">
            <Globe className="size-4 text-gold" aria-hidden />
            <h3 className="font-display text-sm font-semibold">sitemap.xml</h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            For Google Search Console and Bing Webmaster submission ({CORE_ROUTES.length + totalItems} URLs).
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleCopy("sitemap", sitemapXml)}
              className="gap-1.5"
            >
              {copiedKey === "sitemap" ? (
                <Check className="size-3.5 text-gold" aria-hidden />
              ) : (
                <Copy className="size-3.5" aria-hidden />
              )}
              Copy sitemap.xml
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => downloadTextFile("sitemap.xml", sitemapXml, "application/xml")}
              className="btn-gold gap-1.5 text-gold-foreground"
            >
              <Download className="size-3.5" aria-hidden />
              Download
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background/50 p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-gold" aria-hidden />
            <h3 className="font-display text-sm font-semibold">llms.txt</h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Plain-text catalog guide so AI assistants and answer engines discover every TJC release.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleCopy("llms", llmsTxt)}
              className="gap-1.5"
            >
              {copiedKey === "llms" ? (
                <Check className="size-3.5 text-gold" aria-hidden />
              ) : (
                <Copy className="size-3.5" aria-hidden />
              )}
              Copy llms.txt
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => downloadTextFile("llms.txt", llmsTxt, "text/plain")}
              className="btn-gold gap-1.5 text-gold-foreground"
            >
              <Download className="size-3.5" aria-hidden />
              Download
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
