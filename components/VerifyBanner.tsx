"use client";
import { useState } from "react";
import { requestVerification } from "@/actions/auth";

export function VerifyBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [msg, setMsg] = useState("");
  if (dismissed) return null;
  return (
    <div className="hg-card-tight mb-6 flex items-center justify-between gap-4 px-4 py-3">
      <span className="text-sm">{msg || "Please verify your email to secure your account."}</span>
      <span className="flex gap-3">
        <button className="hg-link text-sm" onClick={async () => setMsg((await requestVerification()).message)}>Resend link</button>
        <button className="hg-link text-sm" onClick={() => setDismissed(true)}>Dismiss</button>
      </span>
    </div>
  );
}
