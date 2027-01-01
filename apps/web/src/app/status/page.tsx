import { AutoRefresh } from "@/components/auto-refresh";
import { HistoryStrip, StripLegend } from "@/components/history-strip";
import { OutageList } from "@/components/outage-list";
import { PageHeader } from "@/components/page-header";
import { StatusMark } from "@/components/status-mark";
import { Ago } from "@/components/time";
import { formatPercent } from "@/lib/format";
import { isStale, type Tone } from "@/lib/health";
import { getCachedStatusPage } from "@/lib/status-cache";

export const dynamic = "force-dynamic";
export const metadata = { title: "Service status" };

const DAYS = 90;

function lastDays(): string[] {
  const now = Date.now();
  return Array.from({ length: DAYS }, (_, i) => new Date(now - (DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

export default async function StatusPage() {
  const { monitors, incidents } = await getCachedStatusPage();
  const active = monitors.filter((m) => m.isActive);
  const down = active.filter((m) => m.status === "down");
  const checked = active.map((m) => m.lastCheckedAt?.getTime() ?? 0);
  const days = lastDays();

  let tone: Tone = "up";
  let title = "Everything is working";
  if (active.length === 0) [tone, title] = ["idle", "There is nothing to show yet"];
  else if (active.every((m) => isStale(m))) [tone, title] = ["warn", "The current status is unknown"];
  else if (down.length === 1) [tone, title] = ["down", `${down[0].name} is down`];
  else if (down.length > 1) [tone, title] = ["down", `${down.length} services are down`];
  else if (active.every((m) => m.status === "pending")) [tone, title] = ["idle", "Running the first check"];

  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader
        publicPage
        tone={tone}
        title={title}
        detail={
          Math.max(0, ...checked) > 0 ? (
            <p>Last checked <Ago date={new Date(Math.max(...checked))} />. This page updates by itself.</p>
          ) : undefined
        }
      />
      <main className="wrap pb-16">
        {monitors.length > 0 && (
          <section aria-labelledby="services" className="pt-10">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 pb-3">
              <h2 id="services" className="text-2xl font-bold">Services</h2>
              <StripLegend />
            </div>
            <ul className="border-t border-line">
              {monitors.map((m) => (
                <li key={m.id} className="border-b border-line py-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                    <h3 className="text-xl font-bold break-words">{m.name}</h3>
                    <StatusMark status={m.status} stale={isStale(m)} />
                  </div>
                  <HistoryStrip
                    tall
                    hideOnPhone={45}
                    from={<><span className="sm:hidden">45</span><span className="hidden sm:inline">90</span> days ago</>}
                    to={m.uptime90d == null ? "Today" : `${formatPercent(m.uptime90d)} of checks passed`}
                    slots={days.map((d) => ({ total: 0, failed: 0, ...m.days.get(d), label: d }))}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-labelledby="outages" className="pt-14">
          <h2 id="outages" className="pb-3 text-2xl font-bold">Outages in the last 14 days</h2>
          <OutageList outages={incidents} showCause={false} empty="None. Everything has been running without interruption." />
        </section>
        <p className="pt-14 text-ink-soft">Checked by Pulse</p>
      </main>
    </>
  );
}
