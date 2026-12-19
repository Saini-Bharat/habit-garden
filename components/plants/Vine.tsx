"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const MAX_SEGMENTS = 6;
const SEGMENT_HEIGHT = 0.14;
const MAX_LEAF_CLUSTERS = 4;

export function VineMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.05, 0.012, 6, 10, Math.PI * 1.8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <mesh position={[0, 0.1, 0]} rotation={[0, 0, 0.7]}>
        <cylinderGeometry args={[0.015, 0.02, 0.25, 6]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  const segmentCount = Math.max(2, Math.round(growth * MAX_SEGMENTS));
  const clusterCount = Math.max(1, Math.round(1 + growth * (MAX_LEAF_CLUSTERS - 1)));
  const clusterIndices = new Set(
    Array.from({ length: clusterCount }, (_, c) =>
      clusterCount > 1 ? Math.round((c * (segmentCount - 1)) / (clusterCount - 1)) : 0,
    ),
  );

  return (
    <group>
      {Array.from({ length: segmentCount }, (_, i) => {
        const y = SEGMENT_HEIGHT * (i + 0.5);
        const lean = (i % 2 === 0 ? 1 : -1) * 0.5;
        const xOffset = (i % 2 === 0 ? 1 : -1) * 0.05;
        return (
          <group key={i}>
            <mesh position={[xOffset, y, 0]} rotation={[0, 0, lean]}>
              <cylinderGeometry args={[0.015, 0.02, SEGMENT_HEIGHT, 6]} />
              <meshStandardMaterial color={color} />
            </mesh>
            {clusterIndices.has(i) ? (
              <mesh position={[xOffset * 1.8, y, 0]}>
                <sphereGeometry args={[0.055, 8, 6]} />
                <meshStandardMaterial color={color} />
              </mesh>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}
