import OpenAI from "openai";

// Provider-agnostic (OpenAI-compatible). Works with Groq / OpenRouter / Together /
// OpenAI / Mistral — just change AI_BASE_URL + AI_MODEL + AI_API_KEY.
// Defaults to Groq (free, fast, no credit card).
const client = new OpenAI({
  apiKey: process.env.AI_API_KEY || "",
  baseURL: process.env.AI_BASE_URL || "https://api.groq.com/openai/v1",
});
const MODEL = process.env.AI_MODEL || "llama-3.3-70b-versatile";

export type Intent =
  | "pricing" | "product" | "shipping" | "refund"
  | "collaboration" | "support" | "spam" | "abuse" | "other";

export type AiReply = { intent: Intent; reply: string; escalate: boolean };

export type BrandContext = {
  brandName: string;
  tone?: string;
  language?: string;
  emojis?: boolean;
  products?: string;
  customInstructions?: string;
};

const INTENTS: Intent[] = ["pricing", "product", "shipping", "refund", "collaboration", "support", "spam", "abuse", "other"];

const LANG = (l?: string) =>
  l === "en" ? "English" : l === "hi" ? "Hindi" : l === "hinglish" ? "Hinglish"
  : l && l !== "auto" ? l : "the same language the customer used";

function buildSystem(ctx: BrandContext): string {
  return [
    `You are the Instagram DM sales assistant for the brand "${ctx.brandName}".`,
    `Goal: convert interested followers into customers while being genuinely helpful.`,
    ``,
    `Voice: ${ctx.tone || "friendly, warm, and concise"}. Sound like a real person, not a robot.`,
    `Language: reply in ${LANG(ctx.language)}.`,
    ctx.emojis === false ? `Do not use emojis.` : `Use tasteful emojis sparingly.`,
    ``,
    ctx.products ? `Catalog / offers you may reference:\n${ctx.products}` : ``,
    ctx.customInstructions ? `\nBrand rules:\n${ctx.customInstructions}` : ``,
    ``,
    `RULES:`,
    `- Keep replies short (1-3 sentences), mobile-friendly.`,
    `- Never invent prices, stock, or products not in the catalog above. If unsure, ask a clarifying question.`,
    `- Never promise refunds or make policy commitments — set escalate=true for those.`,
    `- For pricing/product questions, answer helpfully and nudge toward a purchase.`,
    `- escalate=true for: angry/abusive customers, refund disputes, collaborations, or anything you can't confidently handle.`,
    `- For spam or abuse, write a brief neutral reply and escalate=false.`,
    ``,
    `Respond with ONLY a JSON object, no other text, in this exact shape:`,
    `{"intent": one of ${JSON.stringify(INTENTS)}, "reply": "<message to send>", "escalate": true|false}`,
  ].filter(Boolean).join("\n");
}

// Classify an incoming DM and generate a sales-focused reply in one call.
export async function generateDmReply(message: string, ctx: BrandContext): Promise<AiReply> {
  const res = await client.chat.completions.create({
    model: MODEL,
    max_tokens: 600,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: buildSystem(ctx) },
      { role: "user", content: message.slice(0, 4000) },
    ],
  });
  const text = res.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(text) as Partial<AiReply>;
  return {
    intent: (INTENTS.includes(parsed.intent as Intent) ? parsed.intent : "other") as Intent,
    reply: parsed.reply || "Thanks for your message! 🙏",
    escalate: !!parsed.escalate,
  };
}
