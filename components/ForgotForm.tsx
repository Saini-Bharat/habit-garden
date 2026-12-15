"use client";
import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/auth";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, { message: "" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="email" type="email" required placeholder="you@example.com" className="hg-field" />
      {state.message ? <p className="hg-muted text-sm">{state.message}</p> : null}
      <button type="submit" disabled={pending} className="hg-btn-primary">
        {pending ? "Sending" : "Send reset link"}
      </button>
    </form>
  );
}
