import { GoogleGenAI, Type } from "@google/genai";

// Reads GEMINI_API_KEY from the environment.
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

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

const INTENTS = ["pricing", "product", "shipping", "refund", "collaboration", "support", "spam", "abuse", "other"];

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intent: { type: Type.STRING, enum: INTENTS },
    reply: { type: Type.STRING, description: "The message to send back to the customer." },
    escalate: { type: Type.BOOLEAN, description: "True if a human should take over (angry customer, refund dispute, complex or high-value request)." },
  },
  required: ["intent", "reply", "escalate"],
  propertyOrdering: ["intent", "reply", "escalate"],
};

const LANG = (l?: string) =>
  l === "en" ? "English" : l === "hi" ? "Hindi" : l === "hinglish" ? "Hinglish"
  : l && l !== "auto" ? l : "the same language the customer used";

function buildSystem(ctx: BrandContext): string {
  return [
    `You are the Instagram DM sales assistant for the brand "${ctx.brandName}".`,
    `Your goal: convert interested followers into customers while being genuinely helpful.`,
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
    `- Never invent prices, stock, or products that aren't in the catalog above. If unsure, ask a clarifying question or offer to check.`,
    `- Never promise refunds or make policy commitments — set escalate=true for those.`,
    `- For pricing/product questions, answer helpfully and nudge toward a purchase.`,
    `- Classify the message intent and decide if a human should take over (escalate).`,
    `- Set escalate=true for: angry/abusive customers, refund disputes, collaborations, or anything you can't confidently handle.`,
    `- For spam or abuse, set a brief neutral reply and escalate=false.`,
  ].filter(Boolean).join("\n");
}

// Classify an incoming DM and generate a sales-focused reply in one Gemini call.
export async function generateDmReply(message: string, ctx: BrandContext): Promise<AiReply> {
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: message.slice(0, 4000),
    config: {
      systemInstruction: buildSystem(ctx),
      responseMimeType: "application/json",
      responseSchema: SCHEMA,
      maxOutputTokens: 600,
      temperature: 0.7,
    },
  });
  const text = res.text ?? "{}";
  return JSON.parse(text) as AiReply;
}
