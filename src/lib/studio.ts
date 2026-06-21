import OpenAI from "openai";

// Reuses the same OpenAI-compatible provider as the DM assistant (Groq by default).
const client = new OpenAI({
  apiKey: process.env.AI_API_KEY || "",
  baseURL: process.env.AI_BASE_URL || "https://api.groq.com/openai/v1",
});
const MODEL = process.env.AI_MODEL || "llama-3.3-70b-versatile";

export type StudioOutput = {
  hooks: string[];
  captions: string[];
  hashtags: string[];
  script: string;
  offers: string[];
};

export async function generateStudioContent(input: { topic: string; audience?: string; tone?: string }): Promise<StudioOutput> {
  const sys = [
    "You are an expert Instagram content strategist for small e-commerce / D2C brands.",
    "Generate scroll-stopping, conversion-focused content. Be specific, punchy, and on-trend — no generic filler.",
    input.audience ? `Target audience: ${input.audience}.` : "",
    input.tone ? `Tone: ${input.tone}.` : "",
    "Respond with ONLY a JSON object in this exact shape:",
    `{"hooks": [10 short scroll-stopping reel opening lines], "captions": [3 ready-to-post captions each ending with a clear CTA], "hashtags": [15 relevant hashtags WITHOUT the # symbol], "script": "a 15-20 second reel script with [scene] directions and voiceover", "offers": [3 punchy promotional offer ideas]}`,
  ].filter(Boolean).join("\n");

  const res = await client.chat.completions.create({
    model: MODEL,
    max_tokens: 1800,
    temperature: 0.9,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: sys },
      { role: "user", content: `Topic / product: ${input.topic.slice(0, 500)}` },
    ],
  });

  const p = JSON.parse(res.choices[0]?.message?.content ?? "{}") as Partial<StudioOutput>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    hooks: arr(p.hooks),
    captions: arr(p.captions),
    hashtags: arr(p.hashtags).map((h) => h.replace(/^#/, "").replace(/\s+/g, "")).filter(Boolean),
    script: typeof p.script === "string" ? p.script : "",
    offers: arr(p.offers),
  };
}
