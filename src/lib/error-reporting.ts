export type AppErrorContext = Record<string, unknown>;

export function reportAppError(error: unknown, context: AppErrorContext = {}) {
  const route = typeof window !== "undefined" ? window.location.pathname : "server";
  const message =
    error instanceof Response
      ? `Response ${error.status}${error.url ? ` at ${error.url}` : ""}`
      : error instanceof Error
        ? error.message
        : String(error);

  const stack = error instanceof Error ? error.stack : undefined;

  console.error("[TJC OS Error]", {
    message,
    route,
    ...context,
    ...(stack ? { stack } : {}),
  });
}
