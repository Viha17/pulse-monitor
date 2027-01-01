import type { MonitorStatus } from "@pulse/core";

const marks = {
  up: { label: "Working", color: "text-up", path: "M7 12.5l3.5 3.5L17 9" },
  down: { label: "Down", color: "text-down", path: "M8.5 8.5l7 7M15.5 8.5l-7 7" },
  pending: { label: "Checking", color: "text-idle", path: "M7.5 12h.01M12 12h.01M16.5 12h.01" },
  paused: { label: "Paused", color: "text-idle", path: "M9.5 8.5v7M14.5 8.5v7" },
  stale: { label: "Not checked", color: "text-warn", path: "M12 7.5v5.5M12 16.5h.01" },
} as const;

/** State is always a shape, a colour and a word, never colour alone. */
export function StatusMark({ status, stale = false }: { status: MonitorStatus; stale?: boolean }) {
  const m = marks[stale ? "stale" : status];
  return (
    <span className={`inline-flex items-center gap-2 font-semibold whitespace-nowrap ${m.color}`}>
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
        <circle cx="12" cy="12" r="11" fill="currentColor" />
        <path d={m.path} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {m.label}
    </span>
  );
}
