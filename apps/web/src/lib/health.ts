import type { Monitor } from "@pulse/core";
import { explainError } from "@pulse/core/explain";
import { formatDuration } from "./format";

export type Tone = "up" | "down" | "warn" | "idle";

type Site = Pick<
  Monitor,
  "name" | "status" | "isActive" | "intervalSeconds" | "timeoutMs" | "lastCheckedAt" | "createdAt" | "lastError"
>;

/** True when a site should have been checked by now but wasn't, so its status can't be trusted. */
export function isStale(m: Site, now = Date.now()): boolean {
  if (!m.isActive) return false;
  if (m.status === "pending" && m.lastCheckedAt) return false; // just resumed
  const last = (m.lastCheckedAt ?? m.createdAt).getTime();
  return now - last > Math.max(120_000, m.intervalSeconds * 3000) + m.timeoutMs;
}

/** The one sentence at the top of the page: is everything OK? */
export function summarize(sites: (Site & { downSince?: Date | null })[]): { tone: Tone; title: string; detail: string } {
  const active = sites.filter((m) => m.isActive);
  if (active.length === 0) {
    return { tone: "idle", title: "All checks are paused", detail: "Open a site and press Resume to start checking it again." };
  }

  if (active.every((m) => isStale(m))) {
    const last = Math.max(...active.map((m) => (m.lastCheckedAt ?? m.createdAt).getTime()));
    return {
      tone: "warn",
      title: "Checks have stopped",
      detail: `Nothing has been checked for ${formatDuration(Date.now() - last)}. Either the Pulse worker is not running or it has no internet connection, so the results below are old.`,
    };
  }

  const down = active.filter((m) => m.status === "down");
  if (down.length === 1) {
    const [m] = down;
    const since = m.downSince ? ` Down for ${formatDuration(Date.now() - m.downSince.getTime())}.` : "";
    return { tone: "down", title: `${m.name} is down`, detail: `${explainError(m.lastError)}.${since}` };
  }
  if (down.length > 1) {
    return {
      tone: "down",
      title: down.length === active.length ? `All ${down.length} sites are down` : `${down.length} sites are down`,
      detail:
        down.length === active.length
          ? "When everything fails at once, the cause is often this computer's own internet connection."
          : `${down.map((m) => m.name).join(", ")}.`,
    };
  }

  const waiting = active.filter((m) => m.status === "pending").length;
  if (waiting === active.length) {
    return { tone: "idle", title: "Running the first check", detail: "This takes a few seconds. The page updates by itself." };
  }
  return {
    tone: "up",
    title: "Everything is working",
    detail: active.length === 1 ? "The site you are watching is up." : `All ${active.length - waiting} sites you are watching are up.`,
  };
}
