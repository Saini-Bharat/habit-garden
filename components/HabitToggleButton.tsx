"use client";

const DONE_COLOR = "#4f6e39";
const PENDING_COLOR = "#d7c9ac";
const CHECK_COLOR = "#fbf6ec";

export function HabitToggleButton({ done, onToggle }: { done: boolean; onToggle: () => void }) {
  return (
    <group
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <mesh>
        <circleGeometry args={[0.18, 20]} />
        <meshStandardMaterial color={done ? DONE_COLOR : PENDING_COLOR} />
      </mesh>
      {done ? (
        <group position={[0, 0, 0.01]}>
          <mesh position={[-0.04, 0.01, 0]} rotation={[0, 0, 0.9]}>
            <boxGeometry args={[0.03, 0.12, 0.01]} />
            <meshStandardMaterial color={CHECK_COLOR} />
          </mesh>
          <mesh position={[0.03, 0.04, 0]} rotation={[0, 0, -0.6]}>
            <boxGeometry args={[0.03, 0.2, 0.01]} />
            <meshStandardMaterial color={CHECK_COLOR} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
