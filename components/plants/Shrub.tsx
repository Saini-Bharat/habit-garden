"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const BUD_COLOR = "#c06b2c";
const BUD_POSITIONS: [number, number, number][] = [
  [0.18, 0.08, 0.05],
  [-0.15, 0.12, -0.08],
  [0.05, 0.18, 0.15],
  [-0.1, -0.05, 0.18],
  [0.15, -0.1, -0.12],
  [0, 0.2, -0.18],
];

export function ShrubMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.06, 0]} scale={[1, 0.5, 1]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[0, 0.28, 0]} rotation={[0, 0, 0.6]}>
          <cylinderGeometry args={[0.03, 0.04, 0.55, 8]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.26, 0.46, 0]} rotation={[0, 0, 0.9]} scale={[1, 0.4, 1]}>
          <sphereGeometry args={[0.1, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  const stemHeight = 0.3 + growth * 0.5;
  const canopyRadius = 0.16 + growth * 0.22;
  const budCount = Math.round(growth * BUD_POSITIONS.length);
  const budSpread = canopyRadius / 0.22;

  return (
    <group>
      <mesh position={[0, stemHeight / 2, 0]}>
        <cylinderGeometry args={[0.035, 0.045, stemHeight, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, stemHeight, 0]}>
        <sphereGeometry args={[canopyRadius, 14, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {BUD_POSITIONS.slice(0, budCount).map((pos, i) => (
        <mesh key={i} position={[pos[0] * budSpread, stemHeight + pos[1], pos[2] * budSpread]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshStandardMaterial color={BUD_COLOR} />
        </mesh>
      ))}
    </group>
  );
}
