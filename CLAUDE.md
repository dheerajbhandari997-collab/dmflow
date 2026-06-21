@AGENTS.md

<!--
NOTE (added by Claude): This product spec describes the TARGET vision ("InstaFlow AI").
The current codebase is "DMFlow" (live at app.douyinshop.in): Next.js 16 + Supabase +
BullMQ/Redis on an OCI VM, doing Instagram comment→DM automation, a visual Flow builder,
analytics, contacts, and an admin panel. Several spec items below need product decisions
or are constrained by Meta's API — see the "Open questions / reconciliation" section at the
bottom before treating any module as approved scope.
-->

# CLAUDE.md — InstaFlow AI

## Project Overview

Build a production-grade SaaS web application called **InstaFlow AI**.

InstaFlow AI is an AI-powered Instagram sales automation platform focused on helping small businesses and agencies convert Instagram comments and DMs into paying customers automatically.

Main goals:

1. Automate Instagram DMs and comment workflows
2. Convert leads into sales
3. Provide competitor intelligence
4. Detect viral reel trends early
5. Deliver analytics and ROI tracking

The product should feel premium, fast, reliable, and scalable.

---

# Core Problem

Instagram businesses receive:

* repetitive DMs like "price?", "available?", "delivery?"
* repetitive comments
* customer queries outside working hours
* many unqualified leads
* no structured CRM pipeline
* poor visibility into competitors

This tool solves all of that.

---

# Target Customers

Primary niche:

* cosmetics sellers
* beauty brands
* boutique stores
* salons
* agencies
* coaches
* small D2C brands

Focus on one niche first: **beauty/cosmetics**.

Reason:

* high DM volume
* repetitive queries
* high margins
* strong Instagram dependency

---

# Product Modules

## Module 1: Instagram Account Connection

Features:

* Connect Instagram Business account
* OAuth login
* Token refresh handling
* Multi-account support
* Agency mode

Store:

* account_id
* username
* follower_count
* niche
* access_token
* refresh_token
* token_expiry

Requirements:

* encrypted tokens
* secure session management
* reconnect flow

---

## Module 2: AI DM Assistant

Main feature.

The AI must:

* read incoming DM
* classify intent
* respond intelligently
* escalate complex issues to humans

Intent classes:

* pricing inquiry
* product inquiry
* shipping inquiry
* refund inquiry
* collaboration inquiry
* support issue
* spam
* abuse

Behavior:

* friendly
* concise
* sales-focused
* human-like
* not robotic

Settings:

* brand tone
* language
* emoji usage
* discount rules
* escalation threshold

Example:
Customer: "Price for lipstick?"

AI:
"Hi! That shade is ₹499. We currently have a 10% offer if you order today 😊"

---

## Module 3: Comment Automation

Trigger actions from comments.

Examples:
Comment:

* price
* interested
* link
* details

Actions:

* auto DM
* auto like comment
* tag CRM lead
* notify admin

Rule engine:
IF comment contains keyword
THEN trigger automation

Support:

* keyword matching
* regex
* multilingual detection

Examples:
price | cost | kitne | rate

---

## Module 4: Lead CRM

Each interaction creates a lead.

Lead fields:

* name
* instagram_handle
* source
* first_contact
* last_contact
* tags
* score
* notes
* stage

Pipeline:

* new
* warm
* interested
* negotiation
* won
* lost

Lead score based on:

* message count
* buying intent
* engagement
* profile quality

Dashboard:

* leads by stage
* conversions
* revenue

---

## Module 5: Product Catalog AI

Store products.

Fields:

* product_name
* price
* stock
* description
* images
* category
* variants

AI uses catalog for answering.

Example:
Customer:
"Is shade 03 available?"

AI checks stock and responds.

Rules:

* never hallucinate stock
* must verify inventory

---

## Module 6: Checkout Flow

Support:

* payment links
* COD
* Shopify integration
* Razorpay integration

Flow:
DM → AI conversation → payment → order

Track:

* initiated checkout
* completed payment
* abandoned cart

Abandoned cart automation:

* reminder after 30 min
* reminder after 24 hr

---

## Module 7: Competitor Intelligence

User enters competitor handles.

Collect:

* follower growth estimate
* posting frequency
* engagement rate
* top reels
* hashtags
* best posting times
* caption structure

Formula:
engagement_rate =
(likes + comments) / followers

Dashboard:

* best competitor
* viral posts
* growth patterns

Alerts:
Notify if competitor goes viral.

Example:
"Competitor reel reached 500k views in 2 hours."

---

## Module 8: Viral Trend Detection

High-value moat feature.

Track:

* trending audio
* viral hooks
* caption patterns
* reel formats

Segment by niche:

* beauty
* fitness
* fashion
* finance
* meme
* local business

Trend score:
score = velocity × growth × usage_rate

Alerts:
"Audio XYZ is exploding in beauty niche."

---

## Module 9: Analytics Dashboard

Show:

* DM volume
* response time
* AI handled %
* human handled %
* sales generated
* ROI
* automation performance
* sentiment

Views:

* daily
* weekly
* monthly

KPIs:

* conversion rate
* close rate
* AOV
* revenue per lead

---

## Module 10: AI Copilot

Generate:

* reel ideas
* hooks
* captions
* scripts
* offers

Input:

* niche
* goal
* audience

Output:

* 10 reel hooks
* 5 CTA ideas
* sales scripts

---

# Killer Features (Differentiators)

## Feature 1: AI Sales Brain

Learns:

* best-performing replies
* best discounts
* best upsell strategies

Optimizes conversion.

---

## Feature 2: Lead Value Prediction

Predict probability of purchase.

Score:
0–100

High score → priority lead

---

## Feature 3: Smart Upselling

Example:
Customer buys lipstick.

AI suggests:

* lip liner
* gloss
* combo pack

Increase AOV.

---

## Feature 4: Human Handoff

AI escalates when:

* angry customer
* refund issue
* complex request
* VIP lead

---

## Feature 5: Voice Note Understanding

Customer sends voice note.

System:

* speech to text
* classify intent
* respond

Huge advantage in India.

---

# AI System Design

Use LLM for:

* classification
* response generation
* summarization
* lead scoring
* trend analysis

Prompt:

SYSTEM:
You are a sales assistant for this brand.

GOALS:

* maximize conversions
* remain helpful
* stay concise

RULES:

* never hallucinate stock
* never promise unavailable products
* escalate if uncertain

---

# Database Schema

Users

* id
* email
* password_hash
* plan
* created_at

Accounts

* id
* user_id
* ig_account_id
* token
* token_expiry

Messages

* id
* account_id
* sender_id
* text
* timestamp
* intent
* ai_response

Leads

* id
* account_id
* handle
* score
* stage
* notes

Competitors

* id
* account_id
* competitor_handle

TrendSignals

* id
* niche
* audio_name
* score
* detected_at

Products

* id
* account_id
* product_name
* price
* stock

Orders

* id
* lead_id
* amount
* status

---

# Pricing

Free:

* 100 DMs/month
* 1 account

Starter:
₹1999/month

* 2000 DMs
* automation
* analytics

Growth:
₹4999/month

* CRM
* competitor tracking
* trends

Agency:
₹14999/month

* 20 accounts
* white label
* advanced analytics

---

# Tech Stack

Frontend:

* Next.js
* TypeScript
* Tailwind

Backend:

* FastAPI or Node.js

Database:

* PostgreSQL
* Redis

Queue:

* Celery / BullMQ

AI:

* Claude API
* OpenAI API

Infra:

* Docker
* AWS/GCP
* CDN
* object storage

---

# Security

Critical:

* encrypted credentials
* rate limiting
* audit logs
* anti-abuse detection
* RBAC permissions

Prevent:

* spam automation
* scraping abuse
* mass DM attacks
* account bans

---

# Engineering Rules

Code quality:

* modular architecture
* test coverage >80%
* strict typing
* reusable components

Performance:

* page load <2 sec
* API response <300 ms

Deployment:

* CI/CD
* staging + production
* monitoring
* error tracking

Build production-grade code only.
No mock implementations unless requested.

---

# MVP Order (Important)

Build only these first:

1. Instagram account connect
2. AI DM assistant
3. Comment automation
4. Product catalog
5. Payment links
6. Analytics dashboard

Ignore competitor intelligence and trend detection until V2.

Goal:
Launch MVP in 4–8 weeks and get first paying customers.

---

# Decisions (locked 2026-06-21)

1. **Branding** — keep **"DMFlow"** live (app.douyinshop.in). "InstaFlow AI" is the internal spec name only; do NOT rebrand the UI.
2. **Tech stack** — KEEP the existing stack: **Next.js 16 + Supabase + BullMQ/Redis on OCI**. No FastAPI/Celery/AWS rewrite. Build all new modules on this.
3. **Dropped (Meta API not permitted)** — Module 7 Competitor Intelligence, Module 8 Viral Trend Detection, and "auto-like comment" (Module 3). Do NOT build these. No scraping.
4. **In-flight work PAUSED** — Supabase self-host migration (~halfway) and Flow execution engine are parked. Resume later. Start InstaFlow MVP modules now.
5. **AI provider** — default to **Claude (Anthropic)**. Needs `ANTHROPIC_API_KEY`.

## Build order (revised, on current stack)
1. ✅ Instagram connect (done)
2. ✅/◐ Comment automation (done; Flow builder UI done, execution paused)
3. ◐ Analytics dashboard (done; extend with AI metrics later)
4. **→ AI DM Assistant (Module 2) — NEXT, the flagship**
5. Product Catalog (Module 5) — grounds the AI's answers
6. Payment links / checkout (Module 6) — needs Razorpay keys
7. Lead CRM (Module 4)

## Still needed from user
* `ANTHROPIC_API_KEY` (for the AI DM assistant)
* Razorpay keys (for checkout; still empty in .env.local)
* Instagram messaging webhook + `instagram_manage_messages` advanced access for live DM auto-reply (another Meta app-review)
