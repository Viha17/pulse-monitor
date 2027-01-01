import { alertChannels, asc, checks, count, db, desc, eq, incidents, inArray, monitors, sql } from "@pulse/core";

/** One block in a history strip: how many checks ran in that period and how many failed. */
export interface Slot {
  total: number;
  failed: number;
}

export const DAY_SLOTS = 48; // half hours
const CHART_SLOTS = 288; // five minutes

const uptimeExpr = sql<number | null>`(count(*) filter (where ${checks.ok}))::float8 / nullif(count(*), 0)`;
const avgMsExpr = sql<number | null>`(avg(${checks.responseMs}) filter (where ${checks.ok}))::float8`;
const lastDay = sql`${checks.checkedAt} > now() - interval '24 hours'`;

/** Index of a check within the last 24 hours, cut into n equal slots, oldest first. */
const slotOfDay = (n: number) =>
  sql<number>`least(${sql.raw(String(n - 1))}, greatest(0, floor(extract(epoch from (${checks.checkedAt} - (now() - interval '24 hours'))) / ${sql.raw(String(86_400 / n))})))::int`;

export async function getDashboard() {
  const list = await db.select().from(monitors).orderBy(asc(monitors.id));
  const ids = list.map((m) => m.id);
  if (ids.length === 0) return [];

  const mine = inArray(checks.monitorId, ids);
  const [stats, slots, open] = await Promise.all([
    db
      .select({ monitorId: checks.monitorId, uptime: uptimeExpr, avgMs: avgMsExpr })
      .from(checks)
      .where(sql`${mine} and ${lastDay}`)
      .groupBy(checks.monitorId),
    db
      .select({
        monitorId: checks.monitorId,
        slot: slotOfDay(DAY_SLOTS),
        total: count(),
        failed: sql<number>`(count(*) filter (where not ${checks.ok}))::int`,
      })
      .from(checks)
      .where(sql`${mine} and ${lastDay}`)
      .groupBy(checks.monitorId, sql`2`),
    db
      .select({ monitorId: incidents.monitorId, startedAt: incidents.startedAt })
      .from(incidents)
      .where(sql`${incidents.resolvedAt} is null and ${inArray(incidents.monitorId, ids)}`),
  ]);

  const statsById = new Map(stats.map((s) => [s.monitorId, s]));
  const openById = new Map(open.map((o) => [o.monitorId, o.startedAt]));
  const dayById = new Map(ids.map((id) => [id, Array.from({ length: DAY_SLOTS }, (): Slot => ({ total: 0, failed: 0 }))]));
  for (const s of slots) dayById.get(s.monitorId)![s.slot] = { total: s.total, failed: s.failed };

  return list.map((m) => ({
    ...m,
    uptime24h: statsById.get(m.id)?.uptime ?? null,
    avgMs24h: statsById.get(m.id)?.avgMs ?? null,
    downSince: openById.get(m.id) ?? null,
    day: dayById.get(m.id)!,
  }));
}

export type DashboardMonitor = Awaited<ReturnType<typeof getDashboard>>[number];

export async function getRecentOutages(limit: number) {
  return db
    .select({
      id: incidents.id,
      monitorId: monitors.id,
      monitorName: monitors.name,
      startedAt: incidents.startedAt,
      resolvedAt: incidents.resolvedAt,
      cause: incidents.cause,
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .orderBy(desc(incidents.startedAt))
    .limit(limit);
}

export async function hasAlertChannel(): Promise<boolean> {
  const rows = await db.select({ id: alertChannels.id }).from(alertChannels).where(eq(alertChannels.enabled, true)).limit(1);
  return rows.length > 0;
}

export async function getMonitorDetail(id: number) {
  const [monitor] = await db.select().from(monitors).where(eq(monitors.id, id));
  if (!monitor) return null;

  const [windows] = await db
    .select({
      day: sql<number | null>`(count(*) filter (where ${checks.ok} and ${checks.checkedAt} > now() - interval '24 hours'))::float8 / nullif(count(*) filter (where ${checks.checkedAt} > now() - interval '24 hours'), 0)`,
      week: sql<number | null>`(count(*) filter (where ${checks.ok} and ${checks.checkedAt} > now() - interval '7 days'))::float8 / nullif(count(*) filter (where ${checks.checkedAt} > now() - interval '7 days'), 0)`,
      month: uptimeExpr,
      avgMs: sql<number | null>`(avg(${checks.responseMs}) filter (where ${checks.ok} and ${checks.checkedAt} > now() - interval '24 hours'))::float8`,
      p95Ms: sql<number | null>`(percentile_cont(0.95) within group (order by ${checks.responseMs}) filter (where ${checks.ok} and ${checks.checkedAt} > now() - interval '24 hours'))::float8`,
    })
    .from(checks)
    .where(sql`${checks.monitorId} = ${id} and ${checks.checkedAt} > now() - interval '30 days'`);

  const series = await db
    .select({
      slot: slotOfDay(CHART_SLOTS),
      avgMs: avgMsExpr,
      total: count(),
      failed: sql<number>`(count(*) filter (where not ${checks.ok}))::int`,
    })
    .from(checks)
    .where(sql`${checks.monitorId} = ${id} and ${lastDay}`)
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const latest = await db
    .select()
    .from(checks)
    .where(eq(checks.monitorId, id))
    .orderBy(desc(checks.checkedAt))
    .limit(10);

  const history = await db
    .select()
    .from(incidents)
    .where(eq(incidents.monitorId, id))
    .orderBy(desc(incidents.startedAt))
    .limit(10);

  return { monitor, windows, series, latest, incidents: history };
}

export async function getStatusPage() {
  const list = await db
    .select()
    .from(monitors)
    .where(eq(monitors.isPublic, true))
    .orderBy(asc(monitors.name));
  if (list.length === 0) return { monitors: [], incidents: [] };

  const ids = list.map((m) => m.id);

  const daily = await db
    .select({
      monitorId: checks.monitorId,
      day: sql<string>`to_char(date_trunc('day', ${checks.checkedAt} at time zone 'UTC'), 'YYYY-MM-DD')`,
      total: count(),
      failed: sql<number>`(count(*) filter (where not ${checks.ok}))::int`,
    })
    .from(checks)
    .where(sql`${inArray(checks.monitorId, ids)} and ${checks.checkedAt} > now() - interval '90 days'`)
    .groupBy(checks.monitorId, sql`2`);

  const recentIncidents = await db
    .select({
      id: incidents.id,
      monitorName: monitors.name,
      startedAt: incidents.startedAt,
      resolvedAt: incidents.resolvedAt,
      cause: incidents.cause,
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.monitorId))
    .where(sql`${monitors.isPublic} and ${incidents.startedAt} > now() - interval '14 days'`)
    .orderBy(desc(incidents.startedAt))
    .limit(20);

  const byMonitor = new Map<number, Map<string, Slot>>(ids.map((id) => [id, new Map()]));
  for (const d of daily) byMonitor.get(d.monitorId)!.set(d.day, { total: d.total, failed: d.failed });

  return {
    monitors: list.map((m) => {
      const days = byMonitor.get(m.id)!;
      const total = [...days.values()].reduce((n, d) => n + d.total, 0);
      const failed = [...days.values()].reduce((n, d) => n + d.failed, 0);
      return { ...m, days, uptime90d: total ? 1 - failed / total : null };
    }),
    incidents: recentIncidents,
  };
}

export async function getChannels() {
  return db.select().from(alertChannels).orderBy(asc(alertChannels.createdAt));
}
