"use client";

import { useActionState, useState } from "react";
import { createChannel } from "@/app/actions";
import { SubmitButton } from "./submit-button";

const types = {
  discord: {
    label: "Discord",
    help: "In Discord, open Server settings, then Integrations, then Webhooks. Create one and copy its URL.",
    placeholder: "https://discord.com/api/webhooks/...",
  },
  slack: {
    label: "Slack",
    help: "In Slack, create an app with Incoming Webhooks switched on, add it to a channel and copy the URL.",
    placeholder: "https://hooks.slack.com/services/...",
  },
  webhook: {
    label: "Something else (webhook)",
    help: "Pulse sends the message as JSON to any https address you own.",
    placeholder: "https://example.com/my-hook",
  },
} as const;

type Type = keyof typeof types;

export function ChannelForm() {
  const [state, action] = useActionState(createChannel, {});
  const [type, setType] = useState<Type>("discord");
  const e = state.errors ?? {};

  return (
    <form action={action} noValidate>
      <div key={state.attempt ?? 0} className="space-y-6">
        <div>
          <label htmlFor="type" className="block font-bold">Where should messages go?</label>
          <select id="type" name="type" className="field mt-2" value={type} onChange={(ev) => setType(ev.target.value as Type)}>
            {Object.entries(types).map(([k, t]) => (
              <option key={k} value={k}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="url" className="block font-bold">Webhook address</label>
          <p id="url-help" className="text-ink-soft">{types[type].help}</p>
          <input id="url" name="url" inputMode="url" autoComplete="off" spellCheck={false} defaultValue={state.values?.url} placeholder={types[type].placeholder} className="field mt-2" aria-invalid={!!e.url} aria-describedby="url-help url-error" />
          {e.url && <p id="url-error" role="alert" className="mt-1.5 font-semibold text-down">{e.url}</p>}
        </div>
        <div>
          <label htmlFor="name" className="block font-bold">Name</label>
          <input id="name" name="name" defaultValue={state.values?.name} placeholder="Team Discord" className="field mt-2" aria-invalid={!!e.name} aria-describedby="name-error" />
          {e.name && <p id="name-error" role="alert" className="mt-1.5 font-semibold text-down">{e.name}</p>}
        </div>
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-4">
        <SubmitButton pendingText="Adding">Add channel</SubmitButton>
        {state.message && <p role="status" className="font-semibold text-up">{state.message}</p>}
      </div>
    </form>
  );
}
