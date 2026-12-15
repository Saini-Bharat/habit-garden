import Link from "next/link";
import { ResetForm } from "@/components/ResetForm";
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="hg-display text-3xl">Choose a new password</h1>
        {token ? <ResetForm token={token} /> : <p className="hg-muted text-sm">This reset link is missing its token.</p>}
        <p className="text-center text-sm"><Link className="hg-link" href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}
