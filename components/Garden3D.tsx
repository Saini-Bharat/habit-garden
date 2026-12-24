"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, N8AO } from "@react-three/postprocessing";
import type { Group, Mesh, Object3D } from "three";
import { Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { RefObject } from "react";
import { PlantMesh } from "@/components/PlantMesh";
import { TreeMesh } from "@/components/plants/Tree";
import { GardenHouse } from "@/components/GardenHouse";
import { GardenAvatar } from "@/components/GardenAvatar";
import { MobileJoystick } from "@/components/MobileJoystick";
import { HabitToggleButton } from "@/components/HabitToggleButton";
import { HabitStepperButtons } from "@/components/HabitStepperButtons";
import { NoticeBoardStructure } from "@/components/NoticeBoardStructure";
import { ShedStructure } from "@/components/ShedStructure";
import { CoachMailboxStructure } from "@/components/CoachMailboxStructure";
import { GardenPanel } from "@/components/GardenPanel";
import { NoticeBoardPanel } from "@/components/NoticeBoardPanel";
import { ShedPanel } from "@/components/ShedPanel";
import { CoachPanel } from "@/components/CoachPanel";
import { setLogAction } from "@/actions/logs";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";
import type { Habit } from "@/lib/habits";

const COLUMNS = 3;
const SPACING = 1.6;
const GROUND_COLOR = "#fbf6ec";
const DEFAULT_COLOR = "#4f6e39";
const SWAY_SPEED = 1.1;
const SWAY_AMPLITUDE = 0.05;
const DORMANT_SWAY_AMPLITUDE = 0.012;
const SUN_COLOR = "#fff4e0";
const FILL_COLOR = "#cde3ff";
const BACKDROP_MARGIN = 2.5;
const HOUSE_SELECTION_ID = "house";
const NOTICE_BOARD_SELECTION_ID = "notice-board";
const NOTICE_BOARD_ANGLE = 2;
const NOTICE_BOARD_COLLISION_RADIUS = 0.5;
const SHED_SELECTION_ID = "shed";
const SHED_ANGLE = 3.25;
const SHED_COLLISION_RADIUS = 0.75;
const COACH_SELECTION_ID = "coach";
const COACH_ANGLE = 6.15;
const COACH_COLLISION_RADIUS = 0.45;
const DECORATIVE_TREE_COLOR = "#4f6e39";
const DECORATIVE_TREE_ANGLES = [0.5, 1.3, 2.6, 3.9, 5.5];
const GRASS_BLADE_COLOR = "#6f9152";
const GRASS_BLADE_ANGLES = [0.2, 0.9, 1.6, 2.1, 2.8, 3.4, 4.0, 4.6, 5.2, 5.8];
const GRASS_BLADE_RADIUS_FRACTIONS = [0.3, 0.55, 0.75, 0.4, 0.65, 0.85, 0.35, 0.6, 0.8, 0.45];
const AVATAR_SPEED = 2.5;
const AVATAR_RADIUS = 0.25;
const PLANT_COLLISION_RADIUS = 0.4;
const TREE_COLLISION_RADIUS = 0.55;
const HOUSE_COLLISION_RADIUS = 0.9;
const INTERACTION_RADIUS = 1;

type Obstacle = { x: number; z: number; radius: number };
type JoystickInput = { x: number; z: number };
type AvatarPosition = { x: number; z: number };
type OverallStats = { habits: number; totalCompleted: number; bestOverall: number };

function positionFor(index: number, total: number): [number, number, number] {
  const columns = Math.min(COLUMNS, total);
  const rows = Math.ceil(total / columns);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const x = (col - (columns - 1) / 2) * SPACING;
  const z = (row - (rows - 1) / 2) * SPACING;
  return [x, 0, z];
}

function SwayingPlant({
  plant,
  position,
  phase,
  selected,
  onSelect,
  avatarPosition,
  today,
}: {
  plant: GardenPlant;
  position: [number, number, number];
  phase: number;
  selected: boolean;
  onSelect: () => void;
  avatarPosition: RefObject<AvatarPosition>;
  today: string;
}) {
  const swayRef = useRef<Group>(null);
  const [inRange, setInRange] = useState(false);
  const [pending, startTransition] = useTransition();
  const dormant = plant.stage === "seed" || plant.stage === "wilted";
  const amplitude = dormant ? DORMANT_SWAY_AMPLITUDE : SWAY_AMPLITUDE;

  useFrame((state) => {
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(state.clock.elapsedTime * SWAY_SPEED + phase) * amplitude;
    }
    const distance = Math.hypot(avatarPosition.current.x - position[0], avatarPosition.current.z - position[2]);
    const nowInRange = distance < INTERACTION_RADIUS;
    if (nowInRange !== inRange) setInRange(nowInRange);
  });

  useEffect(() => {
    if (!swayRef.current) return;
    swayRef.current.traverse((object: Object3D) => {
      if ((object as Mesh).isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, []);

  function logToday(value: boolean | number) {
    if (pending) return;
    startTransition(() => {
      void setLogAction({ habitId: plant.habitId, date: today, type: plant.type, value, goal: plant.goal });
    });
  }

  return (
    <group
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
    >
      <group ref={swayRef}>
        <PlantMesh
          stage={plant.stage}
          species={plant.species}
          growth={plant.growth}
          color={plant.color ?? DEFAULT_COLOR}
        />
        {selected ? (
          <Sparkles count={20} scale={0.8} size={2} speed={0.4} color={plant.color ?? DEFAULT_COLOR} />
        ) : null}
      </group>
      {inRange ? (
        <Billboard position={[0, 1.6, 0]}>
          {plant.type === "checkbox" ? (
            <HabitToggleButton done={!!plant.todayValue} onToggle={() => logToday(!plant.todayValue)} />
          ) : (
            <HabitStepperButtons
              value={typeof plant.todayValue === "number" ? plant.todayValue : 0}
              goal={plant.goal}
              unit={plant.unit}
              onChange={(next) => logToday(next)}
            />
          )}
        </Billboard>
      ) : null}
    </group>
  );
}

function WalkingAvatar({
  spawn,
  obstacles,
  boundaryRadius,
  joystick,
  controlsRef,
  avatarPosition,
}: {
  spawn: [number, number, number];
  obstacles: Obstacle[];
  boundaryRadius: number;
  joystick: RefObject<JoystickInput>;
  controlsRef: RefObject<OrbitControlsImpl | null>;
  avatarPosition: RefObject<AvatarPosition>;
}) {
  const ref = useRef<Group>(null);
  const pressed = useRef<Set<string>>(new Set());
  const { camera } = useThree();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => pressed.current.add(event.key.toLowerCase());
    const onKeyUp = (event: KeyboardEvent) => pressed.current.delete(event.key.toLowerCase());
    const onBlur = () => pressed.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.traverse((object: Object3D) => {
      if ((object as Mesh).isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, []);

  // Intentionally mount-only: spawn/controlsRef are deliberately omitted so
  // this never re-runs on a later render and overwrites the per-frame
  // follow target set inside useFrame below.
  useEffect(() => {
    if (!controlsRef.current) return;
    controlsRef.current.target.set(spawn[0], 0.5, spawn[2]);
    controlsRef.current.update();
  }, []);

  useFrame((_, delta) => {
    if (!ref.current) return;
    const move = new Vector3();
    if (pressed.current.has("w") || pressed.current.has("arrowup")) move.z -= 1;
    if (pressed.current.has("s") || pressed.current.has("arrowdown")) move.z += 1;
    if (pressed.current.has("a") || pressed.current.has("arrowleft")) move.x -= 1;
    if (pressed.current.has("d") || pressed.current.has("arrowright")) move.x += 1;
    move.x += joystick.current.x;
    move.z += joystick.current.z;
    if (move.lengthSq() === 0) return;
    move.normalize().multiplyScalar(AVATAR_SPEED * delta);

    const nextX = ref.current.position.x + move.x;
    const nextZ = ref.current.position.z + move.z;
    const withinBounds = Math.hypot(nextX, nextZ) <= boundaryRadius;
    const blocked = obstacles.some((o) => Math.hypot(nextX - o.x, nextZ - o.z) < o.radius + AVATAR_RADIUS);
    if (!withinBounds || blocked) return;

    ref.current.position.x = nextX;
    ref.current.position.z = nextZ;
    ref.current.rotation.y = Math.atan2(move.x, move.z);
    avatarPosition.current.x = nextX;
    avatarPosition.current.z = nextZ;

    camera.position.x += move.x;
    camera.position.z += move.z;
    if (controlsRef.current) {
      controlsRef.current.target.set(ref.current.position.x, 0.5, ref.current.position.z);
      controlsRef.current.update();
    }
  });

  return (
    <group ref={ref} position={spawn}>
      <GardenAvatar />
    </group>
  );
}

export function Garden3D({
  plants,
  today,
  stats,
  overall,
  review,
  habits,
}: {
  plants: GardenPlant[];
  today: string;
  stats: HabitStat[];
  overall: OverallStats;
  review: YearlyReview;
  habits: Habit[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPlant = plants.find((p) => p.habitId === selectedId) ?? null;
  const houseSelected = selectedId === HOUSE_SELECTION_ID;
  const noticeBoardSelected = selectedId === NOTICE_BOARD_SELECTION_ID;
  const shedSelected = selectedId === SHED_SELECTION_ID;
  const coachSelected = selectedId === COACH_SELECTION_ID;
  const longestStreakPlant =
    plants.length > 0 ? plants.reduce((best, p) => (p.current > best.current ? p : best), plants[0]) : null;
  const groundRadius = Math.max(4, plants.length * 0.9);
  const sceneRadius = groundRadius + BACKDROP_MARGIN;
  const housePosition: [number, number, number] = [0, 0, -(sceneRadius - 0.8)];
  const noticeBoardPosition: [number, number, number] = [
    Math.cos(NOTICE_BOARD_ANGLE) * (sceneRadius - 0.6),
    0,
    Math.sin(NOTICE_BOARD_ANGLE) * (sceneRadius - 0.6),
  ];
  const shedPosition: [number, number, number] = [
    Math.cos(SHED_ANGLE) * (sceneRadius - 0.6),
    0,
    Math.sin(SHED_ANGLE) * (sceneRadius - 0.6),
  ];
  const coachPosition: [number, number, number] = [
    Math.cos(COACH_ANGLE) * (sceneRadius - 0.6),
    0,
    Math.sin(COACH_ANGLE) * (sceneRadius - 0.6),
  ];
  const avatarSpawn: [number, number, number] = [sceneRadius * 0.3, 0, sceneRadius * 0.3];
  const plantPositions = plants.map((_, index) => positionFor(index, plants.length));
  const decorativeTreePositions: [number, number, number][] = DECORATIVE_TREE_ANGLES.map((angle) => [
    Math.cos(angle) * (sceneRadius - 0.6),
    0,
    Math.sin(angle) * (sceneRadius - 0.6),
  ]);
  const obstacles: Obstacle[] = [
    ...plantPositions.map(([x, , z]) => ({ x, z, radius: PLANT_COLLISION_RADIUS })),
    ...decorativeTreePositions.map(([x, , z]) => ({ x, z, radius: TREE_COLLISION_RADIUS })),
    { x: housePosition[0], z: housePosition[2], radius: HOUSE_COLLISION_RADIUS },
    { x: noticeBoardPosition[0], z: noticeBoardPosition[2], radius: NOTICE_BOARD_COLLISION_RADIUS },
    { x: shedPosition[0], z: shedPosition[2], radius: SHED_COLLISION_RADIUS },
    { x: coachPosition[0], z: coachPosition[2], radius: COACH_COLLISION_RADIUS },
  ];
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const joystick = useRef<JoystickInput>({ x: 0, z: 0 });
  const avatarPosition = useRef<AvatarPosition>({ x: avatarSpawn[0], z: avatarSpawn[2] });

  return (
    <div style={{ position: "relative", height: 420, borderRadius: 16, overflow: "hidden" }}>
      <Canvas shadows camera={{ position: [avatarSpawn[0], 4.5, avatarSpawn[2] + 6], fov: 45 }}>
        <ambientLight intensity={0.4} />
        <directionalLight
          position={[4, 6, 4]}
          intensity={1.1}
          color={SUN_COLOR}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-groundRadius}
          shadow-camera-right={groundRadius}
          shadow-camera-top={groundRadius}
          shadow-camera-bottom={-groundRadius}
        />
        <directionalLight position={[-4, 3, -3]} intensity={0.3} color={FILL_COLOR} />
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[sceneRadius, 48]} />
          <meshStandardMaterial color={GROUND_COLOR} />
        </mesh>
        {GRASS_BLADE_ANGLES.map((angle, i) => {
          const radius = GRASS_BLADE_RADIUS_FRACTIONS[i] * sceneRadius;
          return (
            <mesh
              key={`grass-blade-${i}`}
              position={[Math.cos(angle) * radius, 0.06, Math.sin(angle) * radius]}
              rotation={[0, angle, 0.15]}
            >
              <coneGeometry args={[0.02, 0.12, 4]} />
              <meshStandardMaterial color={GRASS_BLADE_COLOR} />
            </mesh>
          );
        })}
        {decorativeTreePositions.map((position, i) => (
          <group key={`decorative-tree-${i}`} position={position} scale={[1.3, 1.3, 1.3]}>
            <TreeMesh stage="flower" growth={1} color={DECORATIVE_TREE_COLOR} />
          </group>
        ))}
        <group
          position={housePosition}
          scale={[1.3, 1.3, 1.3]}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(HOUSE_SELECTION_ID);
          }}
        >
          <GardenHouse />
        </group>
        <group
          position={noticeBoardPosition}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(NOTICE_BOARD_SELECTION_ID);
          }}
        >
          <NoticeBoardStructure />
        </group>
        <group
          position={shedPosition}
          scale={[1.3, 1.3, 1.3]}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(SHED_SELECTION_ID);
          }}
        >
          <ShedStructure />
        </group>
        <group
          position={coachPosition}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(COACH_SELECTION_ID);
          }}
        >
          <CoachMailboxStructure />
        </group>
        {plants.map((plant, index) => (
          <SwayingPlant
            key={plant.habitId}
            plant={plant}
            position={plantPositions[index]}
            phase={index * 0.7}
            selected={plant.habitId === selectedId}
            onSelect={() => setSelectedId(plant.habitId)}
            avatarPosition={avatarPosition}
            today={today}
          />
        ))}
        <WalkingAvatar
          spawn={avatarSpawn}
          obstacles={obstacles}
          boundaryRadius={sceneRadius - 0.3}
          joystick={joystick}
          controlsRef={controlsRef}
          avatarPosition={avatarPosition}
        />
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          minDistance={3}
          maxDistance={Math.max(14, sceneRadius * 1.8)}
          maxPolarAngle={Math.PI / 2.1}
        />
        <EffectComposer enableNormalPass>
          <N8AO aoRadius={0.5} intensity={1.5} />
          <Bloom luminanceThreshold={0.6} luminanceSmoothing={0.2} intensity={0.5} />
          <Vignette offset={0.3} darkness={0.5} />
        </EffectComposer>
      </Canvas>
      <MobileJoystick inputRef={joystick} />
      {noticeBoardSelected ? (
        <GardenPanel title="Stats and yearly review" onClose={() => setSelectedId(null)}>
          <NoticeBoardPanel stats={stats} overall={overall} review={review} today={today} />
        </GardenPanel>
      ) : shedSelected ? (
        <GardenPanel title="Manage your habits" onClose={() => setSelectedId(null)}>
          <ShedPanel habits={habits} />
        </GardenPanel>
      ) : coachSelected ? (
        <GardenPanel title="Your coach" onClose={() => setSelectedId(null)}>
          <CoachPanel />
        </GardenPanel>
      ) : houseSelected ? (
        <div
          className="hg-card absolute bottom-3 left-3 p-3 text-sm"
          onClick={() => setSelectedId(null)}
          role="button"
          tabIndex={0}
        >
          <p className="font-semibold">Your garden</p>
          <p className="hg-muted">{plants.length} {plants.length === 1 ? "habit" : "habits"} growing</p>
          {longestStreakPlant && longestStreakPlant.current > 0 ? (
            <p className="hg-muted">
              Longest streak: {longestStreakPlant.name}, {longestStreakPlant.current}{" "}
              {longestStreakPlant.current === 1 ? longestStreakPlant.unit : `${longestStreakPlant.unit}s`}
            </p>
          ) : null}
        </div>
      ) : selectedPlant ? (
        <div
          className="hg-card absolute bottom-3 left-3 p-3 text-sm"
          onClick={() => setSelectedId(null)}
          role="button"
          tabIndex={0}
        >
          <p className="font-semibold">{selectedPlant.emoji} {selectedPlant.name}</p>
          <p className="hg-muted">
            {selectedPlant.current > 0
              ? `${selectedPlant.current} ${selectedPlant.current === 1 ? selectedPlant.unit : `${selectedPlant.unit}s`} going`
              : "not growing yet"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
