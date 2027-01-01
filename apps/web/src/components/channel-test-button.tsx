"use client";

import { useState, useTransition } from "react";
import { testChannel } from "@/app/actions";

export function ChannelTestButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      {result && (
        <span role="status" className={`font-semibold ${result.ok ? "text-up" : "text-down"}`}>
          {result.message}
        </span>
      )}
      <button type="button" disabled={pending} onClick={() => start(async () => setResult(await testChannel(id)))} className="btn">
        {pending ? "Sending" : "Send a test"}
      </button>
    </span>
  );
}
