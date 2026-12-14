export function validateSignup(input: {
  name?: string;
  email?: string;
  password?: string;
}): string[] {
  const errors: string[] = [];
  if (!input.name || !input.name.trim()) errors.push("Name is required");
  const email = (input.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Enter a valid email");
  if (!input.password || input.password.length < 8) {
    errors.push("Password must be at least 8 characters");
  }
  return errors;
}
