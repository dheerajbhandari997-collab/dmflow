import Link from "next/link";
import { signUp, signInWithGoogle } from "@/app/auth/actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm p-8 animate-in">
        <div className="text-lg font-bold tracking-tight"><span className="brand">DMFlow</span></div>
        <h1 className="mt-5 text-2xl font-bold">Create your account</h1>
        <p className="mt-1 text-sm text-dim">Automate comment-to-DM on Instagram</p>

        {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        <form action={signUp} className="mt-6 space-y-3">
          <input name="email" type="email" required placeholder="Email" className="input" />
          <input name="password" type="password" required minLength={8} placeholder="Password (8+ chars)" className="input" />
          <SubmitButton className="btn btn-primary w-full" pendingText="Creating…">Sign up</SubmitButton>
        </form>

        <form action={signInWithGoogle} className="mt-3">
          <button type="submit" className="btn btn-ghost w-full">Continue with Google</button>
        </form>

        <p className="mt-6 text-center text-sm text-dim">
          Have an account?{" "}
          <Link href="/login" className="font-medium text-accent hover:underline">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
