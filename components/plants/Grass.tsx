"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const MIN_STALKS = 2;
const STALK_OFFSETS: [number, number][] = [
  [0, 0],
  [0.08, 0.04],
  [-0.07, -0.05],
  [0.03, -0.09],
  [-0.09, 0.03],
  [0.1, -0.02],
];

export function GrassMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.05, 0]}>
        <coneGeometry args={[0.025, 0.1, 6]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[0, 0.12, 0]} rotation={[0, 0, 0.9]}>
          <cylinderGeometry args={[0.015, 0.02, 0.3, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.06, 0.08, 0.02]} rotation={[0, 0, 1.1]}>
          <cylinderGeometry args={[0.012, 0.018, 0.22, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  const stalkCount = Math.min(
    STALK_OFFSETS.length,
    Math.max(MIN_STALKS, Math.round(MIN_STALKS + growth * (STALK_OFFSETS.length - MIN_STALKS))),
  );
  const stalkHeight = 0.3 + growth * 0.6;

  return (
    <group>
      {STALK_OFFSETS.slice(0, stalkCount).map(([x, z], i) => (
        <mesh key={i} position={[x, stalkHeight / 2, z]} rotation={[0, 0, (i % 2 === 0 ? 1 : -1) * 0.06]}>
          <cylinderGeometry args={[0.012, 0.02, stalkHeight, 6]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}
