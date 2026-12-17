"use client";
import { useState, useTransition } from "react";
import { getCoachInsightAction } from "@/actions/ai";

export function CoachCard() {
  const [insight, setInsight] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <section className="hg-card mb-8 p-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="hg-display text-2xl">Coach</h2>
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
      </div>
      {error ? (
        <p className="mt-3 text-sm" style={{ color: "var(--ember)" }}>{error}</p>
      ) : insight ? (
        <p className="mt-3 text-sm">{insight}</p>
      ) : (
        <p className="hg-muted mt-3 text-sm">Get a quick read on how your habits are going.</p>
      )}
    </section>
  );
}
