"use client";

const POST_COLOR = "#6b5a3e";
const MAILBOX_COLOR = "#8a6fa8";
const FLAG_COLOR = "#c06b2c";

const POST_HEIGHT = 0.9;
const MAILBOX_RADIUS = 0.11;
const MAILBOX_LENGTH = 0.32;

export function CoachMailboxStructure() {
  return (
    <group>
      <mesh position={[0, POST_HEIGHT / 2, 0]}>
        <cylinderGeometry args={[0.04, 0.05, POST_HEIGHT, 8]} />
        <meshStandardMaterial color={POST_COLOR} />
      </mesh>
      <mesh position={[0, POST_HEIGHT + MAILBOX_RADIUS, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[MAILBOX_RADIUS, MAILBOX_RADIUS, MAILBOX_LENGTH, 12]} />
        <meshStandardMaterial color={MAILBOX_COLOR} />
      </mesh>
      <mesh position={[MAILBOX_LENGTH / 2 + 0.03, POST_HEIGHT + MAILBOX_RADIUS * 1.7, 0]}>
        <boxGeometry args={[0.03, 0.08, 0.015]} />
        <meshStandardMaterial color={FLAG_COLOR} />
      </mesh>
    </group>
  );
}
