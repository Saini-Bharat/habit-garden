import { signIn, auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button className="rounded-xl border px-6 py-3 text-lg" type="submit">
          Sign in with Google
        </button>
      </form>
    </main>
  );
}
