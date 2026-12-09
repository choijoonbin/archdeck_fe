export const views = [
  "home",
  "topics",
  "comparisons",
  "glossary",
  "checklists",
  "learning",
  "insights",
  "research",
  "users",
  "studio",
  "paths",
] as const;
export type View = (typeof views)[number] | "not-found";
export interface WorkspaceRoute {
  view: View;
  id: string;
  tab: string;
  step: number;
  query: string;
  category: string;
  tags: string[];
  domain: string;
  from: string;
  to: string;
  params: Record<string, string>;
}
export type RoutePatch = Record<string, string | number | string[] | undefined>;
export function readRoute(): WorkspaceRoute {
  const parts = location.pathname.split("/").filter(Boolean);
  let id = "",
    invalid = parts.length > 2;
  try {
    id = decodeURIComponent(parts[1] || "");
  } catch {
    invalid = true;
  }
  const view = !parts[0]
    ? "home"
    : views.includes(parts[0] as any) && !invalid
      ? (parts[0] as View)
      : "not-found";
  const p = new URLSearchParams(location.search);
  const step = Number(p.get("step") || 0);
  return {
    view,
    id: id || p.get("item") || "",
    tab: p.get("tab") || "overview",
    step: Number.isInteger(step) && step >= 0 && step < 10000 ? step : 0,
    query: p.get("q") || "",
    category: p.get("category") || "ALL",
    tags: p.getAll("tag"),
    domain: p.get("domain") || "",
    from: p.get("from") || "",
    to: p.get("to") || "",
    params: Object.fromEntries(p.entries()),
  };
}
export function routeUrl(view: View, id = "", patch: RoutePatch = {}) {
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === "" || value === "ALL") continue;
    if (Array.isArray(value)) value.forEach((v) => p.append(key, v));
    else p.set(key, String(value));
  }
  return (
    (view === "home"
      ? "/"
      : "/" + view + (id ? "/" + encodeURIComponent(id) : "")) +
    (p.size ? "?" + p.toString() : "")
  );
}
