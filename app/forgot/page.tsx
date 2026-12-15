import Link from "next/link";
import { ForgotForm } from "@/components/ForgotForm";
export default function ForgotPage() {
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="hg-display text-3xl">Reset your password</h1>
        <ForgotForm />
        <p className="text-center text-sm"><Link className="hg-link" href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}
