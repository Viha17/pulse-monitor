import { explainError } from "@pulse/core/explain";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteMonitor, togglePause } from "@/app/actions";
import { AutoRefresh } from "@/components/auto-refresh";
import { DeleteButton } from "@/components/delete-button";
import { OutageList } from "@/components/outage-list";
import { PageHeader } from "@/components/page-header";
import { ResponseChart } from "@/components/response-chart";
import { SubmitButton } from "@/components/submit-button";
import { Ago, Time } from "@/components/time";
import { requireAdmin } from "@/lib/auth";
import { daysUntil, displayUrl, formatDuration, formatInterval, formatPercent, formatSeconds } from "@/lib/format";
import { isStale, type Tone } from "@/lib/health";
import { getMonitorDetail } from "@/lib/queries";

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  await requireAdmin();
  const id = Number((await params).id);
  const data = Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? await getMonitorDetail(id) : null;
  if (!data) notFound();
  return data;
}

export async function generateMetadata({ params }: Props) {
  const { monitor } = await load(params);
  return { title: monitor.status === "down" ? `(Down) ${monitor.name}` : monitor.name };
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line py-3">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}

export default async function SitePage({ params }: Props) {
  const { monitor: m, windows, series, latest, incidents } = await load(params);
  const stale = isStale(m);
  const open = incidents.find((i) => !i.resolvedAt);
  const ssl = daysUntil(m.sslExpiresAt);

  const tone: Tone = stale ? "warn" : m.status === "up" || m.status === "down" ? m.status : "idle";
  const title = stale
    ? `${m.name} is not being checked`
    : { up: `${m.name} is working`, down: `${m.name} is down`, pending: `Checking ${m.name}`, paused: `${m.name} is paused` }[m.status];

  const rules = [
    m.expectedStatus ? `it answers with anything other than HTTP ${m.expectedStatus}` : "it answers with an error",
    `it takes longer than ${m.timeoutMs / 1000} seconds`,
    ...(m.keyword ? [`the page doesn't contain "${m.keyword}"`] : []),
  ];

  return (
    <>
      <AutoRefresh seconds={10} />
      <PageHeader
        tone={tone}
        active="sites"
        title={title}
        detail={
          <>
            <a href={m.url} target="_blank" rel="noreferrer" className="link break-all">{displayUrl(m.url)}</a>
            <p className="mt-1">
              {stale
                ? "Either the Pulse worker is not running or it has no internet connection, so the results below are old. "
                : m.status === "down"
                  ? `${explainError(m.lastError)}. ${open ? `Down for ${formatDuration(Date.now() - open.startedAt.getTime())}. ` : ""}`
                  : m.status === "paused"
                    ? "Press Resume to start checking it again. "
                    : ""}
              {m.lastCheckedAt ? <>Last checked <Ago date={m.lastCheckedAt} />.</> : "The first check runs within a few seconds."}
            </p>
          </>
        }
        actions={
          <>
            <Link href={`/monitors/${m.id}/edit`} className="btn-band">Edit</Link>
            <form action={togglePause.bind(null, m.id)}>
              <SubmitButton className={m.isActive ? "btn-band" : "btn-band-main"} pendingText={m.isActive ? "Pausing" : "Resuming"}>
                {m.isActive ? "Pause" : "Resume"}
              </SubmitButton>
            </form>
          </>
        }
      />

      <main className="wrap space-y-14 pt-10 pb-20">
        <section aria-labelledby="speed">
          <h2 id="speed" className="pb-1 text-2xl font-bold">How fast it answers</h2>
          <ResponseChart points={series} now={Date.now()} intervalSeconds={m.intervalSeconds} />
        </section>

        <div className="grid gap-x-14 gap-y-14 md:grid-cols-2">
          <section aria-labelledby="numbers">
            <h2 id="numbers" className="border-b border-line pb-3 text-2xl font-bold">In numbers</h2>
            <dl>
              <Fact label="Checks passed, last 24 hours">{formatPercent(windows?.day)}</Fact>
              <Fact label="Last 7 days">{formatPercent(windows?.week)}</Fact>
              <Fact label="Last 30 days">{formatPercent(windows?.month)}</Fact>
              <Fact label="Average answer time">{formatSeconds(windows?.avgMs)}</Fact>
              <Fact label="95% of answers are faster than">{formatSeconds(windows?.p95Ms)}</Fact>
              {ssl != null && (
                <Fact label="Security certificate (SSL)">
                  {ssl < 0 ? <span className="text-down">Expired</span> : ssl <= 14 ? <span className="text-warn">Renew soon, {ssl} days left</span> : `Valid for ${ssl} more days`}
                </Fact>
              )}
            </dl>
          </section>

          <section aria-labelledby="checks">
            <h2 id="checks" className="border-b border-line pb-3 text-2xl font-bold">Latest checks</h2>
            {latest.length === 0 ? (
              <p className="py-5 text-ink-soft">Nothing yet. The first result appears here in a few seconds.</p>
            ) : (
              <ul>
                {latest.slice(0, 6).map((c) => (
                  <li key={c.id} className="flex items-baseline justify-between gap-6 border-b border-line py-3">
                    <span className="text-ink-soft"><Time date={c.checkedAt} as="clock" /></span>
                    <span className={`text-right font-semibold ${c.ok ? "" : "text-down"}`} title={c.error ?? undefined}>
                      {c.ok ? `Answered in ${formatSeconds(c.responseMs)}` : explainError(c.error)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="outages">
          <h2 id="outages" className="pb-3 text-2xl font-bold">Outages</h2>
          <OutageList outages={incidents} empty="This site has not gone down since you added it." />
        </section>

        <section aria-labelledby="setup" className="max-w-[42rem]">
          <h2 id="setup" className="pb-3 text-2xl font-bold">How it is checked</h2>
          <p>
            Pulse visits this address {formatInterval(m.intervalSeconds)}. A check fails if {rules.slice(0, -1).join(", ")} or {rules.at(-1)}. After{" "}
            {m.failureThreshold === 1 ? "one failed check" : `${m.failureThreshold} failed checks in a row`} the site counts as down and you get a message. It is{" "}
            {m.isPublic ? "shown on" : "hidden from"} the public page. <Link href={`/monitors/${m.id}/edit`} className="link">Change this</Link>
          </p>
          <div className="mt-8">
            <DeleteButton action={deleteMonitor.bind(null, m.id)} label="Delete this site" question={`Delete ${m.name} and its whole history?`} />
          </div>
        </section>
      </main>
    </>
  );
}
