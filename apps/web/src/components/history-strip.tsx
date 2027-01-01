import type { Slot } from "@/lib/queries";
import { formatPercent } from "@/lib/format";

/**
 * A row of blocks, oldest on the left. Green = all checks passed, grey = nothing was checked.
 * Failed checks fill the block with red from the bottom, by their share.
 */
export function HistoryStrip({
  slots,
  from,
  to,
  hideOnPhone = 0,
  tall = false,
}: {
  slots: (Slot & { label: string })[];
  from?: React.ReactNode;
  to?: string;
  /** How many of the oldest blocks to drop on narrow screens. */
  hideOnPhone?: number;
  tall?: boolean;
}) {
  const total = slots.reduce((n, s) => n + s.total, 0);
  const failed = slots.reduce((n, s) => n + s.failed, 0);
  return (
    <div>
      <div
        role="img"
        aria-label={total ? `${formatPercent(1 - failed / total)} of ${total} checks passed` : "Nothing checked in this period"}
        className={`flex gap-px sm:gap-[2px] ${tall ? "h-9" : "h-7"}`}
      >
        {slots.map((s, i) => (
          <span
            key={s.label}
            title={`${s.label}: ${s.total === 0 ? "nothing checked" : s.failed === 0 ? "all checks passed" : `${s.failed} of ${s.total} checks failed`}`}
            className={`relative flex-1 overflow-hidden rounded-[2px] ${s.total ? "bg-up-fill" : "bg-none-fill"} ${i < hideOnPhone ? "hidden sm:block" : ""}`}
          >
            {s.failed > 0 && (
              <span className="absolute inset-x-0 bottom-0 bg-down-fill" style={{ height: `${Math.max(30, (s.failed / s.total) * 100)}%` }} />
            )}
          </span>
        ))}
      </div>
      {from && (
        <div className="mt-1 flex justify-between text-sm text-ink-soft">
          <span>{from}</span>
          <span>{to}</span>
        </div>
      )}
    </div>
  );
}

export function StripLegend() {
  const items = [
    ["bg-up-fill", "Working"],
    ["bg-down-fill", "Checks failed"],
    ["bg-none-fill", "Not checked"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
      {items.map(([color, label]) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden className={`size-3 rounded-[2px] ${color}`} />
          {label}
        </li>
      ))}
    </ul>
  );
}
