"use client";

const WALL_COLOR = "#9bb87d";
const ROOF_COLOR = "#6b5a3e";
const DOOR_COLOR = "#6b5a3e";
const WINDOW_COLOR = "#d7c9ac";
const WINDOW_TRIM_COLOR = "#2a2620";

const BODY_WIDTH = 1.1;
const BODY_DEPTH = 1.0;
const BODY_HEIGHT = 0.65;
const ROOF_HEIGHT = 0.08;

export function ShedStructure() {
  return (
    <group>
      <mesh position={[0, BODY_HEIGHT / 2, 0]}>
        <boxGeometry args={[BODY_WIDTH, BODY_HEIGHT, BODY_DEPTH]} />
        <meshStandardMaterial color={WALL_COLOR} />
      </mesh>
      <mesh position={[0, BODY_HEIGHT + ROOF_HEIGHT / 2, 0]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[BODY_WIDTH * 1.08, ROOF_HEIGHT, BODY_DEPTH * 1.15]} />
        <meshStandardMaterial color={ROOF_COLOR} />
      </mesh>
      <mesh position={[-0.1, BODY_HEIGHT * 0.3, BODY_DEPTH / 2 + 0.01]}>
        <boxGeometry args={[0.24, BODY_HEIGHT * 0.6, 0.02]} />
        <meshStandardMaterial color={DOOR_COLOR} />
      </mesh>
      <mesh position={[0.32, BODY_HEIGHT * 0.58, BODY_DEPTH / 2 + 0.01]}>
        <boxGeometry args={[0.2, 0.2, 0.02]} />
        <meshStandardMaterial color={WINDOW_COLOR} />
      </mesh>
      <mesh position={[0.32, BODY_HEIGHT * 0.58, BODY_DEPTH / 2 + 0.016]}>
        <boxGeometry args={[0.2, 0.015, 0.01]} />
        <meshStandardMaterial color={WINDOW_TRIM_COLOR} />
      </mesh>
      <mesh position={[0.32, BODY_HEIGHT * 0.58, BODY_DEPTH / 2 + 0.016]}>
        <boxGeometry args={[0.015, 0.2, 0.01]} />
        <meshStandardMaterial color={WINDOW_TRIM_COLOR} />
      </mesh>
    </group>
  );
}
