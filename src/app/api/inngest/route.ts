import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { processComment, processPostback, refreshTokens } from "@/lib/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [processComment, processPostback, refreshTokens],
});
