import net from "node:net";

/** Addresses on this machine or its own network don't need the internet to be reachable. */
export function isLocalUrl(url: string): boolean {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (net.isIPv4(host)) return /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  if (net.isIPv6(host)) return host === "::1" || /^(f[cd]|fe[89ab])/.test(host);
  return !host.includes(".") || /\.(localhost|local|lan|internal|home\.arpa)$/.test(host);
}

/** True when a TCP connection to "host:port" can be opened. */
function canConnect(target: string, timeoutMs = 3000): Promise<boolean> {
  const split = target.lastIndexOf(":");
  return new Promise((resolve) => {
    const socket = net.connect({ host: target.slice(0, split), port: Number(target.slice(split + 1)), timeout: timeoutMs });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
  });
}

/**
 * Answers "is Pulse itself offline?". Used when a site can't be reached at all, so that
 * losing our own connection doesn't make every site look down.
 *
 * It only ever says yes after a probe has worked at least once. On a network that blocks
 * the probe addresses it therefore stays silent, and real outages are still reported.
 */
export function createOfflineDetector(targets: string[], connect = canConnect, now = Date.now, cacheMs = 5000) {
  let seenOnline = false;
  let last: { at: number; online: Promise<boolean> } | null = null;

  async function probe(): Promise<boolean> {
    const results = await Promise.all(targets.map((t) => connect(t)));
    const online = results.some(Boolean);
    if (online) seenOnline = true;
    return online;
  }

  return async function isOffline(): Promise<boolean> {
    if (targets.length === 0) return false;
    // Many sites fail at the same moment: let them share one probe.
    if (!last || now() - last.at > cacheMs) last = { at: now(), online: probe() };
    return !(await last.online) && seenOnline;
  };
}

const targets = (process.env.INTERNET_CHECK_HOSTS ?? "1.1.1.1:443,8.8.8.8:443").split(",").map((t) => t.trim()).filter(Boolean);

export const isOffline = createOfflineDetector(targets);
