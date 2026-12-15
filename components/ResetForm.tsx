"use client";
import { useActionState } from "react";
import { resetPassword } from "@/actions/auth";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, { error: "" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      <input name="password" type="password" required placeholder="New password (min 8 characters)" className="hg-field" />
      {state.error ? <p className="text-sm" style={{ color: "var(--ember)" }}>{state.error}</p> : null}
      <button type="submit" disabled={pending} className="hg-btn-primary">
        {pending ? "Saving" : "Set new password"}
      </button>
    </form>
  );
}
