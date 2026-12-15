"use client";

import { useEffect } from "react";

export function TimezoneSync() {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz) return;
    const current = document.cookie
      .split("; ")
      .find((c) => c.startsWith("tz="))
      ?.split("=")[1];
    if (current !== tz) {
      document.cookie = `tz=${tz}; path=/; max-age=31536000; SameSite=Lax`;
      if (!current) location.reload(); // first visit: re-render server with the real tz
    }
  }, []);
  return null;
}
