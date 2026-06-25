import Link from "next/link";

// Instagram-style reel post mockup with a highlighted comment.
function ReelMock() {
  return (
    <div className="w-full max-w-[260px] overflow-hidden rounded-[28px] border border-border bg-surface shadow-[var(--shadow-lg)]">
      <div className="flex items-center gap-2 px-3.5 py-3">
        <span className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-400 to-fuchsia-400 ring-2 ring-white/70" />
        <span className="text-sm font-semibold tracking-tight">glow.beauty</span>
        <span className="ml-auto text-lg leading-none text-dim">···</span>
      </div>
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-gradient-to-br from-rose-200 via-fuchsia-200 to-indigo-200">
        {/* soft product-scene lighting */}
        <span className="absolute -left-6 -top-6 h-24 w-24 rounded-full bg-white/40 blur-2xl" />
        <span className="absolute bottom-2 right-3 h-20 w-20 rounded-full bg-fuchsia-300/50 blur-2xl" />
        <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3"><path d="m9 7 8 5-8 5z" /></svg>
          Reel
        </span>
        <span className="absolute inset-0 flex items-center justify-center text-[64px] drop-shadow-sm">💄</span>
        <span className="absolute bottom-2.5 left-3 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-text shadow-sm backdrop-blur-sm">New drop · Shade 03</span>
      </div>
      <div className="flex items-center gap-4 px-3.5 py-3 text-text">
        <svg viewBox="0 0 24 24" fill="#ef4444" stroke="#ef4444" strokeWidth="1.8" className="h-6 w-6"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 1 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.4 8.4 0 0 1-3.9-.9L3 20l1.1-5A8.4 8.4 0 1 1 21 11.5z" /></svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6"><path d="m22 2-7 20-4-9-9-4z" /></svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="ml-auto h-6 w-6"><path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>
      </div>
      <div className="px-3.5 pb-3.5 text-xs">
        <p><span className="font-semibold">2,481 likes</span></p>
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-accent/20 bg-accent/10 p-2">
          <span className="h-5 w-5 flex-none rounded-full bg-gradient-to-br from-rose-300 to-orange-300" />
          <p className="leading-tight"><span className="font-semibold">mia.styles</span> price? 😍</p>
          <span className="ml-auto flex-none rounded-md bg-accent px-1.5 py-0.5 text-[9px] font-semibold text-white">trigger</span>
        </div>
      </div>
    </div>
  );
}

// Phone DM mockup showing the instant auto-reply.
function DmMock() {
  return (
    <div className="w-full max-w-[260px] overflow-hidden rounded-[28px] border border-border bg-surface shadow-[var(--shadow-lg)]">
      <div className="flex items-center gap-2 border-b border-border px-3.5 py-3">
        <span className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-400 to-fuchsia-400 ring-2 ring-white/70" />
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight">glow.beauty</p>
          <p className="flex items-center gap-1 text-[10px] text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" /> Active now</p>
        </div>
      </div>
      <div className="space-y-3 bg-surface-2/40 p-3.5">
        <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-sm bg-accent px-3 py-2 text-xs leading-snug text-white shadow-sm">price? 😍</div>
        <div className="w-fit max-w-[88%] overflow-hidden rounded-2xl rounded-tl-sm border border-border bg-surface text-xs shadow-sm">
          <div className="px-3 py-2 leading-snug">
            Hey! Thanks so much 🙏 Here&apos;s the link you asked for 👇
          </div>
          <div className="border-t border-border px-3 py-2 text-center text-xs font-semibold text-accent">Shop now ↗</div>
        </div>
        <p className="flex items-center justify-center gap-1 text-center text-[10px] text-dim">⚡ Auto-sent in 1.8s</p>
      </div>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="card p-6 text-left">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-sm font-bold text-accent">{n}</span>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm text-dim">{body}</p>
    </div>
  );
}

function Feature({ icon, title, body }: { icon: string; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 text-left">
      <div className="text-2xl">{icon}</div>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-dim">{body}</p>
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col">
      <header className="glass sticky top-0 z-40 border-b border-border/60">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2">
            <span className="brand-mark flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black text-white">⚡</span>
            <span className="text-lg font-bold tracking-tight">DMFlow</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden px-3 py-2 text-sm font-medium text-dim hover:text-text sm:block">Sign in</Link>
            <Link href="/signup" className="btn btn-primary px-4 py-2 text-sm">Get started free</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-14 lg:grid-cols-2 lg:py-20">
        <div className="animate-in text-center lg:text-left">
          <span className="pill border border-border bg-surface text-dim">⚡ Built on Instagram&apos;s official API</span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Turn comments into
            <br />
            customers, <span className="text-accent">on autopilot.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-dim lg:mx-0">
            When someone comments your keyword on a reel or post, they instantly get a DM with your link.
            Set it up in 60 seconds — no code, fully compliant.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link href="/signup" className="btn btn-primary px-6 py-3 text-base">Start free →</Link>
            <Link href="/login" className="btn btn-ghost px-6 py-3 text-base">Sign in</Link>
          </div>
          <p className="mt-4 text-sm text-dim">No credit card · Free plan included</p>
        </div>

        {/* Instagram → DM visual */}
        <div className="relative flex items-center justify-center">
          {/* soft glow behind the cards */}
          <div aria-hidden className="absolute inset-0 -z-10 mx-auto my-auto h-64 w-64 rounded-full bg-accent/15 blur-3xl" />
          <div className="relative flex items-start justify-center gap-5 sm:gap-7">
            <div className="hidden sm:block sm:mt-12 sm:-rotate-2"><ReelMock /></div>
            <div className="sm:mt-0 sm:rotate-2"><DmMock /></div>
          </div>
        </div>
      </section>

      {/* trust strip */}
      <section className="border-y border-border bg-surface/50">
        <div className="mx-auto grid w-full max-w-4xl grid-cols-3 gap-4 px-6 py-8 text-center">
          {[["<2s", "avg reply time"], ["100%", "official API"], ["24/7", "always on"]].map(([n, l]) => (
            <div key={l}>
              <p className="text-2xl font-bold text-accent sm:text-3xl">{n}</p>
              <p className="mt-1 text-xs text-dim sm:text-sm">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-5xl px-6 py-16 text-center">
        <h2 className="text-3xl font-bold tracking-tight">Live in three steps</h2>
        <p className="mt-2 text-dim">No flowcharts, no jargon. Just pick, type, done.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <Step n="1" title="Pick a post" body="Choose any reel or post — or run it across all of them." />
          <Step n="2" title="Set the keyword" body="“price”, “link”, “buy”… or reply to every comment." />
          <Step n="3" title="Write the DM" body="Start from a template, add your link, hit go. That's it." />
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto w-full max-w-5xl px-6 pb-16 text-center">
        <h2 className="text-3xl font-bold tracking-tight">Everything you need to sell in DMs</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Feature icon="🔗" title="Link-click tracking" body="See exactly how many people tapped your link — real conversion data, not guesses." />
          <Feature icon="💬" title="Recover blocked DMs" body="When Instagram blocks a DM, we auto-reply publicly so you don't lose the lead." />
          <Feature icon="⚡" title="Quick-start templates" body="Welcome, product link, discount code — one tap and your DM is written." />
          <Feature icon="🔁" title="Smart public replies" body="Rotating comment replies keep you human and avoid spam flags." />
          <Feature icon="🛍️" title="Carousel cards" body="Show multiple products in one swipeable DM with buttons." />
          <Feature icon="📊" title="Real analytics" body="Delivered, clicked, recovered — per automation, at a glance." />
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto w-full max-w-4xl px-6 pb-20">
        <div className="overflow-hidden rounded-[24px] bg-gradient-to-br from-accent to-indigo-700 p-10 text-center text-white shadow-[var(--shadow-lg)] sm:p-14">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Stop replying to “price?” by hand.</h2>
          <p className="mx-auto mt-3 max-w-lg text-white/85">Let DMFlow do it for you — instantly, 24/7. Set up your first automation in a minute.</p>
          <Link href="/signup" className="btn mt-7 bg-white px-7 py-3 text-base font-semibold text-accent hover:bg-white/90">Get started free →</Link>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-6 py-8 text-center text-xs text-dim">
        <span className="font-semibold text-text">DMFlow</span>
        <span className="mx-2">·</span>
        <Link href="/privacy" className="hover:text-text">Privacy</Link>
        <span className="mx-2">·</span>
        <Link href="/terms" className="hover:text-text">Terms</Link>
      </footer>
    </main>
  );
}
