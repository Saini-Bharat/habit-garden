import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const HabitSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    emoji: { type: String },
    color: { type: String },
    type: { type: String, enum: ["checkbox", "quantity"], required: true },
    unit: { type: String },
    goal: { type: Number, min: 0 },
    order: { type: Number, default: 0 },
    archived: { type: Boolean, default: false },
    schedule: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    freezesAllowed: { type: Number, default: 2, min: 0 },
    targetType: { type: String, enum: ["schedule", "weekly"], default: "schedule" },
    weeklyTarget: { type: Number, min: 1 },
  },
  { timestamps: true }
);

export type HabitDoc = InferSchemaType<typeof HabitSchema> & { _id: string };
export const Habit: Model<HabitDoc> =
  (models.Habit as Model<HabitDoc>) || model<HabitDoc>("Habit", HabitSchema);
