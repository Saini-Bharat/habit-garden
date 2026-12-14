import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SignupForm } from "@/components/SignupForm";

export default async function SignupPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="hg-card w-full max-w-sm p-8">
        <p className="hg-eyebrow text-center">start growing with</p>
        <h1 className="hg-display mt-1 text-center text-5xl">Habit Garden</h1>
        <div className="mt-7">
          <SignupForm />
        </div>
        <p className="hg-muted mt-6 text-center text-sm">
          Already have an account? <Link className="hg-link" href="/login">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
