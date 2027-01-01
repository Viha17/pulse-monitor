"use client";

import { useState } from "react";
import { SubmitButton } from "./submit-button";

/** Deleting can't be undone, so it always asks once more, in place. */
export function DeleteButton({ action, label, question }: { action: () => Promise<void>; label: string; question: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn-danger" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div role="group" aria-label={question} className="flex flex-wrap items-center gap-3">
      <p className="font-semibold">{question}</p>
      <form action={action}>
        <SubmitButton className="btn-danger" pendingText="Deleting">
          Yes, delete
        </SubmitButton>
      </form>
      <button type="button" autoFocus className="btn" onClick={() => setAsking(false)}>
        Keep it
      </button>
    </div>
  );
}
