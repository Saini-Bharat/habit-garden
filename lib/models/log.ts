import { Schema, model, models, type Model } from "mongoose";

export type LogDoc = {
  _id: string;
  userId: string;
  habitId: string;
  date: string;
  value: boolean | number;
  completed: boolean;
};

const LogSchema = new Schema(
  {
    userId: { type: String, required: true },
    habitId: { type: String, required: true, index: true },
    date: { type: String, required: true },
    value: { type: Schema.Types.Mixed, required: true },
    completed: { type: Boolean, required: true },
  },
  { timestamps: true }
);

LogSchema.index({ userId: 1, habitId: 1, date: 1 }, { unique: true });

export const Log: Model<LogDoc> =
  (models.Log as Model<LogDoc>) || model<LogDoc>("Log", LogSchema);
