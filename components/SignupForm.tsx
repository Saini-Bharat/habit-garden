"use client";

import { useActionState } from "react";
import { signUpAction } from "@/actions/auth";

export function SignupForm() {
  const [state, action, pending] = useActionState(signUpAction, { errors: [] as string[] });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input
        name="name"
        required
        placeholder="Your name"
        className="hg-field w-full px-3 py-2"
      />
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
        placeholder="Password (min 8 characters)"
        className="hg-field w-full px-3 py-2"
      />
      {state.errors.length > 0 ? (
        <ul className="list-none space-y-1 text-sm font-semibold text-[var(--ember)]">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="hg-btn-primary w-full px-4 py-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Creating account" : "Create account"}
      </button>
    </form>
  );
}
