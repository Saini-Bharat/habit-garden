"use client";

import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PlantMesh } from "@/components/PlantMesh";
import type { GardenPlant } from "@/lib/gardenPlants";

const COLUMNS = 3;
const SPACING = 1.6;
const GROUND_COLOR = "#fbf6ec";
const DEFAULT_COLOR = "#4f6e39";

function positionFor(index: number, total: number): [number, number, number] {
  const columns = Math.min(COLUMNS, total);
  const rows = Math.ceil(total / columns);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const x = (col - (columns - 1) / 2) * SPACING;
  const z = (row - (rows - 1) / 2) * SPACING;
  return [x, 0, z];
}

export function Garden3D({ plants }: { plants: GardenPlant[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = plants.find((p) => p.habitId === selectedId) ?? null;

  return (
    <div style={{ position: "relative", height: 420, borderRadius: 16, overflow: "hidden" }}>
      <Canvas camera={{ position: [0, 4.5, 6], fov: 45 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 4]} intensity={0.9} />
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[Math.max(4, plants.length * 0.9), 48]} />
          <meshStandardMaterial color={GROUND_COLOR} />
        </mesh>
        {plants.map((plant, index) => (
          <group
            key={plant.habitId}
            position={positionFor(index, plants.length)}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedId(plant.habitId);
            }}
          >
            <PlantMesh
              stage={plant.stage}
              species={plant.species}
              growth={plant.growth}
              color={plant.color ?? DEFAULT_COLOR}
            />
          </group>
        ))}
        <OrbitControls enablePan={false} minDistance={3} maxDistance={14} maxPolarAngle={Math.PI / 2.1} />
      </Canvas>
      {selected ? (
        <div
          className="hg-card absolute bottom-3 left-3 p-3 text-sm"
          onClick={() => setSelectedId(null)}
          role="button"
          tabIndex={0}
        >
          <p className="font-semibold">{selected.emoji} {selected.name}</p>
          <p className="hg-muted">
            {selected.current > 0
              ? `${selected.current} ${selected.current === 1 ? selected.unit : `${selected.unit}s`} going`
              : "not growing yet"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
