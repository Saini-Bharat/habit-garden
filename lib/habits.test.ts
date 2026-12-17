import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { createHabit, listHabits, updateHabit, setArchived, reorderHabits, getHabit } from "@/lib/habits";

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

  it("treats a patch with only userId as an empty patch and returns the habit unchanged", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    const updated = await updateHabit(USER, h._id, { userId: "u2" } as any);
    expect(updated?.name).toBe("German");
  });

  it("rejects setArchived from the wrong user", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    const result = await setArchived("u2", h._id, true);
    expect(result).toBeNull();
    const list = await listHabits(USER);
    expect(list).toHaveLength(1);
  });

  it("ignores reorderHabits called by the wrong user", async () => {
    const a = await createHabit({ userId: USER, name: "A", type: "checkbox" });
    const b = await createHabit({ userId: USER, name: "B", type: "checkbox" });
    await reorderHabits("u2", [b._id, a._id]);
    const list = await listHabits(USER);
    expect(list.map((h) => h.name)).toEqual(["A", "B"]);
  });

  it("returns a habit for its owner and null for a different user", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    const found = await getHabit(USER, h._id);
    expect(found?.name).toBe("German");
    const wrongOwner = await getHabit("u2", h._id);
    expect(wrongOwner).toBeNull();
  });

  it("round-trips schedule and freezesAllowed, defaulting when omitted", async () => {
    const a = await createHabit({ userId: USER, name: "Flute", type: "checkbox", schedule: [1, 3, 5], freezesAllowed: 3 });
    expect(a.schedule).toEqual([1, 3, 5]);
    expect(a.freezesAllowed).toBe(3);
    const b = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    expect(b.schedule).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(b.freezesAllowed).toBe(2);
    const upd = await updateHabit(USER, a._id, { schedule: [2] });
    expect(upd?.schedule).toEqual([2]);
  });

  it("round-trips targetType and weeklyTarget, defaulting when omitted or invalid", async () => {
    const a = await createHabit({ userId: USER, name: "Gym", type: "checkbox", targetType: "weekly", weeklyTarget: 4 });
    expect(a.targetType).toBe("weekly");
    expect(a.weeklyTarget).toBe(4);

    const b = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    expect(b.targetType).toBe("schedule");
    expect(b.weeklyTarget).toBeUndefined();

    const c = await createHabit({ userId: USER, name: "Bad", type: "checkbox", targetType: "weekly" });
    expect(c.weeklyTarget).toBe(3);

    const upd = await updateHabit(USER, a._id, { weeklyTarget: 5 });
    expect(upd?.weeklyTarget).toBe(5);
  });
});
