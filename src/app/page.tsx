import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="text-lg font-bold tracking-tight">
          DM<span className="text-accent">Flow</span>
        </div>
        <Link href="/login" className="text-sm font-medium text-dim hover:text-text">Sign in</Link>
      </header>

      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-16 text-center animate-in">
        <span className="pill border border-border bg-surface text-dim">
          ⚡ Built on Instagram&apos;s official API
        </span>
        <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
          Turn Instagram comments
          <br />
          into DMs, <span className="text-accent">automatically.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-dim">
          Someone comments your keyword on a reel or post → they instantly get a DM with your
          link, card, or quick-reply. Fully compliant, lightning fast.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link href="/signup" className="btn btn-primary px-6 py-3 text-base">Get started free</Link>
          <Link href="/login" className="btn btn-ghost px-6 py-3 text-base">Sign in</Link>
        </div>

        {/* faux DM preview */}
        <div className="mt-16 w-full max-w-sm">
          <div className="card p-4 text-left">
            <div className="flex items-center gap-2 text-xs text-dim">
              <span className="h-7 w-7 rounded-full bg-gradient-to-br from-accent to-fuchsia-500" />
              <span className="font-semibold text-text">mia.styles</span>
              <span>· commented &quot;LINK&quot;</span>
            </div>
            <div className="mt-3 ml-9 rounded-2xl rounded-tl-sm bg-surface-2 p-3 text-sm">
              Here&apos;s the link you asked for 💕
              <div className="mt-2 rounded-lg bg-accent/15 px-3 py-2 text-center text-xs font-semibold text-accent">
                Shop the look →
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-6 py-8 text-center text-xs text-dim">
        <Link href="/privacy" className="hover:text-text">Privacy</Link>
        <span className="mx-2">·</span>
        <Link href="/terms" className="hover:text-text">Terms</Link>
      </footer>
    </main>
  );
}
