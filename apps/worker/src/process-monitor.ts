import { and, checks, db, eq, incidents, isNull, monitors, type Monitor } from "@pulse/core";
import { isLocalUrl, isOffline } from "./connectivity";
import { nextState, shouldWarnSsl } from "./evaluate";
import { runHttpCheck } from "./http-check";
import { log } from "./log";
import { notifyAll } from "./notify";
import { getCertificateExpiry } from "./ssl";

const SSL_CHECK_EVERY_MS = 12 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Runs one check for a monitor and records the result, incidents and alerts. */
export async function processMonitor(monitorId: number): Promise<void> {
  const [monitor] = await db.select().from(monitors).where(eq(monitors.id, monitorId));
  if (!monitor || !monitor.isActive) return;

  const result = await runHttpCheck(monitor);

  // No answer at all: make sure the problem isn't our own connection. If it is, this check
  // says nothing about the site, so record nothing. The pages then show "Checks have stopped".
  if (!result.ok && result.statusCode === null && !isLocalUrl(monitor.url) && (await isOffline())) {
    log.warn(`Pulse itself is offline, skipped the check of ${monitor.name}`);
    return;
  }

  const now = new Date();
  const sslExpiresAt = await maybeCheckSsl(monitor, now);

  const outcome = await db.transaction(async (tx) => {
    // The check itself can take seconds. Lock and re-read the row, so a monitor that was
    // paused, edited or deleted in the meantime isn't overwritten with a stale state.
    const [current] = await tx.select().from(monitors).where(eq(monitors.id, monitorId)).for("update");
    if (!current || !current.isActive) return null;

    const state = nextState(current, result.ok, current.failureThreshold);

    await tx.insert(checks).values({
      monitorId,
      checkedAt: now,
      ok: result.ok,
      statusCode: result.statusCode,
      responseMs: result.responseMs,
      error: result.error,
    });

    await tx
      .update(monitors)
      .set({
        status: state.status,
        consecutiveFailures: state.consecutiveFailures,
        lastCheckedAt: now,
        lastResponseMs: result.responseMs,
        lastError: result.error,
        ...(sslExpiresAt !== undefined && { sslCheckedAt: now }),
        ...(sslExpiresAt && { sslExpiresAt }),
      })
      .where(eq(monitors.id, monitorId));

    const open = and(eq(incidents.monitorId, monitorId), isNull(incidents.resolvedAt));

    if (state.event === "down") {
      // A monitor resumed while still failing already has an open incident: keep that one.
      const [existing] = await tx.select({ id: incidents.id }).from(incidents).where(open);
      if (existing) return { event: null, downtimeMs: null };
      await tx.insert(incidents).values({ monitorId, startedAt: now, cause: result.error });
      return { event: "down" as const, downtimeMs: null };
    }

    if (state.status === "up") {
      // Close by state, not by transition: after pause and resume there is no down-to-up step.
      const [closed] = await tx
        .update(incidents)
        .set({ resolvedAt: now })
        .where(open)
        .returning({ startedAt: incidents.startedAt });
      if (closed || state.event === "up") {
        return { event: "up" as const, downtimeMs: closed ? now.getTime() - closed.startedAt.getTime() : null };
      }
    }
    return { event: null, downtimeMs: null };
  });

  if (!outcome) return;
  const alertMonitor = { id: monitor.id, name: monitor.name, url: monitor.url };

  if (outcome.event === "down") {
    log.warn(`${monitor.name} is DOWN (${result.error})`);
    await notifyAll({ kind: "down", monitor: alertMonitor, reason: result.error ?? "Unknown error" });
  } else if (outcome.event === "up") {
    log.info(`${monitor.name} is back UP`);
    await notifyAll({ kind: "up", monitor: alertMonitor, downtimeMs: outcome.downtimeMs });
  }

  if (sslExpiresAt) {
    const daysLeft = daysBetween(now, sslExpiresAt);
    const previous =
      monitor.sslExpiresAt && monitor.sslCheckedAt ? daysBetween(monitor.sslCheckedAt, monitor.sslExpiresAt) : null;
    if (shouldWarnSsl(previous, daysLeft)) {
      await notifyAll({ kind: "ssl", monitor: alertMonitor, daysLeft: Math.max(0, daysLeft) });
    }
  }
}

const daysBetween = (from: Date, to: Date) => Math.floor((to.getTime() - from.getTime()) / DAY_MS);

/**
 * Reads the certificate at most every 12 hours per monitor.
 * undefined = not due, null = couldn't be read.
 */
async function maybeCheckSsl(monitor: Monitor, now: Date): Promise<Date | null | undefined> {
  if (!monitor.url.startsWith("https://")) return undefined;
  if (monitor.sslCheckedAt && now.getTime() - monitor.sslCheckedAt.getTime() < SSL_CHECK_EVERY_MS) return undefined;
  return getCertificateExpiry(monitor.url);
}
