import { createThrottle } from "@pulse/core/throttle";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "pulse_session";

// On globalThis, so every server bundle in this process counts the same failures.
const store = globalThis as unknown as { __pulseLogins?: ReturnType<typeof createThrottle> };
const logins = (store.__pulseLogins ??= createThrottle({ perKey: 5, total: 50, windowMs: 15 * 60_000 }));

const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function authEnabled(): boolean {
  return Boolean(process.env.PULSE_ADMIN_PASSWORD);
}

/** Compares strings in constant time, even when their lengths differ. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

function sessionToken(): string {
  const password = process.env.PULSE_ADMIN_PASSWORD ?? "";
  const secret = process.env.PULSE_SECRET || password;
  // Changing the password invalidates every existing session.
  return createHmac("sha256", secret).update(`pulse-admin:${password}`).digest("hex");
}

export async function isAdmin(): Promise<boolean> {
  if (!authEnabled()) return true;
  const value = (await cookies()).get(COOKIE)?.value;
  return Boolean(value) && safeEqual(value!, sessionToken());
}

/**
 * Call at the top of every protected page and server action. A check in the shared
 * layout is not enough: Next.js can render a page without re-running its layout.
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/login");
}

/** The last address is the one our own proxy added. Earlier ones come from the visitor and can be faked. */
async function visitorAddress(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

/** Returns an error message, or null when the person is now signed in. */
export async function signIn(password: string): Promise<string | null> {
  const address = await visitorAddress();
  const wait = logins.waitMs(address);
  if (wait > 0) {
    const minutes = Math.ceil(wait / 60_000);
    return `Too many wrong passwords. Wait ${minutes} minute${minutes === 1 ? "" : "s"}, then try again.`;
  }
  if (!authEnabled() || !safeEqual(password, process.env.PULSE_ADMIN_PASSWORD!)) {
    logins.fail(address);
    return "That password is not right. Try again.";
  }
  logins.clear(address);

  // Browsers drop "secure" cookies on plain http, which would make login fail silently
  // on a self-hosted http://192.168.x.x address. So only set it when the visitor uses https.
  const https = (await headers()).get("x-forwarded-proto")?.split(",")[0].trim() === "https";
  (await cookies()).set(COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    maxAge: MAX_AGE,
  });
  return null;
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
