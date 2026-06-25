import type { AutomationDefaults } from "@/app/dashboard/automations/_form";

export type AutomationTemplate = {
  id: string;
  category: "Sell & earn" | "Capture leads" | "Book clients" | "Engage audience";
  featured?: boolean;
  emoji: string;
  title: string;
  blurb: string;
  keyword: string | null; // null = any comment
  commenter: { handle: string; text: string };
  message: string;
  buttonLabel: string | null; // null = reply only, no button
};

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  // ── Sell & earn ──
  { id: "send-link", category: "Sell & earn", featured: true, emoji: "🔗", title: "Send link on keyword",
    blurb: "Someone comments “LINK” → they get your link in DMs.", keyword: "link",
    commenter: { handle: "mia.styles", text: "Need the LINK please!" },
    message: "Hey! Thanks so much 🙏 Here's the link you asked for 👇", buttonLabel: "Get the link" },
  { id: "promote-products", category: "Sell & earn", featured: true, emoji: "🛍️", title: "Promote your products",
    blurb: "Someone comments “BUY” → they get your product page instantly.", keyword: "buy",
    commenter: { handle: "love.it", text: "How do I BUY this?" },
    message: "Here you go! Tap below to shop this 👇", buttonLabel: "Shop now" },
  { id: "discount-code", category: "Sell & earn", featured: true, emoji: "🎁", title: "Send discount codes",
    blurb: "Someone comments “CODE” → they get an exclusive discount.", keyword: "code",
    commenter: { handle: "deal.hunter", text: "Drop the CODE!" },
    message: "Yay! Here's 20% off just for you 🎉 Use it at checkout 👇", buttonLabel: "Claim offer" },
  { id: "share-pricing", category: "Sell & earn", emoji: "💰", title: "Share pricing info",
    blurb: "Someone comments “PRICE” → they get your rates or packages.", keyword: "price",
    commenter: { handle: "curious.client", text: "What's the PRICE?" },
    message: "Here are my packages 💁 Tap below for details 👇", buttonLabel: "View pricing" },
  { id: "affiliate-link", category: "Sell & earn", emoji: "✨", title: "Share affiliate links",
    blurb: "Auto-send your LTK, Amazon or ShopMy link on a keyword.", keyword: "shop",
    commenter: { handle: "shopper.sam", text: "Where's the LINK?" },
    message: "Here's my link! 🛍️ (I may earn a small commission, at no cost to you)", buttonLabel: "Shop now" },

  // ── Capture leads ──
  { id: "lead-magnet", category: "Capture leads", featured: true, emoji: "📩", title: "Deliver a free guide",
    blurb: "Someone comments “FREE” → they get your PDF, checklist or guide.", keyword: "free",
    commenter: { handle: "fitcoach.mike", text: "I need the FREE guide!" },
    message: "Your free guide is ready 🎉 Tap below to grab it 👇", buttonLabel: "Download" },
  { id: "waitlist", category: "Capture leads", emoji: "⭐", title: "Grow your waitlist",
    blurb: "Someone comments “WAITLIST” → they get your signup link.", keyword: "waitlist",
    commenter: { handle: "hyped.hannah", text: "Add me to the WAITLIST!" },
    message: "You're in! Here's the waitlist 👇", buttonLabel: "Join waitlist" },

  // ── Book clients ──
  { id: "booking", category: "Book clients", featured: true, emoji: "📅", title: "Send booking links",
    blurb: "Someone comments “BOOK” → they get your Calendly or booking page.", keyword: "book",
    commenter: { handle: "busy.brand", text: "Can I BOOK a call?" },
    message: "Let's chat! Pick a time that works for you 👇", buttonLabel: "Book now" },
  { id: "portfolio", category: "Book clients", emoji: "🎨", title: "Share your portfolio",
    blurb: "Someone comments “WORK” → they get your portfolio link.", keyword: "work",
    commenter: { handle: "potential.client", text: "Show me your WORK!" },
    message: "Here's my portfolio 👇 Loved working on these!", buttonLabel: "View work" },
  { id: "webinar", category: "Book clients", emoji: "🎥", title: "Promote a webinar",
    blurb: "Someone comments “REGISTER” → they get your signup link.", keyword: "register",
    commenter: { handle: "want.to.learn", text: "I want to REGISTER!" },
    message: "You're in! Register for the session here 👇", buttonLabel: "Register now" },

  // ── Engage audience ──
  { id: "thank-commenters", category: "Engage audience", emoji: "💬", title: "Thank every commenter",
    blurb: "Someone comments anything → they get a warm thank-you DM.", keyword: null,
    commenter: { handle: "happy.fan", text: "Love this! 😍" },
    message: "Thank you so much for the love 🙏 It means the world!", buttonLabel: null },
  { id: "auto-info", category: "Engage audience", emoji: "ℹ️", title: "Auto-reply to questions",
    blurb: "Someone comments “INFO” → they get everything they need.", keyword: "info",
    commenter: { handle: "kate.inquires", text: "Can I get more INFO?" },
    message: "Hey! Here's everything you need to know 👇", buttonLabel: "Learn more" },
];

export const TEMPLATE_CATEGORIES = ["Sell & earn", "Capture leads", "Book clients", "Engage audience"] as const;

export function getTemplate(id: string): AutomationTemplate | undefined {
  return AUTOMATION_TEMPLATES.find((t) => t.id === id);
}

// Turn a template into the builder's pre-filled defaults.
export function templateToDefaults(t: AutomationTemplate): AutomationDefaults {
  return {
    name: t.title,
    keyword_mode: t.keyword ? "contains" : "any",
    keywords: t.keyword ? [t.keyword] : [],
    cards: [
      {
        title: t.message,
        image_url: null,
        buttons: t.buttonLabel ? [{ label: t.buttonLabel, url: "" }] : [],
      },
    ],
  };
}
