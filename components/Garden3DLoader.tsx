"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { GardenPlant } from "@/lib/gardenPlants";

const Garden3D = dynamic(() => import("@/components/Garden3D").then((m) => m.Garden3D), { ssr: false });

export function Garden3DLoader({
  plants,
  today,
  fallback,
}: {
  plants: GardenPlant[];
  today: string;
  fallback: ReactNode;
}) {
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const supported = Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    setWebglSupported(supported);
  }, []);

  if (webglSupported === null) return null;
  return webglSupported ? <Garden3D plants={plants} today={today} /> : <>{fallback}</>;
}
