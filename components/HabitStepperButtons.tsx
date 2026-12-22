"use client";

import { Text } from "@react-three/drei";

const BUTTON_COLOR = "#8a6fa8";
const TEXT_COLOR = "#2a2620";
const ICON_COLOR = "#fbf6ec";

export function HabitStepperButtons({
  value,
  goal,
  unit,
  onChange,
}: {
  value: number;
  goal?: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  return (
    <group>
      <group
        position={[-0.3, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onChange(Math.max(0, value - 1));
        }}
      >
        <mesh>
          <circleGeometry args={[0.14, 16]} />
          <meshStandardMaterial color={BUTTON_COLOR} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <boxGeometry args={[0.14, 0.025, 0.01]} />
          <meshStandardMaterial color={ICON_COLOR} />
        </mesh>
      </group>
      <Text position={[0, 0, 0.01]} fontSize={0.14} color={TEXT_COLOR} anchorX="center" anchorY="middle">
        {goal ? `${value}/${goal}` : `${value}`}
        {unit ? ` ${unit}` : ""}
      </Text>
      <group
        position={[0.3, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onChange(value + 1);
        }}
      >
        <mesh>
          <circleGeometry args={[0.14, 16]} />
          <meshStandardMaterial color={BUTTON_COLOR} />
        </mesh>
        <mesh position={[0, 0, 0.011]}>
          <boxGeometry args={[0.14, 0.025, 0.01]} />
          <meshStandardMaterial color={ICON_COLOR} />
        </mesh>
        <mesh position={[0, 0, 0.011]}>
          <boxGeometry args={[0.025, 0.14, 0.01]} />
          <meshStandardMaterial color={ICON_COLOR} />
        </mesh>
      </group>
    </group>
  );
}
