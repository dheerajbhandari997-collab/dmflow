import Link from "next/link";
import { verifyEmailOtp, resendSignupOtp } from "@/app/auth/actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string; sent?: string }>;
}) {
  const { email = "", error, sent } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm p-8 animate-in">
        <div className="text-lg font-bold"><span className="brand">DMFlow</span></div>
        <h1 className="mt-5 text-2xl font-bold">Verify your email</h1>
        <p className="mt-1 text-sm text-dim">
          Enter the 6-digit code we sent to {email ? <b className="text-text">{email}</b> : "your email"}.
        </p>

        {sent && <p className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">New code sent ✓</p>}
        {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        <form action={verifyEmailOtp} className="mt-6 space-y-3">
          <input type="hidden" name="email" value={email} />
          <input name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
            placeholder="123456" className="input text-center text-lg tracking-[0.4em]" />
          <SubmitButton className="btn btn-primary w-full" pendingText="Verifying…">Verify</SubmitButton>
        </form>

        <form action={resendSignupOtp} className="mt-3 text-center">
          <input type="hidden" name="email" value={email} />
          <button type="submit" className="text-sm font-medium text-accent hover:underline">Resend code</button>
        </form>

        <p className="mt-6 text-center text-sm text-dim">
          <Link href="/signup" className="hover:underline">Back to sign up</Link>
        </p>
      </div>
    </main>
  );
}
