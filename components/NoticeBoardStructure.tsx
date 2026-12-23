"use client";

const POST_COLOR = "#6b5a3e";
const BOARD_COLOR = "#8a4a2c";
const NOTE_COLOR = "#fbf6ec";
const PIN_COLOR = "#c06b2c";

export function NoticeBoardStructure() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 1, 8]} />
        <meshStandardMaterial color={POST_COLOR} />
      </mesh>
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[0.9, 0.55, 0.06]} />
        <meshStandardMaterial color={BOARD_COLOR} />
      </mesh>
      <mesh position={[-0.22, 1.2, 0.04]} rotation={[0, 0, -0.08]}>
        <boxGeometry args={[0.26, 0.18, 0.015]} />
        <meshStandardMaterial color={NOTE_COLOR} />
      </mesh>
      <mesh position={[0.2, 1.22, 0.04]} rotation={[0, 0, 0.06]}>
        <boxGeometry args={[0.26, 0.18, 0.015]} />
        <meshStandardMaterial color={NOTE_COLOR} />
      </mesh>
      <mesh position={[0, 1.0, 0.04]} rotation={[0, 0, -0.03]}>
        <boxGeometry args={[0.3, 0.16, 0.015]} />
        <meshStandardMaterial color={NOTE_COLOR} />
      </mesh>
      <mesh position={[-0.22, 1.27, 0.05]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color={PIN_COLOR} />
      </mesh>
      <mesh position={[0.2, 1.29, 0.05]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color={PIN_COLOR} />
      </mesh>
      <mesh position={[0, 1.06, 0.05]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color={PIN_COLOR} />
      </mesh>
    </group>
  );
}
