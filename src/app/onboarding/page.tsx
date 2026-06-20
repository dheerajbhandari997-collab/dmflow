import { redirect } from "next/navigation";
import { getCurrentOrg } from "@/lib/auth";
import { createOrg } from "./actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const org = await getCurrentOrg();
  if (org) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-md p-8 animate-in">
        <h1 className="text-2xl font-bold">Name your workspace</h1>
        <p className="mt-1 text-sm text-dim">Where your Instagram accounts and automations live.</p>

        {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        <form action={createOrg} className="mt-6 space-y-3">
          <input name="name" type="text" required placeholder="e.g. Acme Beauty" className="input" />
          <SubmitButton className="btn btn-primary w-full" pendingText="Creating…">Create workspace</SubmitButton>
        </form>
      </div>
    </main>
  );
}
