import type { PlantStage } from "@/lib/plantStage";

export function PlantIcon({ stage, className }: { stage: PlantStage; className?: string }) {
  if (stage === "seed") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 20h14" />
        <ellipse cx="12" cy="17" rx="2.6" ry="2" />
      </svg>
    );
  }
  if (stage === "wilted") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21c0-5 0-8-1-9" />
        <path d="M11 12c-3 1-5 3-5 6" />
        <path d="M11 12c2-1 3 0 4 2" />
      </svg>
    );
  }
  if (stage === "sprout") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21v-9" />
        <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" />
        <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" />
      </svg>
    );
  }
  if (stage === "leaf") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="M12 13c-2-5-6-7-9-6 0 5 3 9 9 8" />
        <path d="M12 11c1-3 3-4 5-4 0 3-1 5-5 5" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="2.4" />
      <circle cx="9" cy="12" r="2.4" />
      <circle cx="15" cy="12" r="2.4" />
      <circle cx="12" cy="14" r="2.4" />
      <path d="M12 21v-6" />
    </svg>
  );
}
