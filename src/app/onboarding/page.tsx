import { redirect } from "next/navigation";
import { getCurrentOrg } from "@/lib/auth";
import { createOrg } from "./actions";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const org = await getCurrentOrg();
  if (org) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-neutral-900">Name your workspace</h1>
        <p className="mt-1 text-sm text-neutral-500">
          This is where your Instagram accounts and automations live.
        </p>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
        )}

        <form action={createOrg} className="mt-6 space-y-3">
          <input name="name" type="text" required placeholder="e.g. Acme Beauty"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-indigo-500" />
          <button type="submit"
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            Create workspace
          </button>
        </form>
      </div>
    </main>
  );
}
