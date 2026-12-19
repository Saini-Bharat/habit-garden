"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const MIN_FRONDS = 3;
const MAX_FRONDS = 7;

export function FernMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.04, 0.015, 6, 10, Math.PI * 1.5]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    const droopAngles = [0.3, -0.25, 0.1];
    return (
      <group>
        {droopAngles.map((angle, i) => (
          <mesh key={i} position={[0, 0.12, 0]} rotation={[Math.PI / 2 + 0.9, 0, angle + i * 0.8]}>
            <coneGeometry args={[0.03, 0.3, 6]} />
            <meshStandardMaterial color={DORMANT_COLOR} />
          </mesh>
        ))}
      </group>
    );
  }

  const frondCount = Math.max(MIN_FRONDS, Math.round(MIN_FRONDS + growth * (MAX_FRONDS - MIN_FRONDS)));
  const frondLength = 0.25 + growth * 0.4;
  const tilt = 0.5;

  return (
    <group>
      {Array.from({ length: frondCount }, (_, i) => {
        const angle = (i / frondCount) * Math.PI * 2;
        return (
          <mesh key={i} position={[0, frondLength * 0.4, 0]} rotation={[tilt, angle, 0]}>
            <coneGeometry args={[0.03, frondLength, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
        );
      })}
    </group>
  );
}
