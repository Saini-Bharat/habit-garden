"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { signIn, auth } from "@/auth";
import { validateSignup } from "@/lib/validation";
import { getUserByEmail, createCredentialsUser, updatePasswordByEmail } from "@/lib/users";
import { hashPassword } from "@/lib/password";
import { createToken, consumeToken } from "@/lib/tokens";
import { sendEmail } from "@/lib/email";

async function baseUrl(): Promise<string> {
  if (process.env.AUTH_URL) return process.env.AUTH_URL.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signUpAction(
  _prev: unknown,
  formData: FormData
): Promise<{ errors: string[] }> {
  const name = String(formData.get("name") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const errors = validateSignup({ name, email, password });
  if (errors.length) return { errors };
  if (await getUserByEmail(email)) return { errors: ["That email is already registered"] };

  const passwordHash = await hashPassword(password);
  try {
    await createCredentialsUser({ name: name.trim(), email, passwordHash });
  } catch (error) {
    const isDuplicateKeyError =
      typeof error === "object" &&
      error !== null &&
      (("code" in error && (error as { code?: number }).code === 11000) ||
        (error instanceof Error &&
          (error.message.includes("E11000") || error.message.includes("duplicate key"))));
    if (isDuplicateKeyError) return { errors: ["That email is already registered"] };
    throw error;
  }

  try {
    const token = await createToken({ email, type: "verify", ttlMs: 24 * 60 * 60 * 1000 });
    const link = `${await baseUrl()}/verify?token=${token}`;
    await sendEmail({
      to: email,
      subject: "Verify your email for Habit Garden",
      html: `<p>Welcome to Habit Garden. Confirm your email:</p><p><a href="${link}">${link}</a></p>`,
    });
  } catch {
    // best-effort: signup should still succeed if email sending fails
  }

  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (error) {
    if (error instanceof AuthError) return { errors: ["Could not sign in after signup"] };
    throw error; // redirect
  }
  return { errors: [] };
}

export async function loginAction(
  _prev: unknown,
  formData: FormData
): Promise<{ error: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Invalid email or password" };
    throw error; // redirect
  }
  return { error: "" };
}

export async function requestVerification(): Promise<{ message: string }> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return { message: "Not signed in" };
  const token = await createToken({ email, type: "verify", ttlMs: 24 * 60 * 60 * 1000 });
  const link = `${await baseUrl()}/verify?token=${token}`;
  await sendEmail({
    to: email,
    subject: "Verify your email for Habit Garden",
    html: `<p>Confirm your email by opening this link:</p><p><a href="${link}">${link}</a></p>`,
  });
  return { message: "Verification email sent" };
}

export async function requestPasswordReset(
  _prev: unknown,
  formData: FormData
): Promise<{ message: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const generic = { message: "If that email has an account, we sent a reset link." };
  if (!email) return generic;
  const user = await getUserByEmail(email);
  if (user?.passwordHash) {
    const token = await createToken({ email, type: "reset", ttlMs: 60 * 60 * 1000 });
    const link = `${await baseUrl()}/reset?token=${token}`;
    await sendEmail({
      to: email,
      subject: "Reset your Habit Garden password",
      html: `<p>Reset your password with this link (valid for 1 hour):</p><p><a href="${link}">${link}</a></p>`,
    });
  }
  return generic;
}

export async function resetPassword(
  _prev: unknown,
  formData: FormData
): Promise<{ error: string }> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters" };
  const result = await consumeToken(token, "reset");
  if (!result) return { error: "This reset link is invalid or has expired." };
  await updatePasswordByEmail(result.email, await hashPassword(password));
  redirect("/login?reset=1");
}
