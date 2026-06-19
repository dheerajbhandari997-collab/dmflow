export const metadata = { title: "Data Deletion · DMFlow" };

export default function DataDeletionPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-neutral-800">
      <h1 className="text-3xl font-bold">Data Deletion</h1>
      <section className="mt-8 space-y-4 text-sm leading-relaxed">
        <p>You can delete the data DMFlow holds about you at any time:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Disconnect an Instagram account</strong> in Dashboard → Instagram. This removes
            its stored access token and webhook subscription.
          </li>
          <li>
            <strong>Delete your workspace</strong> to remove all automations, contacts, and logs.
          </li>
          <li>
            Or email <strong>privacy@dmflow.app</strong> from your account email with the subject
            &quot;Delete my data&quot;. We process requests within 30 days.
          </li>
        </ul>
        <p>
          Deleting your Instagram connection also stops DMFlow from receiving any further comment
          events for that account.
        </p>
      </section>
    </main>
  );
}
