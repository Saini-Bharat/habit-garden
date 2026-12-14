"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { validateSignup } from "@/lib/validation";
import { getUserByEmail, createCredentialsUser } from "@/lib/users";
import { hashPassword } from "@/lib/password";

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
  await createCredentialsUser({ name: name.trim(), email, passwordHash });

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
