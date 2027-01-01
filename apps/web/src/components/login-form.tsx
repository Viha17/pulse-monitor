"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";
import { SubmitButton } from "./submit-button";

export function LoginForm() {
  const [state, action] = useActionState(login, {});
  const error = state.errors?.password;
  return (
    <form action={action}>
      <label htmlFor="password" className="block font-bold">Password</label>
      <input id="password" name="password" type="password" autoFocus required className="field mt-2" autoComplete="current-password" aria-invalid={!!error} aria-describedby={error ? "password-error" : undefined} />
      {error && <p id="password-error" role="alert" className="mt-1.5 font-semibold text-down">{error}</p>}
      <SubmitButton pendingText="Signing in" className="btn-main mt-6 w-full">Sign in</SubmitButton>
    </form>
  );
}
