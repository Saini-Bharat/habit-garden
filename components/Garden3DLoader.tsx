"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";
import type { Habit } from "@/lib/habits";

const Garden3D = dynamic(() => import("@/components/Garden3D").then((m) => m.Garden3D), { ssr: false });

export function Garden3DLoader({
  plants,
  today,
  stats,
  overall,
  review,
  habits,
  fallback,
}: {
  plants: GardenPlant[];
  today: string;
  stats: HabitStat[];
  overall: { habits: number; totalCompleted: number; bestOverall: number };
  review: YearlyReview;
  habits: Habit[];
  fallback: ReactNode;
}) {
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const supported = Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    setWebglSupported(supported);
  }, []);

  if (webglSupported === null) return null;
  return webglSupported ? (
    <Garden3D plants={plants} today={today} stats={stats} overall={overall} review={review} habits={habits} />
  ) : (
    <>{fallback}</>
  );
}
