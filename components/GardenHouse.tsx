"use client";

const WALL_COLOR = "#e8dcc0";
const ROOF_COLOR = "#8a4a2c";
const TRIM_COLOR = "#6b5a3e";
const WINDOW_COLOR = "#9bb87d";

const BODY_SIZE = 1.2;
const BODY_HEIGHT = 0.8;
const ROOF_HEIGHT = 0.6;

export function GardenHouse() {
  return (
    <group>
      <mesh position={[0, BODY_HEIGHT / 2, 0]}>
        <boxGeometry args={[BODY_SIZE, BODY_HEIGHT, BODY_SIZE]} />
        <meshStandardMaterial color={WALL_COLOR} />
      </mesh>
      <mesh position={[0, BODY_HEIGHT + ROOF_HEIGHT / 2, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[BODY_SIZE * 0.78, ROOF_HEIGHT, 4]} />
        <meshStandardMaterial color={ROOF_COLOR} />
      </mesh>
      <mesh position={[BODY_SIZE * 0.22, BODY_HEIGHT + ROOF_HEIGHT * 0.8, BODY_SIZE * 0.1]}>
        <boxGeometry args={[0.12, 0.35, 0.12]} />
        <meshStandardMaterial color={TRIM_COLOR} />
      </mesh>
      <mesh position={[0, BODY_HEIGHT * 0.28, BODY_SIZE / 2 + 0.01]}>
        <boxGeometry args={[0.22, 0.4, 0.02]} />
        <meshStandardMaterial color={TRIM_COLOR} />
      </mesh>
      <mesh position={[-BODY_SIZE * 0.28, BODY_HEIGHT * 0.62, BODY_SIZE / 2 + 0.01]}>
        <boxGeometry args={[0.16, 0.16, 0.02]} />
        <meshStandardMaterial color={WINDOW_COLOR} />
      </mesh>
      <mesh position={[BODY_SIZE * 0.28, BODY_HEIGHT * 0.62, BODY_SIZE / 2 + 0.01]}>
        <boxGeometry args={[0.16, 0.16, 0.02]} />
        <meshStandardMaterial color={WINDOW_COLOR} />
      </mesh>
    </group>
  );
}
