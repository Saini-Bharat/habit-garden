"use client";

import type { PlantStage } from "@/lib/plantStage";

const DORMANT_COLOR = "#8a8171";

export function PlantMesh({ stage, color }: { stage: PlantStage; color: string }) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.08, 0]} scale={[1, 0.4, 1]}>
        <sphereGeometry args={[0.22, 12, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[0, 0.3, 0]} rotation={[0, 0, 0.6]}>
          <cylinderGeometry args={[0.04, 0.05, 0.6, 8]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.28, 0.5, 0]} rotation={[0, 0, 0.6]}>
          <sphereGeometry args={[0.12, 10, 8]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  if (stage === "sprout") {
    return (
      <group>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.035, 0.045, 0.5, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0.12, 0.28, 0]} rotation={[0, 0, -0.6]}>
          <coneGeometry args={[0.1, 0.22, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[-0.12, 0.3, 0]} rotation={[0, 0, 0.6]}>
          <coneGeometry args={[0.1, 0.22, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    );
  }

  if (stage === "leaf") {
    return (
      <group>
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.04, 0.05, 0.8, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0.18, 0.5, 0]} rotation={[0, 0, -0.7]}>
          <coneGeometry args={[0.15, 0.34, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[-0.18, 0.55, 0]} rotation={[0, 0, 0.7]}>
          <coneGeometry args={[0.15, 0.34, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0.1, 0.72, 0]} rotation={[0, 0, -0.4]}>
          <coneGeometry args={[0.12, 0.26, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 1, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <sphereGeometry args={[0.09, 10, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0.13, 1, 0]}>
        <sphereGeometry args={[0.08, 10, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[-0.13, 1, 0]}>
        <sphereGeometry args={[0.08, 10, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 1, 0.13]}>
        <sphereGeometry args={[0.08, 10, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 1, -0.13]}>
        <sphereGeometry args={[0.08, 10, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}
