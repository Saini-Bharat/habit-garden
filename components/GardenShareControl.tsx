"use client";

import { useState, useTransition } from "react";
import { enableGardenShareAction, disableGardenShareAction, regenerateGardenShareAction } from "@/actions/gardenShare";

export function GardenShareControl({ token }: { token: string | null }) {
  const [currentToken, setCurrentToken] = useState(token);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const link = currentToken && typeof window !== "undefined" ? `${window.location.origin}/visit/${currentToken}` : "";

  function copyLink() {
    if (!link) return;
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="hg-card p-4">
      <p className="hg-eyebrow">share your garden</p>
      {currentToken ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <code className="hg-field px-3 py-1 text-xs">{link}</code>
          <button type="button" className="hg-btn text-sm" onClick={copyLink}>
            {copied ? "Copied" : "Copy link"}
          </button>
          <button
            type="button"
            className="hg-link text-sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const { token: next } = await regenerateGardenShareAction();
                setCurrentToken(next);
              })
            }
          >
            Get a new link
          </button>
          <button
            type="button"
            className="hg-link text-sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await disableGardenShareAction();
                setCurrentToken(null);
              })
            }
          >
            Turn off sharing
          </button>
        </div>
      ) : (
        <div className="mt-2">
          <button
            type="button"
            className="hg-btn-primary text-sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const { token: next } = await enableGardenShareAction();
                setCurrentToken(next);
              })
            }
          >
            Share my garden
          </button>
        </div>
      )}
    </div>
  );
}
