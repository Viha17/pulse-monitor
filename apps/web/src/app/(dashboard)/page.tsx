import { explainError } from "@pulse/core/explain";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { HistoryStrip, StripLegend } from "@/components/history-strip";
import { OutageList } from "@/components/outage-list";
import { PageHeader } from "@/components/page-header";
import { StatusMark } from "@/components/status-mark";
import { Ago } from "@/components/time";
import { authEnabled, requireAdmin } from "@/lib/auth";
import { displayUrl, formatPercent, formatSeconds } from "@/lib/format";
import { isStale, summarize } from "@/lib/health";
import { DAY_SLOTS, getDashboard, getRecentOutages, hasAlertChannel } from "@/lib/queries";

export async function generateMetadata() {
  await requireAdmin();
  const sites = await getDashboard();
  const tone = sites.length ? summarize(sites).tone : "up";
  const down = sites.filter((m) => m.status === "down").length;
  return { title: tone === "down" ? `(${down} down) Sites` : tone === "warn" ? "(Stopped) Sites" : "Sites" };
}

function slotLabel(i: number): string {
  const hours = (DAY_SLOTS - i) / 2;
  return hours <= 0.5 ? "Last half hour" : `${hours} hours ago`;
}

function Welcome() {
  const steps = [
    ["Add a website", "Type its address, for example your portfolio or a shop."],
    ["Pulse visits it for you", "Every minute, day and night, for as long as Pulse is running."],
    ["Get a message when it breaks", "On Discord or Slack, and again when it works."],
  ];
  return (
    <>
      <PageHeader
        tone="up"
        active="sites"
        title="Know when your website stops working"
        detail="Pulse keeps an eye on your sites and tells you the moment one goes down."
        actions={<Link href="/monitors/new" className="btn-band-main">Add your first site</Link>}
      />
      <main className="wrap py-10">
        <h2 className="text-2xl font-bold">How it works</h2>
        <ol className="mt-4 border-t border-line">
          {steps.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[2.5rem_1fr] border-b border-line py-5">
              <span className="text-2xl font-bold text-up">{i + 1}</span>
              <span>
                <strong className="block">{title}</strong>
                <span className="text-ink-soft">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}

export default async function SitesPage() {
  await requireAdmin();
  const sites = await getDashboard();
  if (sites.length === 0) return <Welcome />;

  const [outages, alertsOn] = await Promise.all([getRecentOutages(5), hasAlertChannel()]);
  const summary = summarize(sites);
  // Problems first, paused last, otherwise in the order they were added.
  const rank = { down: 0, pending: 1, up: 2, paused: 3 };
  const sorted = [...sites].sort((a, b) => rank[a.status] - rank[b.status]);
  const down = sites.filter((m) => m.status === "down");

  return (
    <>
      <AutoRefresh seconds={10} />
      <PageHeader
        tone={summary.tone}
        active="sites"
        title={summary.title}
        detail={summary.detail}
        actions={
          <>
            {summary.tone === "down" && down.length === 1 && (
              <Link href={`/monitors/${down[0].id}`} prefetch={false} className="btn-band">See what happened</Link>
            )}
            <Link href="/monitors/new" prefetch={false} className="btn-band-main">Add a site</Link>
          </>
        }
      />
      <main className="wrap pb-20">
        {(!alertsOn || !authEnabled()) && (
          <div className="space-y-1 border-b border-line py-4">
            {!alertsOn && (
              <p>
                You won&apos;t get a message when a site goes down yet. <Link href="/settings" className="link font-semibold">Set up alerts</Link>
              </p>
            )}
            {!authEnabled() && (
              <p className="text-ink-soft">Anyone who can open this page can change it. Set PULSE_ADMIN_PASSWORD before putting Pulse online.</p>
            )}
          </div>
        )}

        <section aria-labelledby="sites" className="pt-10">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 pb-3">
            <div>
              <h2 id="sites" className="text-2xl font-bold">Your sites</h2>
              <p className="text-ink-soft">The bars show the last 24 hours, newest on the right.</p>
            </div>
            <StripLegend />
          </div>
          <ul className="border-t border-line md:-mx-4">
            {sorted.map((m) => {
              const stale = isStale(m);
              return (
                <li key={m.id} className="relative grid gap-x-8 gap-y-3 border-b border-line py-5 hover:bg-wash md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:px-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <h3 className="min-w-0 text-xl font-bold break-words">
                        {/* The link covers the whole row. */}
                        <Link href={`/monitors/${m.id}`} prefetch={false} className="after:absolute after:inset-0">{m.name}</Link>
                      </h3>
                      <StatusMark status={m.status} stale={stale} />
                    </div>
                    <p className="truncate text-ink-soft">{displayUrl(m.url)}</p>
                    {m.status === "down" && !stale && <p className="mt-1 font-semibold text-down">{explainError(m.lastError)}</p>}
                  </div>
                  <div className="min-w-0">
                    <HistoryStrip slots={m.day.map((s, i) => ({ ...s, label: slotLabel(i) }))} />
                    <p className="mt-2 flex flex-wrap justify-between gap-x-6 text-sm text-ink-soft">
                      <span>{m.uptime24h == null ? "Not checked in the last 24 hours" : <><strong className="text-ink">{formatPercent(m.uptime24h)}</strong> of checks passed</>}</span>
                      {m.avgMs24h != null && <span>answers in <strong className="text-ink">{formatSeconds(m.avgMs24h)}</strong></span>}
                      {m.lastCheckedAt && <span>checked <Ago date={m.lastCheckedAt} /></span>}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="outages" className="pt-14">
          <h2 id="outages" className="pb-3 text-2xl font-bold">Latest outages</h2>
          <OutageList outages={outages} empty="Nothing has gone down so far." />
        </section>
      </main>
    </>
  );
}
