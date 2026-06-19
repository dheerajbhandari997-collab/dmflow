import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 text-center">
      <div className="max-w-2xl">
        <div className="text-sm font-semibold uppercase tracking-wide text-indigo-600">DMFlow</div>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-neutral-900 sm:text-5xl">
          Turn Instagram comments into DMs, automatically.
        </h1>
        <p className="mt-4 text-lg text-neutral-600">
          When someone comments on your reel or post, DMFlow instantly sends them a private
          message with your link — built on Instagram&apos;s official API, fully compliant.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup"
            className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700">
            Get started free
          </Link>
          <Link href="/login"
            className="rounded-lg border border-neutral-300 bg-white px-6 py-3 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
