import Link from "next/link";
import { requestPasswordReset } from "@/app/auth/actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function ForgotPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm p-8 animate-in">
        <div className="text-lg font-bold"><span className="brand">DMFlow</span></div>
        <h1 className="mt-5 text-2xl font-bold">Reset your password</h1>
        <p className="mt-1 text-sm text-dim">We&apos;ll email you a 6-digit code to reset it.</p>

        {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        <form action={requestPasswordReset} className="mt-6 space-y-3">
          <input name="email" type="email" required placeholder="Email" className="input" />
          <SubmitButton className="btn btn-primary w-full" pendingText="Sending…">Send reset code</SubmitButton>
        </form>

        <p className="mt-6 text-center text-sm text-dim">
          <Link href="/login" className="hover:underline">Back to sign in</Link>
        </p>
      </div>
    </main>
  );
}
