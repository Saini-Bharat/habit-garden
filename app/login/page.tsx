import { signIn, auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="hg-card w-full max-w-sm p-8 text-center">
        <p className="hg-eyebrow">a pocket notebook for</p>
        <h1 className="hg-display mt-1 text-6xl">Habit Garden</h1>
        <p className="hg-muted mx-auto mt-3 max-w-xs">
          Tend your days. Check things off, keep your streaks alive, and watch the little garden fill in.
        </p>
        <form
          className="mt-7"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button className="hg-btn-primary w-full px-6 py-3 text-lg" type="submit">
            Sign in with Google
          </button>
        </form>
      </div>
    </main>
  );
}
