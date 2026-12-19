"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const TRUNK_COLOR = "#6b5a3e";

export function TreeMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <mesh position={[0, 0.3, 0]} rotation={[0, 0, 0.35]}>
        <cylinderGeometry args={[0.03, 0.05, 0.6, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  const trunkHeight = 0.35 + growth * 0.55;
  const trunkRadius = 0.04 + growth * 0.03;
  const canopyRadius = 0.2 + growth * 0.26;

  return (
    <group>
      <mesh position={[0, trunkHeight / 2, 0]}>
        <cylinderGeometry args={[trunkRadius * 0.8, trunkRadius, trunkHeight, 8]} />
        <meshStandardMaterial color={TRUNK_COLOR} />
      </mesh>
      <mesh position={[0, trunkHeight + canopyRadius * 0.6, 0]}>
        <sphereGeometry args={[canopyRadius, 14, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {growth > 0.6 ? (
        <mesh position={[canopyRadius * 0.55, trunkHeight + canopyRadius * 0.3, canopyRadius * 0.4]}>
          <sphereGeometry args={[canopyRadius * 0.55, 12, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ) : null}
    </group>
  );
}
