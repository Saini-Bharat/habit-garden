import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn, auth } from "@/auth";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="hg-card w-full max-w-sm p-8">
        <p className="hg-eyebrow text-center">welcome back to</p>
        <h1 className="hg-display mt-1 text-center text-5xl">Habit Garden</h1>
        <div className="mt-7">
          <LoginForm />
        </div>
        <div className="hg-muted my-5 text-center text-sm">or</div>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button className="hg-btn w-full px-6 py-3" type="submit">
            Continue with Google
          </button>
        </form>
        <p className="hg-muted mt-6 text-center text-sm">
          New here? <Link className="hg-link" href="/signup">Create an account</Link>
        </p>
        <p className="text-center text-sm"><Link className="hg-link" href="/forgot">Forgot password?</Link></p>
      </div>
    </main>
  );
}
