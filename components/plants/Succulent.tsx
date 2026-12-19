"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const LOBE_LAYOUT: [number, number][] = [
  [0, 0],
  [0.13, -0.08],
  [-0.13, -0.05],
  [0.07, 0.12],
  [-0.1, 0.1],
];
const BASE_LOBE_HEIGHT = 0.2;

export function SucculentMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <group>
        <mesh position={[-0.04, 0.04, 0]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.05, 0.03, 0.02]} scale={[1, 0.5, 1]}>
          <sphereGeometry args={[0.04, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  if (stage === "wilted") {
    return (
      <mesh position={[0, 0.05, 0]} rotation={[0.3, 0, 0.2]} scale={[1, 0.3, 0.8]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  const lobeCount = Math.min(LOBE_LAYOUT.length, Math.max(2, Math.round(2 + growth * (LOBE_LAYOUT.length - 2))));
  const lobeHeight = BASE_LOBE_HEIGHT + growth * 0.3;
  const lobeScale = lobeHeight / BASE_LOBE_HEIGHT;

  return (
    <group>
      {LOBE_LAYOUT.slice(0, lobeCount).map(([x, z], i) => (
        <mesh key={i} position={[x, lobeHeight / 2, z]} scale={[1, lobeScale, 1]}>
          <sphereGeometry args={[0.1, 10, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}
