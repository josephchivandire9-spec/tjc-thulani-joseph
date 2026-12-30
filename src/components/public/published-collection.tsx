import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { services } from "@/services";
import type { BaseRecord } from "@/types";
import { SafeImage } from "@/components/public/home/safe-image";
import { DynamicJsonLd, buildPublishedListSchema } from "@/components/public/dynamic-schema";
import { ShareButton } from "@/components/public/share-button";
import { useSharedItemHighlight, sharedItemElementId } from "@/hooks/use-shared-item";

/** A published content row as stored in every TJC OS content table. */
export interface PublishedRecord extends BaseRecord {
  title: string | null;
  slug: string | null;
  description: string | null;
  body: string | null;
  url: string | null;
  thumbnail_url: string | null;
  category: string | null;
  published_at: string | null;
}

interface Props {
  /** Supabase table backing this page. */
  resource: string;
  emptyTitle: string;
  emptyBody: string;
  /** Render the long-form body (used by the biography page). */
  showBody?: boolean;
}

/**
 * Reads published records straight from Supabase through the service layer and
 * renders them in the existing surface-panel style. Falls back to the same
 * honest empty state the page shipped with — no mock data, no design changes.
 */
export function PublishedCollection({ resource, emptyTitle, emptyBody, showBody = false }: Props) {
  const query = useQuery({
    queryKey: ["public", resource],
    queryFn: () => services().repository<PublishedRecord>(resource).list({ status: "published", perPage: 48 }),
  });

  const items = useMemo(
    () => query.data?.data?.items ?? [],
    [query.data?.data?.items],
  );
  const schemaData = useMemo(
    () => buildPublishedListSchema(resource, items),
    [resource, items],
  );
  const highlightedId = useSharedItemHighlight(!query.isPending && items.length > 0);
  const sharePath =
    resource === "posts"
      ? "/blog"
      : resource === "news"
        ? "/news"
        : resource === "projects"
          ? "/projects"
          : "/";

  if (query.isPending) {
    return (
      <section className="container-tjc section-y">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  if (query.data?.error || items.length === 0) {
    return <EmptyState title={emptyTitle} body={emptyBody} />;
  }

  return (
    <section className="container-tjc section-y">
      <DynamicJsonLd schemaKey={`published-${resource}`} data={schemaData} />
      <div className={showBody ? "mx-auto max-w-3xl space-y-8" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
        {items.map((item) => {
          const title = item.title ?? "Untitled";
          const hasLink = Boolean(item.url && !showBody);

          return (
            <article
              key={item.id}
              id={sharedItemElementId(item.id)}
              className={`surface-panel flex h-full scroll-mt-24 flex-col overflow-hidden rounded-2xl transition-transform ${
                hasLink ? "hover:-translate-y-0.5" : ""
              } ${highlightedId === item.id ? "ring-2 ring-gold/70" : ""}`}
            >
              {item.thumbnail_url && !showBody && (
                hasLink ? (
                  <a href={item.url as string} target="_blank" rel="noreferrer noopener" className="block">
                    <SafeImage
                      src={item.thumbnail_url}
                      alt={title}
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                    />
                  </a>
                ) : (
                  <SafeImage
                    src={item.thumbnail_url}
                    alt={title}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                )
              )}
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {item.category && (
                      <p className="text-xs uppercase tracking-[0.28em] text-gold">{item.category}</p>
                    )}
                    <h2 className={`${item.category ? "mt-2" : ""} font-display text-xl font-semibold`}>
                      {hasLink ? (
                        <a
                          href={item.url as string}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1.5 hover:text-gold"
                        >
                          <span>{title}</span>
                          <ExternalLink className="size-3.5 shrink-0 text-gold" aria-hidden />
                        </a>
                      ) : (
                        title
                      )}
                    </h2>
                  </div>
                  <ShareButton
                    path={sharePath}
                    itemId={item.id}
                    title={title}
                    {...(item.description ? { text: item.description.slice(0, 90) } : {})}
                  />
                </div>
                {item.description && (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                )}
                {showBody && item.body && (
                  <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
