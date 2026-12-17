"use client";
import { useState, useTransition } from "react";
import { getCoachInsightAction } from "@/actions/ai";

export function CoachCard() {
  const [insight, setInsight] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <section className="hg-card mb-8 p-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="hg-display text-2xl">Coach</h2>
        <button
          type="button"
          className="hg-btn text-sm"
          disabled={pending}
          onClick={() => startTransition(async () => setInsight((await getCoachInsightAction()).insight))}
        >
          {pending ? "Thinking" : "Get insight"}
        </button>
      </div>
      {insight ? <p className="mt-3 text-sm">{insight}</p> : <p className="hg-muted mt-3 text-sm">Get a quick read on how your habits are going.</p>}
    </section>
  );
}
