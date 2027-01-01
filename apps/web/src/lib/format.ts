// Used by client components too: don't import @pulse/core (and with it the database) here.

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "45 seconds", "3 minutes", "2 h 5 min", "3 days" */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return plural(s, "second");
  const m = Math.floor(s / 60);
  if (m < 60) return plural(m, "minute");
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : plural(h, "hour");
  return plural(Math.floor(h / 24), "day");
}

export function timeAgo(date: Date, now = Date.now()): string {
  const ms = now - date.getTime();
  return ms < 5_000 ? "just now" : `${formatDuration(ms)} ago`;
}

/** "every 30 seconds", "every minute" */
export function formatInterval(seconds: number): string {
  const text = formatDuration(seconds * 1000);
  return `every ${text.replace(/^1 (?=[a-z]+$)/, "")}`;
}

/** Rounds down, so 99.996% never reads as a perfect 100%. */
export function formatPercent(ratio: number | null | undefined): string {
  if (ratio == null) return "No data";
  return `${Math.floor(ratio * 10_000) / 100}%`;
}

export function formatSeconds(ms: number | null | undefined): string {
  return ms == null ? "No data" : `${(ms / 1000).toFixed(2)} s`;
}

export function daysUntil(date: Date | null): number | null {
  return date ? Math.floor((date.getTime() - Date.now()) / 86_400_000) : null;
}

export const displayUrl = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
