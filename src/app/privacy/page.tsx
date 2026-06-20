export const metadata = { title: "Privacy Policy · DMFlow" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-dim">
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-dim">Last updated: {new Date().getFullYear()}</p>

      <section className="mt-8 space-y-4 text-sm leading-relaxed">
        <p>
          DMFlow (&quot;we&quot;, &quot;us&quot;) provides Instagram comment-to-DM automation.
          This policy explains what we collect and how we use it.
        </p>

        <h2 className="pt-4 text-lg font-semibold">What we collect</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Account info you provide (email) to create your DMFlow account.</li>
          <li>Instagram authorization tokens for accounts you connect (stored encrypted).</li>
          <li>
            Public comment data on your own posts (commenter ID/username, comment text) needed to
            trigger and send automated replies.
          </li>
          <li>Operational logs of messages sent, for analytics and abuse prevention.</li>
        </ul>

        <h2 className="pt-4 text-lg font-semibold">How we use it</h2>
        <p>
          Solely to operate the service you configure: matching comments to your automation rules
          and sending the DM replies you set up. We do not sell personal data.
        </p>

        <h2 className="pt-4 text-lg font-semibold">Data deletion</h2>
        <p>
          You can disconnect an Instagram account or delete your workspace at any time, which removes
          the associated tokens and data. To request deletion, see our{" "}
          <a href="/data-deletion" className="text-accent underline">data deletion page</a> or
          email the address below.
        </p>

        <h2 className="pt-4 text-lg font-semibold">Contact</h2>
        <p>Questions: <a href="mailto:team@douyinshop.in" className="text-accent underline">team@douyinshop.in</a></p>
      </section>
    </main>
  );
}
