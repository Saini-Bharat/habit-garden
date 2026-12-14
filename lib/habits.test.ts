import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { createHabit, listHabits, updateHabit, setArchived, reorderHabits } from "@/lib/habits";

const USER = "u1";

beforeAll(startMongo);
afterAll(stopMongo);
afterEach(clearCollections);

describe("habits data layer", () => {
  it("creates and lists habits for a user", async () => {
    await createHabit({ userId: USER, name: "German", type: "checkbox" });
    await createHabit({ userId: USER, name: "Flute", type: "quantity", unit: "min", goal: 20 });
    const list = await listHabits(USER);
    expect(list.map((h) => h.name)).toEqual(["German", "Flute"]);
    expect(list[1].goal).toBe(20);
  });

  it("isolates habits by user", async () => {
    await createHabit({ userId: USER, name: "German", type: "checkbox" });
    await createHabit({ userId: "u2", name: "Other", type: "checkbox" });
    const list = await listHabits(USER);
    expect(list).toHaveLength(1);
  });

  it("updates a habit only for its owner", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    const updated = await updateHabit(USER, h._id, { name: "German A1" });
    expect(updated?.name).toBe("German A1");
    const wrongOwner = await updateHabit("u2", h._id, { name: "hijack" });
    expect(wrongOwner).toBeNull();
  });

  it("archives and hides by default", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    await setArchived(USER, h._id, true);
    expect(await listHabits(USER)).toHaveLength(0);
    expect(await listHabits(USER, { includeArchived: true })).toHaveLength(1);
  });

  it("reorders habits", async () => {
    const a = await createHabit({ userId: USER, name: "A", type: "checkbox" });
    const b = await createHabit({ userId: USER, name: "B", type: "checkbox" });
    await reorderHabits(USER, [b._id, a._id]);
    const list = await listHabits(USER);
    expect(list.map((h) => h.name)).toEqual(["B", "A"]);
  });
});
