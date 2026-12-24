"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group, Mesh, Object3D } from "three";
import { Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { RefObject } from "react";
import { GardenAvatar } from "@/components/GardenAvatar";

const COLUMNS = 3;
const SPACING = 1.6;
const AVATAR_SPEED = 2.5;
const AVATAR_RADIUS = 0.25;

export type Obstacle = { x: number; z: number; radius: number };
export type JoystickInput = { x: number; z: number };
export type AvatarPosition = { x: number; z: number };

export function positionFor(index: number, total: number): [number, number, number] {
  const columns = Math.min(COLUMNS, total);
  const rows = Math.ceil(total / columns);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const x = (col - (columns - 1) / 2) * SPACING;
  const z = (row - (rows - 1) / 2) * SPACING;
  return [x, 0, z];
}

export function WalkingAvatar({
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
