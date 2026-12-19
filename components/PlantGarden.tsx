import { toGardenPlants } from "@/lib/gardenPlants";
import { PlantIcon } from "@/components/PlantIcon";
import type { HabitStat } from "@/lib/stats";

// Keep this a server component (no "use client"). It's rendered on the
// public, unauthenticated /visit/[token] page with the owner's full
// HabitStat[] as a prop, including completedKeys; a client component would
// ship that entire history to the visitor's browser instead of just the
// rendered HTML.
export function PlantGarden({ stats }: { stats: HabitStat[] }) {
  const plants = toGardenPlants(stats);
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {plants.map((plant) => {
        const dormant = plant.stage === "seed" || plant.stage === "wilted";
        return (
          <div key={plant.habitId} className="hg-card flex flex-col items-center gap-2 p-4 text-center">
            <span className="text-sm font-semibold">{plant.emoji} {plant.name}</span>
            <span
              className={dormant ? "hg-plant hg-plant-dormant" : "hg-plant"}
              style={dormant ? undefined : { color: plant.color ?? "var(--green)" }}
            >
              <PlantIcon stage={plant.stage} className="hg-plant-icon" />
            </span>
            <span className="hg-muted text-xs">
              {plant.current > 0 ? `${plant.current} ${plant.current === 1 ? plant.unit : `${plant.unit}s`} going` : "not growing yet"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
