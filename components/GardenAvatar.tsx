"use client";

const BODY_COLOR = "#c06b2c";
const SKIN_COLOR = "#e8c9a0";
const HAT_COLOR = "#8a4a2c";
const LEG_COLOR = "#6b5a3e";
const EYE_COLOR = "#2a2620";

export function GardenAvatar() {
  return (
    <group>
      <mesh position={[0, 0.32, 0]} scale={[1, 1.3, 1]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color={BODY_COLOR} />
      </mesh>
      <mesh position={[0, 0.66, 0]}>
        <sphereGeometry args={[0.16, 14, 10]} />
        <meshStandardMaterial color={SKIN_COLOR} />
      </mesh>
      <mesh position={[-0.06, 0.68, 0.14]}>
        <sphereGeometry args={[0.02, 6, 6]} />
        <meshStandardMaterial color={EYE_COLOR} />
      </mesh>
      <mesh position={[0.06, 0.68, 0.14]}>
        <sphereGeometry args={[0.02, 6, 6]} />
        <meshStandardMaterial color={EYE_COLOR} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 16]} />
        <meshStandardMaterial color={HAT_COLOR} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.1, 0.13, 0.08, 12]} />
        <meshStandardMaterial color={HAT_COLOR} />
      </mesh>
      <mesh position={[-0.22, 0.4, 0]} rotation={[0, 0, 0.5]}>
        <cylinderGeometry args={[0.035, 0.035, 0.26, 8]} />
        <meshStandardMaterial color={SKIN_COLOR} />
      </mesh>
      <mesh position={[0.22, 0.4, 0]} rotation={[0, 0, -0.5]}>
        <cylinderGeometry args={[0.035, 0.035, 0.26, 8]} />
        <meshStandardMaterial color={SKIN_COLOR} />
      </mesh>
      <mesh position={[-0.09, 0.07, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.16, 8]} />
        <meshStandardMaterial color={LEG_COLOR} />
      </mesh>
      <mesh position={[0.09, 0.07, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.16, 8]} />
        <meshStandardMaterial color={LEG_COLOR} />
      </mesh>
    </group>
  );
}
