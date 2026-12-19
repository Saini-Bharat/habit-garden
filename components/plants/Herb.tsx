"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const TUFT_COLOR = "#8a6fa8";
const MIN_STEMS = 2;
const STEM_OFFSETS: [number, number][] = [
  [0, 0],
  [0.09, -0.03],
  [-0.08, 0.04],
  [0.04, 0.09],
  [-0.05, -0.08],
];

export function HerbMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <group>
        <mesh position={[-0.03, 0.025, 0]} scale={[1, 0.5, 1]}>
          <sphereGeometry args={[0.03, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.03, 0.02, 0.02]} scale={[1, 0.4, 1]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[-0.03, 0.14, 0]} rotation={[0, 0, 0.5]}>
          <cylinderGeometry args={[0.01, 0.015, 0.28, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.04, 0.1, 0.02]} rotation={[0, 0, -0.6]}>
          <cylinderGeometry args={[0.009, 0.013, 0.2, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  const stemCount = Math.min(STEM_OFFSETS.length, Math.max(MIN_STEMS, Math.round(MIN_STEMS + growth * (STEM_OFFSETS.length - MIN_STEMS))));
  const stemHeight = 0.3 + growth * 0.35;
  const tuftRadius = 0.035 + growth * 0.045;

  return (
    <group>
      {STEM_OFFSETS.slice(0, stemCount).map(([x, z], i) => (
        <group key={i}>
          <mesh position={[x, stemHeight / 2, z]}>
            <cylinderGeometry args={[0.012, 0.016, stemHeight, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[x, stemHeight, z]} scale={[1, 1.8, 1]}>
            <sphereGeometry args={[tuftRadius, 8, 6]} />
            <meshStandardMaterial color={TUFT_COLOR} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
