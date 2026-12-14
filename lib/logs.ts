import { connectDb } from "./db";
import { Log } from "./models/log";
import type { HabitType } from "./habits";

export type LogEntry = {
  _id: string;
  habitId: string;
  date: string;
  value: boolean | number;
  completed: boolean;
};

export function computeCompleted(
  type: HabitType,
  value: boolean | number,
  goal?: number
): boolean {
  if (type === "checkbox") return value === true;
  const amount = Number(value) || 0;
  return goal ? amount >= goal : amount > 0;
}

function serialize(doc: Record<string, unknown>): LogEntry {
  return {
    _id: String(doc._id),
    habitId: String(doc.habitId),
    date: doc.date as string,
    value: doc.value as boolean | number,
    completed: Boolean(doc.completed),
  };
}

export async function setLog(input: {
  userId: string;
  habitId: string;
  date: string;
  type: HabitType;
  value: boolean | number;
  goal?: number;
}): Promise<LogEntry> {
  await connectDb();
  const completed = computeCompleted(input.type, input.value, input.goal);
  const doc = await Log.findOneAndUpdate(
    { userId: input.userId, habitId: input.habitId, date: input.date },
    { $set: { value: input.value, completed } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return serialize(doc as Record<string, unknown>);
}

export async function getLogsInRange(
  userId: string,
  from: string,
  to: string
): Promise<LogEntry[]> {
  await connectDb();
  const docs = await Log.find({ userId, date: { $gte: from, $lte: to } }).lean();
  return docs.map((d) => serialize(d as Record<string, unknown>));
}

export async function getCompletedKeys(userId: string, habitId: string): Promise<string[]> {
  await connectDb();
  const docs = await Log.find({ userId, habitId, completed: true }).select("date").sort({ date: 1 }).lean();
  return docs.map((d) => (d as { date: string }).date);
}
