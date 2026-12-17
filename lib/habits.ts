import { connectDb } from "./db";
import { Habit as HabitModel } from "./models/habit";

export type HabitType = "checkbox" | "quantity";

export type NewHabit = {
  userId: string;
  name: string;
  type: HabitType;
  emoji?: string;
  color?: string;
  unit?: string;
  goal?: number;
  schedule?: number[];
  freezesAllowed?: number;
  targetType?: "schedule" | "weekly";
  weeklyTarget?: number;
};

export type Habit = {
  _id: string;
  userId: string;
  name: string;
  type: HabitType;
  emoji?: string;
  color?: string;
  unit?: string;
  goal?: number;
  order: number;
  archived: boolean;
  schedule: number[];
  freezesAllowed: number;
  targetType: "schedule" | "weekly";
  weeklyTarget?: number;
};

function serialize(doc: Record<string, unknown>): Habit {
  const targetType: "schedule" | "weekly" = doc.targetType === "weekly" ? "weekly" : "schedule";
  const rawWeeklyTarget = doc.weeklyTarget as number | undefined;
  return {
    _id: String(doc._id),
    userId: String(doc.userId),
    name: doc.name as string,
    type: doc.type as HabitType,
    emoji: doc.emoji as string | undefined,
    color: doc.color as string | undefined,
    unit: doc.unit as string | undefined,
    goal: doc.goal as number | undefined,
    order: (doc.order as number) ?? 0,
    archived: Boolean(doc.archived),
    schedule: (doc.schedule as number[] | undefined)?.length
      ? (doc.schedule as number[])
      : [0, 1, 2, 3, 4, 5, 6],
    freezesAllowed: typeof doc.freezesAllowed === "number" ? doc.freezesAllowed : 2,
    targetType,
    weeklyTarget: targetType === "weekly"
      ? (typeof rawWeeklyTarget === "number" && rawWeeklyTarget > 0 ? rawWeeklyTarget : 3)
      : rawWeeklyTarget,
  };
}

export async function createHabit(input: NewHabit): Promise<Habit> {
  await connectDb();
  const count = await HabitModel.countDocuments({ userId: input.userId });
  const doc = await HabitModel.create({ ...input, order: count });
  return serialize(doc.toObject());
}

export async function listHabits(
  userId: string,
  opts: { includeArchived?: boolean } = {}
): Promise<Habit[]> {
  await connectDb();
  const filter: Record<string, unknown> = { userId };
  if (!opts.includeArchived) filter.archived = { $ne: true };
  const docs = await HabitModel.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  return docs.map((d) => serialize(d as Record<string, unknown>));
}

export async function getHabit(userId: string, id: string): Promise<Habit | null> {
  await connectDb();
  const doc = await HabitModel.findOne({ _id: id, userId }).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function updateHabit(
  userId: string,
  id: string,
  patch: Partial<NewHabit>
): Promise<Habit | null> {
  await connectDb();
  const safe: Partial<NewHabit> = { ...patch };
  delete (safe as { userId?: string }).userId;
  if (Object.keys(safe).length === 0) {
    const current = await HabitModel.findOne({ _id: id, userId }).lean();
    return current ? serialize(current as Record<string, unknown>) : null;
  }
  const doc = await HabitModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: safe },
    { new: true }
  ).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function setArchived(
  userId: string,
  id: string,
  archived: boolean
): Promise<Habit | null> {
  await connectDb();
  const doc = await HabitModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: { archived } },
    { new: true }
  ).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function reorderHabits(userId: string, orderedIds: string[]): Promise<void> {
  await connectDb();
  await Promise.all(
    orderedIds.map((id, index) =>
      HabitModel.updateOne({ _id: id, userId }, { $set: { order: index } })
    )
  );
}
