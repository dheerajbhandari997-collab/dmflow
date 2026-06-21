import Anthropic from "@anthropic-ai/sdk";

// Reads ANTHROPIC_API_KEY from the environment.
const client = new Anthropic();

export type Intent =
  | "pricing" | "product" | "shipping" | "refund"
  | "collaboration" | "support" | "spam" | "abuse" | "other";

export type AiReply = {
  intent: Intent;
  reply: string;
  escalate: boolean;
};

export type BrandContext = {
  brandName: string;
  tone?: string;        // e.g. "friendly and upbeat"
  language?: string;    // e.g. "English", "Hindi", "Hinglish"
  emojis?: boolean;
  products?: string;    // freeform catalog/offer context the AI may reference
  customInstructions?: string;
};

const SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["pricing", "product", "shipping", "refund", "collaboration", "support", "spam", "abuse", "other"] },
    reply: { type: "string", description: "The message to send back to the customer." },
    escalate: { type: "boolean", description: "True if a human should take over (angry customer, refund dispute, complex or high-value request)." },
  },
  required: ["intent", "reply", "escalate"],
  additionalProperties: false,
} as const;

function buildSystem(ctx: BrandContext): string {
  return [
    `You are the Instagram DM sales assistant for the brand "${ctx.brandName}".`,
    `Your goal: convert interested followers into customers while being genuinely helpful.`,
    ``,
    `Voice: ${ctx.tone || "friendly, warm, and concise"}. Sound like a real person, not a robot.`,
    `Language: reply in ${ctx.language || "the same language the customer used"}.`,
    ctx.emojis === false ? `Do not use emojis.` : `Use tasteful emojis sparingly.`,
    ``,
    ctx.products ? `Catalog / offers you may reference:\n${ctx.products}` : ``,
    ctx.customInstructions ? `\nBrand rules:\n${ctx.customInstructions}` : ``,
    ``,
    `RULES:`,
    `- Keep replies short (1-3 sentences), mobile-friendly.`,
    `- Never invent prices, stock, or products that aren't in the catalog above. If unsure, ask a clarifying question or offer to check.`,
    `- Never promise refunds or make policy commitments — set escalate=true for those.`,
    `- For pricing/product questions, answer helpfully and nudge toward a purchase.`,
    `- Classify the message intent and decide if a human should take over (escalate).`,
    `- Set escalate=true for: angry/abusive customers, refund disputes, collaborations, or anything you can't confidently handle.`,
    `- For spam or abuse, set a brief neutral reply and escalate=false.`,
  ].filter(Boolean).join("\n");
}

// Classify an incoming DM and generate a sales-focused reply in one call.
export async function generateDmReply(message: string, ctx: BrandContext): Promise<AiReply> {
  const response = await client.messages.create({
    model: "claude-opus-4-8",
    max_tokens: 600,
    system: buildSystem(ctx),
    output_config: { format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: message.slice(0, 4000) }],
  });
  const text = response.content.find((b) => b.type === "text")?.text ?? "{}";
  const parsed = JSON.parse(text) as AiReply;
  return parsed;
}
