"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { VisitPlant } from "@/components/VisitGarden3D";

const VisitGarden3D = dynamic(() => import("@/components/VisitGarden3D").then((m) => m.VisitGarden3D), { ssr: false });

export function VisitGarden3DLoader({
  plants,
  fallback,
}: {
  plants: VisitPlant[];
  fallback: ReactNode;
}) {
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const supported = Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    setWebglSupported(supported);
  }, []);

  if (webglSupported === null) return null;
  return webglSupported ? <VisitGarden3D plants={plants} /> : <>{fallback}</>;
}
