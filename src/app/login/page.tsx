import Link from "next/link";
import { signIn, signInWithGoogle } from "@/app/auth/actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm p-8 animate-in">
        <div className="text-lg font-bold tracking-tight"><span className="brand">DMFlow</span></div>
        <h1 className="mt-5 text-2xl font-bold">Welcome back</h1>
        <p className="mt-1 text-sm text-dim">Sign in to your workspace</p>

        {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        <form action={signIn} className="mt-6 space-y-3">
          <input name="email" type="email" required placeholder="Email" className="input" />
          <input name="password" type="password" required placeholder="Password" className="input" />
          <SubmitButton className="btn btn-primary w-full" pendingText="Signing in…">Sign in</SubmitButton>
        </form>

        <div className="mt-2 text-right">
          <Link href="/forgot" className="text-xs text-dim hover:text-accent">Forgot password?</Link>
        </div>

        <form action={signInWithGoogle} className="mt-3">
          <button type="submit" className="btn btn-ghost w-full">Continue with Google</button>
        </form>

        <p className="mt-6 text-center text-sm text-dim">
          No account?{" "}
          <Link href="/signup" className="font-medium text-accent hover:underline">Sign up</Link>
        </p>
      </div>
    </main>
  );
}
