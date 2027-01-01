import { explainError } from "@pulse/core/explain";
import Link from "next/link";
import { formatDuration } from "@/lib/format";
import { Time } from "./time";

interface Outage {
  id: number;
  startedAt: Date;
  resolvedAt: Date | null;
  cause: string | null;
  monitorId?: number;
  monitorName?: string;
}

export function OutageList({ outages, empty, showCause = true }: { outages: Outage[]; empty: string; showCause?: boolean }) {
  if (outages.length === 0) return <p className="border-t border-line py-5 text-ink-soft">{empty}</p>;
  return (
    <ul className="border-t border-line">
      {outages.map((o) => {
        const length = formatDuration((o.resolvedAt ?? new Date()).getTime() - o.startedAt.getTime());
        return (
          <li key={o.id} className="grid gap-x-6 border-b border-line py-4 sm:grid-cols-[1fr_auto]">
            <p>
              {o.monitorName && (
                <strong>{o.monitorId ? <Link href={`/monitors/${o.monitorId}`} prefetch={false} className="hover:underline">{o.monitorName}</Link> : o.monitorName} </strong>
              )}
              {o.resolvedAt ? `${o.monitorName ? "was" : "Was"} down for ${length}` : <span className="font-semibold text-down">{o.monitorName ? "has" : "Has"} been down for {length}</span>}
            </p>
            <p className="text-ink-soft sm:text-right"><Time date={o.startedAt} as="datetime" /></p>
            {showCause && o.cause && <p className="text-ink-soft" title={o.cause}>{explainError(o.cause)}</p>}
          </li>
        );
      })}
    </ul>
  );
}
