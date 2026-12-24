"use client";

import { useState, useTransition } from "react";
import { getCoachInsightAction } from "@/actions/ai";

export function CoachPanel() {
  const [insight, setInsight] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div>
      <button
        type="button"
        className="hg-btn text-sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError("");
            try {
              setInsight((await getCoachInsightAction()).insight);
            } catch {
              setError("Could not get an insight right now. Try again in a bit.");
            }
          })
        }
      >
        {pending ? "Thinking" : "Get insight"}
      </button>
      {error ? (
        <p className="mt-3 text-sm" style={{ color: "var(--ember)" }}>{error}</p>
      ) : insight ? (
        <p className="mt-3 text-sm">{insight}</p>
      ) : (
        <p className="hg-muted mt-3 text-sm">Get a quick read on how your habits are going.</p>
      )}
    </div>
  );
}
