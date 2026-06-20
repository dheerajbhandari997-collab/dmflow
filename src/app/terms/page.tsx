export const metadata = { title: "Terms of Service · DMFlow" };

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-dim">
      <h1 className="text-3xl font-bold">Terms of Service</h1>
      <p className="mt-2 text-sm text-dim">Last updated: {new Date().getFullYear()}</p>
      <section className="mt-8 space-y-4 text-sm leading-relaxed">
        <p>
          By using DMFlow you agree to use it only with Instagram accounts you own or are authorized
          to manage, and in compliance with Meta&apos;s Platform Terms and Instagram&apos;s policies.
        </p>
        <p>
          You are responsible for the content of automated messages you configure. Do not use DMFlow
          to send spam, harassment, or prohibited content. We may suspend accounts that violate these
          terms or Meta policies.
        </p>
        <p>
          The service is provided &quot;as is&quot; without warranties. We are not liable for actions
          taken by Meta on your Instagram account.
        </p>
        <p>Contact: <a href="mailto:team@douyinshop.in" className="text-accent underline">team@douyinshop.in</a></p>
      </section>
    </main>
  );
}
