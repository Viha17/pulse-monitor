import { getStatusPage } from "./queries";

type Result = Awaited<ReturnType<typeof getStatusPage>>;
interface Entry {
  at: number;
  data?: Result;
  loading?: Promise<Result>;
}

const FRESH_MS = 15_000;
const USABLE_MS = 60_000;

// On globalThis, because pages, actions and API routes can be separate bundles in one process.
const store = globalThis as unknown as { __pulseStatus?: Entry };

/**
 * The public page is the one page strangers can open, often all at once during an outage.
 * Counting 90 days of checks takes about a second, so everyone shares one result:
 * up to 15 s old as is, up to 60 s old while a new one is counted in the background.
 */
export async function getCachedStatusPage(): Promise<Result> {
  const entry = (store.__pulseStatus ??= { at: 0 });
  const age = Date.now() - entry.at;
  if (entry.data && age < FRESH_MS) return entry.data;

  entry.loading ??= getStatusPage()
    .then((data) => {
      entry.data = data;
      entry.at = Date.now();
      return data;
    })
    .finally(() => {
      entry.loading = undefined;
    });

  if (entry.data && age < USABLE_MS) {
    entry.loading.catch(() => {}); // the next visitor retries
    return entry.data;
  }
  return entry.loading;
}

/** Call after any change to a site, so hiding one from the public page works immediately. */
export function clearStatusCache(): void {
  store.__pulseStatus = undefined;
}
