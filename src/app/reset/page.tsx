import Link from "next/link";
import { resetPasswordWithOtp } from "@/app/auth/actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string }>;
}) {
  const { email = "", error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm p-8 animate-in">
        <div className="text-lg font-bold"><span className="brand">DMFlow</span></div>
        <h1 className="mt-5 text-2xl font-bold">Set a new password</h1>
        <p className="mt-1 text-sm text-dim">
          Enter the code sent to {email ? <b className="text-text">{email}</b> : "your email"} and a new password.
        </p>

        {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        <form action={resetPasswordWithOtp} className="mt-6 space-y-3">
          <input type="hidden" name="email" value={email} />
          <input name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
            placeholder="6-digit code" className="input text-center text-lg tracking-[0.3em]" />
          <input name="password" type="password" minLength={8} required placeholder="New password (8+ chars)" className="input" />
          <SubmitButton className="btn btn-primary w-full" pendingText="Resetting…">Reset password</SubmitButton>
        </form>

        <p className="mt-6 text-center text-sm text-dim">
          <Link href="/login" className="hover:underline">Back to sign in</Link>
        </p>
      </div>
    </main>
  );
}
