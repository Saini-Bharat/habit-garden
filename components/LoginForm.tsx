"use client";

import { useActionState } from "react";
import { loginAction } from "@/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, { error: "" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input
        name="email"
        type="email"
        required
        placeholder="you@example.com"
        className="hg-field w-full px-3 py-2"
      />
      <input
        name="password"
        type="password"
        required
        placeholder="Password"
        className="hg-field w-full px-3 py-2"
      />
      {state.error ? (
        <p className="text-sm font-semibold text-[var(--ember)]">{state.error}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="hg-btn-primary w-full px-4 py-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
