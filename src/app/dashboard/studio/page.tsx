import { requireOrg } from "@/lib/auth";
import { Studio } from "./_studio";

export const metadata = { title: "Content Studio · DMFlow" };

export default async function StudioPage() {
  await requireOrg();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-[28px]">Content Studio</h1>
        <p className="mt-0.5 text-sm text-dim">AI generates scroll-stopping reel hooks, captions, hashtags, scripts &amp; offers — in seconds. No posting limits.</p>
      </div>
      <Studio />
    </div>
  );
}
