"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const BASE_RADIUS = 48;

export function MobileJoystick({ inputRef }: { inputRef: RefObject<{ x: number; z: number }> }) {
  const [visible, setVisible] = useState(false);
  const [thumb, setThumb] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const baseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisible("ontouchstart" in window);
  }, []);

  function updateFromPointer(clientX: number, clientY: number) {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > BASE_RADIUS) {
      dx = (dx / dist) * BASE_RADIUS;
      dy = (dy / dist) * BASE_RADIUS;
    }
    setThumb({ x: dx, y: dy });
    inputRef.current.x = dx / BASE_RADIUS;
    inputRef.current.z = dy / BASE_RADIUS;
  }

  function reset() {
    dragging.current = false;
    setThumb({ x: 0, y: 0 });
    inputRef.current.x = 0;
    inputRef.current.z = 0;
  }

  if (!visible) return null;

  return (
    <div
      ref={baseRef}
      className="absolute bottom-6 right-6 rounded-full"
      style={{ width: BASE_RADIUS * 2, height: BASE_RADIUS * 2, background: "rgba(0,0,0,0.12)", touchAction: "none" }}
      onPointerDown={(event) => {
        dragging.current = true;
        updateFromPointer(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (dragging.current) updateFromPointer(event.clientX, event.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerLeave={() => {
        if (dragging.current) reset();
      }}
    >
      <div
        className="absolute rounded-full"
        style={{
          width: BASE_RADIUS,
          height: BASE_RADIUS,
          left: BASE_RADIUS / 2 + thumb.x,
          top: BASE_RADIUS / 2 + thumb.y,
          background: "rgba(0,0,0,0.3)",
        }}
      />
    </div>
  );
}
