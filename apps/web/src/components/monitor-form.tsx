"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";
import { formatInterval } from "@/lib/format";
import { SubmitButton } from "./submit-button";

interface Values {
  name: string;
  url: string;
  method: "GET" | "HEAD";
  intervalSeconds: number;
  timeoutMs: number;
  expectedStatus: number | null;
  keyword: string | null;
  failureThreshold: number;
  isPublic: boolean;
}

const INTERVALS = [30, 60, 120, 300, 600, 1800, 3600];
const ADVANCED = ["keyword", "expectedStatus", "timeoutMs", "failureThreshold", "method"];

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block font-bold">{label}</label>
      {help && <p id={`${id}-help`} className="text-ink-soft">{help}</p>}
      <div className="mt-2">{children}</div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 font-semibold text-down">{error}</p>}
    </div>
  );
}

export function MonitorForm({
  action,
  values,
  submitLabel,
  cancelHref,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  values: Values;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const e = state.errors ?? {};
  const typed = state.values;
  // After a rejected submit, show what the person typed instead of the starting values.
  const val = (k: keyof Values) => (typed ? (typed[k] ?? "") : String(values[k] ?? ""));
  const field = (k: keyof Values, help = false) => ({
    id: k,
    name: k,
    defaultValue: val(k),
    className: "field",
    "aria-invalid": !!e[k],
    "aria-describedby": [help && `${k}-help`, e[k] && `${k}-error`].filter(Boolean).join(" ") || undefined,
  });
  const intervals = [...new Set([...INTERVALS, values.intervalSeconds])].sort((a, b) => a - b);
  const customised =
    !!values.keyword || !!values.expectedStatus || values.timeoutMs !== 10_000 || values.failureThreshold !== 2 || values.method !== "GET";

  return (
    <form action={formAction} noValidate>
      <div key={state.attempt ?? 0} className="space-y-7">
        <Field id="url" label="Web address" error={e.url}>
          <input {...field("url")} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="example.com" autoFocus={!values.url} />
        </Field>
        <Field id="name" label="Name" help="What you want to call it. Shown in messages and on the public page." error={e.name}>
          <input {...field("name", true)} placeholder="My portfolio" />
        </Field>
        <Field id="intervalSeconds" label="How often to check" error={e.intervalSeconds}>
          <select {...field("intervalSeconds")}>
            {intervals.map((s) => (
              <option key={s} value={s}>{formatInterval(s).replace(/^e/, "E")}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="isPublic" defaultChecked={typed ? typed.isPublic === "on" : values.isPublic} className="mt-0.5" />
          <span>
            Show on the public page
            <span className="block text-ink-soft">Visitors see its name and whether it works, never its address.</span>
          </span>
        </label>

        <details open={customised || ADVANCED.some((k) => e[k])} className="border-y border-line">
          <summary className="py-4 font-bold">More options</summary>
          <div className="space-y-7 pb-7">
            <p className="text-ink-soft">The standard settings suit most websites. Change these only if you need to.</p>
            <Field id="keyword" label="Text that must be on the page" help="Catches pages that load but are broken. Leave empty to skip." error={e.keyword}>
              <input {...field("keyword", true)} />
            </Field>
            <Field id="failureThreshold" label="Failed checks before you get a message" help="With 2, a single hiccup won't wake you up." error={e.failureThreshold}>
              <input {...field("failureThreshold", true)} type="number" min={1} max={10} />
            </Field>
            <Field id="timeoutMs" label="Longest wait for an answer" help="In milliseconds. 10000 is 10 seconds." error={e.timeoutMs}>
              <input {...field("timeoutMs", true)} type="number" min={1000} max={60000} step={500} />
            </Field>
            <Field id="expectedStatus" label="Expected HTTP status code" help="Leave empty to accept any normal answer (2xx or 3xx)." error={e.expectedStatus}>
              <input {...field("expectedStatus", true)} type="number" min={100} max={599} />
            </Field>
            <Field id="method" label="Request type" help="HEAD skips the page content, so it can't look for text." error={e.method}>
              <select {...field("method", true)}>
                <option value="GET">GET (normal visit)</option>
                <option value="HEAD">HEAD (headers only)</option>
              </select>
            </Field>
          </div>
        </details>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <SubmitButton pendingText="Saving">{submitLabel}</SubmitButton>
        <Link href={cancelHref} className="btn">Cancel</Link>
      </div>
    </form>
  );
}
