"use client";

import { useEffect, useState } from "react";
import { formatSeconds } from "@/lib/format";

export interface ChartPoint {
  slot: number;
  avgMs: number | null;
  total: number;
  failed: number;
}

const SLOTS = 288;
const SLOT_MS = 300_000;
const W = 1000;
const H = 200;

function niceMax(v: number): number {
  const mag = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return ([1, 2, 4, 5, 10].find((n) => v <= n * mag) ?? 10) * mag;
}

/** How long the site took to answer over the last 24 hours. Lower is better. */
export function ResponseChart({ points, now, intervalSeconds }: { points: ChartPoint[]; now: number; intervalSeconds: number }) {
  const [picked, setPicked] = useState<ChartPoint | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const clock = (slot: number) =>
    mounted ? new Date(now - (SLOTS - slot) * SLOT_MS).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "\u00a0";

  const answered = points.filter((p): p is ChartPoint & { avgMs: number } => p.avgMs != null);
  const max = niceMax(Math.max(0, ...answered.map((p) => p.avgMs)));
  const x = (slot: number) => ((slot + 0.5) / SLOTS) * W;
  const y = (ms: number) => H - (ms / max) * H;

  // Break the line where checks are missing instead of drawing over the gap.
  const gap = Math.max(2, Math.ceil((intervalSeconds * 1000 * 2.5) / SLOT_MS));
  let line = "";
  answered.forEach((p, i) => {
    const joined = i > 0 && p.slot - answered[i - 1].slot <= gap;
    const at = `${x(p.slot).toFixed(1)},${y(p.avgMs).toFixed(1)}`;
    line += joined ? `L${at}` : `M${at}h0.1`;
  });

  function pick(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const slot = ((e.clientX - box.left) / box.width) * SLOTS;
    setPicked(points.reduce((a, b) => (Math.abs(b.slot - slot) < Math.abs(a.slot - slot) ? b : a)));
  }

  if (points.length === 0) {
    return <p className="border-y border-line py-10 text-ink-soft">No checks in the last 24 hours, so there is nothing to draw yet.</p>;
  }

  return (
    <figure>
      <p className="mb-3 min-h-6 text-ink-soft" aria-hidden>
        {picked ? (
          <>
            Around {clock(picked.slot + 0.5)}:{" "}
            <strong className="text-ink">
              {picked.avgMs != null ? `answered in ${formatSeconds(picked.avgMs)}` : "no answer"}
              {picked.failed > 0 && `, ${picked.failed} of ${picked.total} checks failed`}
            </strong>
          </>
        ) : (
          "Touch or point at the chart to see exact times."
        )}
      </p>
      <div className="grid grid-cols-[3.25rem_1fr]">
        <div className="relative h-52 text-sm text-ink-soft" aria-hidden>
          {[1, 0.5, 0].map((f) => (
            <span key={f} className="absolute left-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
              {+((max * f) / 1000).toFixed(2)} s
            </span>
          ))}
        </div>
        <div className="relative h-52 touch-pan-y" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            role="img"
            aria-label={`Response time over the last 24 hours, up to ${formatSeconds(Math.max(0, ...answered.map((p) => p.avgMs)))}`}
          >
            {[0, 0.5, 1].map((f) => (
              <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="var(--color-line)" vectorEffect="non-scaling-stroke" />
            ))}
            {points.map((p) =>
              p.failed > 0 ? (
                <rect key={p.slot} x={(p.slot / SLOTS) * W} width={W / SLOTS + 0.5} y={0} height={H} fill="var(--color-down-fill)" opacity={0.15 + 0.35 * (p.failed / p.total)} />
              ) : null,
            )}
            <path d={line} fill="none" stroke="var(--color-up)" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {picked && <line x1={x(picked.slot)} x2={x(picked.slot)} y1={0} y2={H} stroke="var(--color-ink)" vectorEffect="non-scaling-stroke" />}
          </svg>
        </div>
        <div className="col-start-2 mt-2 flex justify-between text-sm text-ink-soft">
          {[0, 72, 144, 216, 288].map((s, i) => (
            <span key={s} className={i % 2 ? "hidden sm:inline" : ""}>
              {s === 288 ? "Now" : clock(s)}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-ink-soft">Lower is faster. Red areas are moments when checks failed. Gaps are times when Pulse was not running or had no internet.</figcaption>
    </figure>
  );
}
