import { createHash, randomBytes } from "crypto";
import { Schema, model, models, type Model } from "mongoose";
import { connectDb } from "./db";

export type TokenType = "verify" | "reset";

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

type TokenDoc = { hash: string; email: string; type: TokenType; expiresAt: Date };

const TokenSchema = new Schema<TokenDoc>(
  {
    hash: { type: String, required: true, index: true },
    email: { type: String, required: true },
    type: { type: String, enum: ["verify", "reset"], required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: "tokens" }
);
TokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Token: Model<TokenDoc> =
  (models.Token as Model<TokenDoc>) || model<TokenDoc>("Token", TokenSchema);

export async function createToken(input: {
  email: string;
  type: TokenType;
  ttlMs: number;
}): Promise<string> {
  await connectDb();
  const raw = generateToken();
  await Token.create({
    hash: hashToken(raw),
    email: input.email.toLowerCase(),
    type: input.type,
    expiresAt: new Date(Date.now() + input.ttlMs),
  });
  return raw;
}

export async function consumeToken(
  raw: string,
  type: TokenType
): Promise<{ email: string } | null> {
  await connectDb();
  const doc = await Token.findOneAndDelete({ hash: hashToken(raw), type }).lean();
  if (!doc) return null;
  const d = doc as unknown as TokenDoc;
  if (d.expiresAt.getTime() < Date.now()) return null;
  return { email: d.email };
}
