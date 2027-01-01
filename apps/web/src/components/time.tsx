"use client";

import { useEffect, useState } from "react";
import { timeAgo } from "@/lib/format";

const formats = {
  clock: { hour: "2-digit", minute: "2-digit", second: "2-digit" },
  datetime: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

/** Shows a time in the visitor's own time zone. The server may run in another one (Docker uses UTC). */
export function Time({ date, as }: { date: Date; as: keyof typeof formats }) {
  const [text, setText] = useState("");
  useEffect(() => setText(date.toLocaleString([], formats[as])), [date, as]);
  return <time dateTime={date.toISOString()}>{text || "\u00a0"}</time>;
}

/** "12 seconds ago", kept up to date. */
export function Ago({ date }: { date: Date }) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [date]);
  return (
    <time dateTime={date.toISOString()} suppressHydrationWarning>
      {timeAgo(date, now)}
    </time>
  );
}
