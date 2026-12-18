import { Schema, model, models, type Model } from "mongoose";
import { connectDb } from "./db";
import { generateToken } from "./tokens";

export type CredentialsUser = {
  id: string;
  email: string;
  name?: string;
  passwordHash?: string;
};

const UserSchema = new Schema(
  {
    email: { type: String },
    name: { type: String },
    passwordHash: { type: String },
    image: { type: String },
  },
  { strict: false, collection: "users" }
);
UserSchema.index({ email: 1 }, { unique: true, sparse: true });
UserSchema.index({ gardenShareToken: 1 }, { unique: true, sparse: true });

type UserDoc = { _id: unknown; email?: string; name?: string; passwordHash?: string };
export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);

function serialize(doc: Record<string, unknown>): CredentialsUser {
  return {
    id: String(doc._id),
    email: doc.email as string,
    name: doc.name as string | undefined,
    passwordHash: doc.passwordHash as string | undefined,
  };
}

export async function getUserByEmail(email: string): Promise<CredentialsUser | null> {
  await connectDb();
  const doc = await User.findOne({ email: email.toLowerCase() }).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function createCredentialsUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<CredentialsUser> {
  await connectDb();
  const doc = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash: input.passwordHash,
  });
  return serialize(doc.toObject());
}

export async function getUserById(
  id: string
): Promise<{ id: string; email: string; name?: string; emailVerified: boolean } | null> {
  await connectDb();
  const doc = await User.findById(id).lean();
  if (!doc) return null;
  const d = doc as Record<string, unknown>;
  return {
    id: String(d._id),
    email: d.email as string,
    name: d.name as string | undefined,
    emailVerified: Boolean(d.emailVerified),
  };
}

export async function setEmailVerifiedByEmail(email: string): Promise<void> {
  await connectDb();
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerified: new Date() } });
}

export async function updatePasswordByEmail(email: string, passwordHash: string): Promise<void> {
  await connectDb();
  await User.updateOne({ email: email.toLowerCase() }, { $set: { passwordHash } });
}

export async function getCachedInsight(id: string): Promise<{ text: string; at: Date } | null> {
  await connectDb();
  const doc = await User.findById(id).lean();
  const d = doc as Record<string, unknown> | null;
  if (!d || typeof d.coachInsight !== "string" || !(d.coachInsightAt instanceof Date)) return null;
  return { text: d.coachInsight, at: d.coachInsightAt };
}

export async function setCachedInsight(id: string, text: string): Promise<void> {
  await connectDb();
  await User.updateOne({ _id: id }, { $set: { coachInsight: text, coachInsightAt: new Date() } });
}

export async function getGardenShareToken(userId: string): Promise<string | null> {
  await connectDb();
  const doc = await User.findById(userId).lean();
  const d = doc as Record<string, unknown> | null;
  return d && typeof d.gardenShareToken === "string" ? d.gardenShareToken : null;
}

export async function enableGardenShare(userId: string): Promise<string> {
  await connectDb();
  const existing = await getGardenShareToken(userId);
  if (existing) return existing;
  const token = generateToken();
  await User.updateOne({ _id: userId }, { $set: { gardenShareToken: token } });
  return token;
}

export async function disableGardenShare(userId: string): Promise<void> {
  await connectDb();
  await User.updateOne({ _id: userId }, { $set: { gardenShareToken: null } });
}

export async function regenerateGardenShare(userId: string): Promise<string> {
  await connectDb();
  const token = generateToken();
  await User.updateOne({ _id: userId }, { $set: { gardenShareToken: token } });
  return token;
}

export async function getUserByGardenShareToken(token: string): Promise<{ id: string; name?: string } | null> {
  await connectDb();
  const doc = await User.findOne({ gardenShareToken: token }).lean();
  if (!doc) return null;
  const d = doc as Record<string, unknown>;
  return { id: String(d._id), name: d.name as string | undefined };
}
