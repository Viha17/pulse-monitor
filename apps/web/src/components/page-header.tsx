import Link from "next/link";
import { logout } from "@/app/actions";
import { authEnabled } from "@/lib/auth";
import type { Tone } from "@/lib/health";
import { Logo } from "./logo";

const bands: Record<Tone, string> = { up: "bg-up", down: "bg-down", warn: "bg-warn", idle: "bg-idle" };

const links = [
  { key: "sites", href: "/", label: "Sites" },
  { key: "alerts", href: "/settings", label: "Alerts" },
  { key: "status", href: "/status", label: "Public page" },
] as const;

/**
 * Navigation and page title in one block. With a tone it becomes the coloured band
 * that answers "is everything OK?"; without one it stays white.
 */
export function PageHeader({
  tone,
  title,
  detail,
  actions,
  active,
  publicPage = false,
}: {
  tone?: Tone;
  title: string;
  detail?: React.ReactNode;
  actions?: React.ReactNode;
  active?: (typeof links)[number]["key"];
  /** The public status page has no admin navigation. */
  publicPage?: boolean;
}) {
  return (
    <header className={tone ? `${bands[tone]} text-white` : "border-b border-line"}>
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-4">
        {publicPage ? <Logo /> : <Link href="/" aria-label="Pulse home"><Logo /></Link>}
        {!publicPage && (
          <nav aria-label="Main" className="-mx-2 flex flex-wrap items-center">
            {links.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                prefetch={false}
                aria-current={active === l.key ? "page" : undefined}
                className={`px-2 py-2 underline-offset-8 hover:underline sm:px-3 ${active === l.key ? "font-bold underline decoration-2" : ""}`}
              >
                {l.label}
              </Link>
            ))}
            {authEnabled() && (
              <form action={logout}>
                <button className="px-2 py-2 underline-offset-8 hover:underline sm:px-3">Sign out</button>
              </form>
            )}
          </nav>
        )}
      </div>
      <div className={`wrap flex flex-wrap items-end justify-between gap-6 ${tone ? "pt-8 pb-10 sm:pt-12 sm:pb-14" : "pt-6 pb-8"}`}>
        <div className="min-w-0 max-w-[42rem]">
          <h1 className={`font-bold tracking-tight break-words ${tone ? "text-[clamp(2.1rem,5.5vw,3.5rem)] leading-[1.08]" : "text-[clamp(1.75rem,4vw,2.375rem)] leading-tight"}`}>
            {title}
          </h1>
          {detail && <div className={`mt-3 ${tone ? "text-lg" : "text-ink-soft"}`}>{detail}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </header>
  );
}
