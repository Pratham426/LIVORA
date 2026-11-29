# LIVORA — Access Control, Privacy & Subscription Architecture Audit

**Project Path:** `C:\Users\Pratham\Desktop\LIVORA\livora`  
**Audit Date:** 2026-11-25  
**Scope:** Inspection and architecture documentation only (no code, schema, RLS, environment, or production data changes made)

---

## 1. Current Implementation Status

### 1.1 Codebase & Stack Inventory
Verified from `package.json`, `next.config.ts`, and `src/`:
- **Framework:** Next.js `16.4.6` (App Router, `src/` directory) with React `19.3.0` and TypeScript `^5`
- **Styling & UI:** Tailwind CSS `4.3.3`, Radix UI primitives, Framer Motion, Lucide React
- **Validation:** `react-hook-form` + `zod` (`@hookform/resolvers`)
- **Backend / Auth / Realtime:** Supabase (`@supabase/supabase-js ^2.47.0`, `@supabase/ssr ^0.5.2`)
- **Source Footprint:** 40 application/component/utility files under `src/` (plus `favicon.ico` and `globals.css`) and 1 SQL migration (`supabase/migrations/001_initial_schema.sql`, 547 lines, 14 tables)

### 1.2 Implemented vs. Missing Routes & Features

| Area | Implemented (Verified in `src/`) | Missing / Incomplete |
| :--- | :--- | :--- |
| **Public Pages** | `/` (`src/app/page.tsx`), `/listings` (`src/app/listings/page.tsx`) | `/listings/[id]`, `/terms`, `/privacy` (linked in UI but no route files exist) |
| **Authentication** | `/auth/signup`, `/auth/login`, `/auth/callback`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/logout` | — |
| **User Onboarding & Profile** | `/onboarding` (4-step flow: Intent, Profile, Budget, Lifestyle), `/dashboard` | `/profile` (linked in `Navbar` and `DashboardPage`, no route file), `/profile/[id]` |
| **Discovery & Matching** | `/discover` (client-side compatibility scoring + swiping + `create_match_if_mutual` RPC), `/matches` | Server-side filtering/pagination, swipe rate limits, match unmatch/block UI |
| **Listings Management** | `/listings/create` (form + photo upload to `listing-photos` bucket) | `/listings/manage` (linked from `DashboardPage` & `CreateListingPage`), `/listings/[id]`, `/listings/[id]/edit` |
| **Messaging & Notifications** | `/messages` (conversation list), `/messages/[id]` (Realtime chat, last 100 messages) | Notifications inbox/UI (`notifications` table exists in DB, no UI reads it), message reporting UI |
| **Access Control & Monetization** | None | Subscriptions, plans, credit ledger, mutual contact-unlock workflow, phone/exact-address gating, free chat limits, payment orders/webhooks, PAN-India structured cities |

### 1.3 Environment & Payment SDK Status
- `.env.local` currently defines only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- `NEXT_PUBLIC_SITE_URL` is **not set** in `.env.local` (`src/lib/auth-helpers.ts` falls back to `window.location.origin` in the browser and `http://localhost:3000` on the server; production deployments must configure `NEXT_PUBLIC_SITE_URL`).
- `package.json` contains **zero payment gateway dependencies** (no Razorpay, Stripe, Cashfree, PhonePe, or PayU SDKs) and **zero billing/webhook API routes or Edge Functions**.

### 1.4 Authentication & Route Protection Summary
- **Client Helpers (`src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`):** Both use the anon key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) with cookie-based SSR sessions. No service-role key is referenced in `src/`.
- **Redirect Helpers (`src/lib/auth-helpers.ts`):**
  - `getAuthRedirectUrl(path)` builds absolute redirect URLs using `NEXT_PUBLIC_SITE_URL` (or `NEXT_PUBLIC_APP_URL`), falling back to `window.location.origin` in browser and `http://localhost:3000` locally.
  - `sanitizeRedirectPath(path, fallback)` blocks open redirects, protocol-relative URLs (`//`), backslash tricks (`/\`), and control characters, validating via `new URL(trimmed, "http://localhost")`.
- **Auth Flows:**
  - `signup/page.tsx` sets `emailRedirectTo: getAuthRedirectUrl("/auth/callback")`.
  - `callback/route.ts` exchanges the PKCE `code`, reads `profiles.onboarding_completed`, and redirects to `sanitizeRedirectPath(next, "/dashboard")` or `/onboarding`.
  - `forgot-password/page.tsx` sets `redirectTo: getAuthRedirectUrl("/auth/reset-password")`.
  - `reset-password/page.tsx` verifies `supabase.auth.getSession()` and calls `supabase.auth.updateUser({ password })`.
- **Middleware (`src/middleware.ts`):**
  - Protects `/dashboard`, `/profile`, `/listings/create`, `/matches`, `/messages`, `/onboarding`.
  - Redirects authenticated users away from `/auth/login`, `/auth/signup`, `/auth/forgot-password` to `/dashboard`.
  - **Gap:** `/discover` is **not** in `protectedPaths` in `src/middleware.ts`. An unauthenticated visitor can load `/discover`, where `loadCandidates()` returns early when `!user`, rendering the "You're all caught up" empty state instead of redirecting to login.

---

## 2. Existing Database Tables and Relevant Columns

Source of truth: `supabase/migrations/001_initial_schema.sql` (14 tables).

| Table | Key Columns & Types | Privacy / Sensitivity Classification | Notes |
| :--- | :--- | :--- | :--- |
| `profiles` | `id UUID`, `user_id UUID UNIQUE`, `full_name TEXT NOT NULL`, `avatar_url TEXT`, `age INTEGER`, `occupation TEXT`, `bio TEXT`, `intent user_intent`, `onboarding_completed BOOLEAN`, `is_active BOOLEAN`, `created_at`, `updated_at` | **Public when `is_active = TRUE`**. No `email`, `phone_number`, or `whatsapp_number` column exists. | Auto-created by `handle_new_user()` trigger on `auth.users`. |
| `user_preferences` | `id UUID`, `user_id UUID UNIQUE`, `budget_min INTEGER`, `budget_max INTEGER`, `preferred_locations TEXT[]`, `move_in_date DATE`, `food_preference`, `smoking_preference`, `sleep_schedule`, `cleanliness`, `social_lifestyle`, `pets`, `work_from_home BOOLEAN` | **Authenticated-readable** (`budget_*`, `preferred_locations`, `move_in_date`, lifestyle enums). | Used client-side in `src/lib/matching.ts`. |
| `listings` | `id UUID`, `user_id UUID`, `title TEXT`, `description TEXT`, `rent INTEGER`, `deposit INTEGER`, `location TEXT NOT NULL`, `area TEXT`, `room_type`, `total_occupants INTEGER`, `available_from DATE`, `furnished`, `amenities TEXT[]`, `preferred_food`, `preferred_smoking`, `status listing_status` | **Public when `status = 'active'`**. `location` and `area` are public. **No `exact_address` column exists.** | `listings/create/page.tsx` promises private exact address, but no private column/table exists. |
| `listing_photos` | `id UUID`, `listing_id UUID`, `url TEXT`, `storage_path TEXT`, `"order" INTEGER` | **Public for active listings**. | Depends on `listing-photos` Storage bucket (commented out in migration). |
| `saved_listings` | `id UUID`, `user_id UUID`, `listing_id UUID` | **Owner-only** (`auth.uid() = user_id`). | `UNIQUE(user_id, listing_id)`. |
| `swipes` | `id UUID`, `swiper_id UUID`, `swiped_id UUID`, `direction swipe_direction` | **Swiper-only read** (`auth.uid() = swiper_id`). | `UNIQUE(swiper_id, swiped_id)`, `CHECK (swiper_id != swiped_id)`. |
| `matches` | `id UUID`, `user1_id UUID`, `user2_id UUID`, `created_at` | **Match participants only** (`user1_id` or `user2_id`). | `CONSTRAINT ordered_match CHECK (user1_id < user2_id)`. |
| `conversations` | `id UUID`, `match_id UUID UNIQUE`, `created_at` | **Conversation members only**. | Currently 1:1 tied to `matches(id)` (`match_id NOT NULL UNIQUE`) — **cannot represent listing-inquiry chats without a match**. |
| `conversation_members` | `id UUID`, `conversation_id UUID`, `user_id UUID`, `last_read_at TIMESTAMPTZ` | **Conversation members only**. | No `message_count` or tier-tracking columns. |
| `messages` | `id UUID`, `conversation_id UUID`, `sender_id UUID`, `content TEXT (1..2000)`, `created_at` | **Conversation members only**. | No message quota or rate-limit enforcement. |
| `notifications` | `id UUID`, `user_id UUID`, `type TEXT`, `title TEXT`, `body TEXT`, `data JSONB`, `read BOOLEAN` | **Owner-only read/update**. | Open `INSERT WITH CHECK (TRUE)` policy (security gap). |
| `reports` | `id UUID`, `reporter_id UUID`, `report_type`, `target_user_id`, `target_listing_id`, `target_message_id`, `reason TEXT`, `status report_status`, `admin_note TEXT` | **Reporter + Admin**. | Moderation queue table; no frontend UI yet. |
| `user_blocks` | `id UUID`, `blocker_id UUID`, `blocked_id UUID` | **Blocker-only** (`auth.uid() = blocker_id`). | Checked in `discover/page.tsx` via `.or(...)`, though RLS only lets `blocker_id = auth.uid()` read their own blocks! |
| `admin_roles` | `id UUID`, `user_id UUID UNIQUE`, `role TEXT ('admin'|'moderator')`, `granted_by UUID` | **Admins only** (`is_admin(auth.uid())`). | Used by `is_admin()` helper. |

### Database Functions & Triggers (`001_initial_schema.sql`)
- `update_updated_at()` — trigger updating `updated_at` on `profiles`, `user_preferences`, `listings`, `reports`.
- `handle_new_user()` (`SECURITY DEFINER`) — inserts starter row into `profiles` on `auth.users` insert.
- `create_match_if_mutual(p_swiper UUID, p_swiped UUID)` (`SECURITY DEFINER`) — checks reverse `'like'` swipe, upserts `matches`, creates `conversations`, inserts 2 `conversation_members`, inserts 2 `notifications`. Note: accepts arbitrary `p_swiper` parameter rather than asserting `p_swiper = auth.uid()`.
- `is_admin(p_user_id UUID)` (`SECURITY DEFINER STABLE`) — checks `admin_roles`.
- `is_conversation_member(p_conv_id UUID, p_user_id UUID)` (`SECURITY DEFINER STABLE`) — checks `conversation_members`.

---

## 3. Existing RLS Policies and Security Concerns

Every table in `001_initial_schema.sql` has `ENABLE ROW LEVEL SECURITY`. However, direct inspection reveals several high-severity policy flaws:

### 3.1 Critical `WITH CHECK (TRUE)` Forgery Gaps (4 Tables)
The following `INSERT` policies do not restrict `TO service_role` and use `WITH CHECK (TRUE)`, allowing **any `authenticated` (or even `anon` if granted) client** to bypass `create_match_if_mutual` and forge records directly via PostgREST:
1. **`matches`** (lines 444–446): `"System can insert matches via function" ON matches FOR INSERT WITH CHECK (TRUE);` — any user can create a match with any other user without a mutual swipe.
2. **`conversations`** (lines 455–457): `"System can create conversations" ON conversations FOR INSERT WITH CHECK (TRUE);` — any user can create a conversation linked to an arbitrary `match_id`.
3. **`conversation_members`** (lines 466–468): `"System can manage members" ON conversation_members FOR INSERT WITH CHECK (TRUE);` — any user can add themselves to **any existing conversation** and immediately read all private messages in that conversation via `is_conversation_member(id, auth.uid())`.
4. **`notifications`** (lines 502–504): `"System can insert notifications" ON notifications FOR INSERT WITH CHECK (TRUE);` — any user can spoof arbitrary system notifications into any other user's inbox.

*(Because `create_match_if_mutual` is `SECURITY DEFINER`, it bypasses RLS as the table owner anyway; these `WITH CHECK (TRUE)` policies are unnecessary and dangerous.)*

### 3.2 `create_match_if_mutual` Spoofing Vector
- `create_match_if_mutual(p_swiper UUID, p_swiped UUID)` (lines 265–311) takes `p_swiper` as a client-supplied argument without checking `p_swiper = auth.uid()`. While mutual `swipes` must still exist, a caller could trigger match/notification creation on behalf of another pair of users who mutually liked each other, or probe whether two other users liked each other.

### 3.3 `user_blocks` Asymmetric Visibility Bug
- `user_blocks` policy `"Users can manage own blocks"` uses `USING (auth.uid() = blocker_id)`.
- In `src/app/discover/page.tsx` (lines 58–65), the client queries `.or("blocker_id.eq.${user.id},blocked_id.eq.${user.id}")` expecting to hide both users I blocked and users who blocked me.
- Because RLS restricts SELECT to `blocker_id = auth.uid()`, **if User B blocks User A, User A can still see and swipe on User B** in Discover. Blocking enforcement should occur in a server query or `SECURITY DEFINER` discovery RPC rather than exposing who blocked whom to the blocked user.

### 3.4 Duplicate & Broad Policies on `user_preferences`
- `user_preferences` defines two `SELECT` policies:
  - `"Own preferences are readable"` (`USING (auth.uid() = user_id)`)
  - `"Authenticated users can read preferences for matching"` (`TO authenticated USING (TRUE)`)
- Because permissive RLS policies OR together, any authenticated user can query the entire `user_preferences` table (`budget_min`, `budget_max`, `preferred_locations`, `move_in_date`, `work_from_home`, etc.) for all users, even blocked or un-matched users.

### 3.5 Missing Explicit `GRANT`s & Storage Bucket Setup
- `001_initial_schema.sql` contains no `GRANT` statements (only RLS policies), and `storage.buckets` SQL (lines 540–543) is commented out. Without the `avatars` and `listing-photos` buckets created in Supabase Storage (and their `storage.objects` policies), listing photo upload in `src/app/listings/create/page.tsx` fails silently (`if (!uploadError)` swallows errors).

---

## 4. Private Data Exposure Risks

### 4.1 Current Frontend Queries Use `SELECT *`
Multiple frontend queries use `select("*")` directly against `profiles` and `listings`:
- `src/app/listings/page.tsx` (lines 29–33): `.from("listings").select("*, profiles(full_name, avatar_url, occupation), listing_photos(url, \"order\")")`
- `src/app/discover/page.tsx` (lines 68–70): `.from("profiles").select("*")`
- `src/app/matches/page.tsx` (line 34): `.from("profiles").select("*")`
- `src/app/messages/page.tsx` (line 44): `.from("profiles").select("*")`
- `src/app/messages/[id]/page.tsx` (lines 51, 88, 105): `.from("messages").select("*, profiles(*)")` and `.from("profiles").select("*")`

### 4.2 Why This Creates Immediate Risk for Phone Numbers & Exact Addresses
1. **RLS is row-level, not column-level:** If `phone_number` is added to `profiles`, or `exact_address` is added to `listings`, the existing `"Profiles are publicly readable if active"` and `"Active listings are publicly readable"` policies will return those columns to **every caller** (including unauthenticated `anon` visitors on `/listings`!) whenever `SELECT *` or direct column selection is run.
2. **Exact Address Gap:** `src/app/listings/create/page.tsx` (lines 186–188) explicitly tells hosts: *"Exact address is kept private and only shared after a successful match."* Currently, **no `exact_address` field exists** in either the form or `listings`, while `location` (city) and `area` (locality/neighbourhood) are completely public via `"Active listings are publicly readable"`. If a user types a street address into `area`, it is immediately public to anyone without auth.
3. **Phone Number Gap:** Neither `profiles` nor `user_preferences` stores a phone or WhatsApp number today. Adding it safely requires architectural separation **before** collecting phone numbers.
4. **Additional Exposure Note:** `listings` also publicly exposes `user_id` via `SELECT *` to `anon`, allowing unauthenticated scraping of host `user_id` UUIDs correlated with `profiles`.

### 4.3 Recommended Isolation Pattern (Separate Private Tables)
Instead of adding `phone_number` to `profiles` or `exact_address` to `listings` and relying on brittle frontend column lists or `REVOKE SELECT (col)` workarounds:
- Store `phone_number` / `whatsapp_number` in a dedicated **`user_private_contacts`** table (`user_id PK/UNIQUE`, `phone_number`, `whatsapp_number`, `phone_verified`).
- Store `exact_address` / `landmark` / `house_or_flat_no` in a dedicated **`listing_private_details`** table (`listing_id PK/UNIQUE`, `owner_id`, `exact_address`, `address_instructions`).
- Lock both tables with strict RLS: readable **only** by the owner (`auth.uid() = user_id`) **or** by a user with an active, consented unlock record (`contact_unlocks` / `address_unlocks`).
- Public `SELECT *` queries on `profiles` and `listings` can never accidentally leak private fields.

---

## 5. Missing Database Entities

To satisfy all finalized product decisions without breaking existing tables, the following database entities and schema additions are needed (all in a future migration; **not implemented yet**):

| Entity / Change | Purpose | Core Columns & Constraints |
| :--- | :--- | :--- |
| **`user_private_contacts`** | Store phone/WhatsApp privately (Decision #4) | `user_id UUID PK REFERENCES auth.users(id) ON DELETE CASCADE`, `phone_number TEXT`, `whatsapp_number TEXT`, `phone_verified BOOLEAN DEFAULT FALSE`, `updated_at TIMESTAMPTZ` |
| **`listing_private_details`** | Store exact property address privately (Decision #5) | `listing_id UUID PK REFERENCES listings(id) ON DELETE CASCADE`, `owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `exact_address TEXT NOT NULL`, `landmark TEXT`, `updated_at TIMESTAMPTZ` |
| **`subscription_plans`** (or enum + config) | Catalog of plans & default quotas (Decision #6) | `id TEXT PK` (`'free'`, `'monthly_199'`, `'pass_399'`), `name TEXT`, `price_inr INTEGER`, `duration_days INTEGER`, `unlock_credits INTEGER`, `daily_message_limit INTEGER`, `is_active BOOLEAN` |
| **`subscriptions`** | Active user entitlement & credit balance | `id UUID PK`, `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `plan_id TEXT NOT NULL`, `status TEXT` (`'active'`, `'expired'`, `'cancelled'`, `'superseded'`), `credits_total INTEGER NOT NULL`, `credits_remaining INTEGER NOT NULL CHECK (credits_remaining >= 0)`, `starts_at TIMESTAMPTZ NOT NULL`, `expires_at TIMESTAMPTZ NOT NULL`, `payment_order_id UUID`, `created_at TIMESTAMPTZ` + partial unique index `(user_id) WHERE status = 'active'` |
| **`credit_ledger`** | Immutable audit log of all credit grants/debits/refunds | `id UUID PK`, `user_id UUID NOT NULL`, `subscription_id UUID REFERENCES subscriptions(id)`, `delta INTEGER NOT NULL`, `reason TEXT` (`'plan_purchase'`, `'contact_request_hold'`, `'contact_request_refund'`, `'contact_unlock_consume'`, `'admin_adjustment'`), `reference_id UUID`, `created_at TIMESTAMPTZ` |
| **`contact_requests`** | Mutual consent workflow for phone & optional address share (Decisions #1, #4, #5) | `id UUID PK`, `requester_id UUID NOT NULL`, `target_user_id UUID NOT NULL`, `listing_id UUID REFERENCES listings(id) ON DELETE SET NULL`, `request_type TEXT` (`'contact_only'`, `'contact_and_address'`), `share_address_requested BOOLEAN NOT NULL DEFAULT FALSE`, `status TEXT` (`'pending'`, `'accepted'`, `'rejected'`, `'expired'`, `'cancelled'`), `credit_held BOOLEAN NOT NULL DEFAULT FALSE`, `responded_at TIMESTAMPTZ`, `expires_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ` |
| **`contact_unlocks`** | Materialized mutual grant proving both users consented | `id UUID PK`, `request_id UUID UNIQUE REFERENCES contact_requests(id)`, `user_a_id UUID NOT NULL`, `user_b_id UUID NOT NULL` (`CHECK (user_a_id < user_b_id)`), `listing_id UUID REFERENCES listings(id)`, `phone_unlocked BOOLEAN NOT NULL DEFAULT TRUE`, `address_unlocked BOOLEAN NOT NULL DEFAULT FALSE`, `address_granted_by UUID`, `unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` |
| **`payment_orders`** | Server-created gateway orders before checkout | `id UUID PK`, `user_id UUID NOT NULL`, `plan_id TEXT NOT NULL`, `gateway TEXT NOT NULL` (`'razorpay'`), `gateway_order_id TEXT UNIQUE NOT NULL`, `gateway_payment_id TEXT`, `amount_paise INTEGER NOT NULL`, `currency TEXT NOT NULL DEFAULT 'INR'`, `status TEXT` (`'created'`, `'paid'`, `'failed'`, `'refunded'`), `created_at`, `updated_at` |
| **`payment_webhooks`** | Idempotent webhook event log | `id UUID PK`, `gateway TEXT NOT NULL`, `event_id TEXT UNIQUE NOT NULL`, `event_type TEXT NOT NULL`, `payload JSONB NOT NULL`, `processed BOOLEAN NOT NULL DEFAULT FALSE`, `processed_at TIMESTAMPTZ`, `error_message TEXT`, `received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` |
| **`cities`** | PAN-India canonical city/UT directory (Decision #7) | `id UUID PK`, `name TEXT NOT NULL`, `state_or_ut TEXT NOT NULL`, `slug TEXT UNIQUE NOT NULL`, `tier SMALLINT`, `aliases TEXT[] DEFAULT '{}'`, `is_active BOOLEAN DEFAULT TRUE` |
| **`localities`** (recommended) | Major areas/neighborhoods mapped to `cities.id` | `id UUID PK`, `city_id UUID REFERENCES cities(id) ON DELETE CASCADE`, `name TEXT NOT NULL`, `slug TEXT NOT NULL`, `UNIQUE(city_id, slug)` |
| **Alterations to existing tables** | Link listings/preferences to `cities` & support listing chats | `listings.city_id UUID REFERENCES cities(id)` (keep `location` synced/migrated); `user_preferences.preferred_city_ids UUID[]`; `conversations.listing_id UUID` + relax `match_id NOT NULL` if listing-first chats are allowed |

---

## 6. Recommended Mutual Contact-Unlock Workflow

Product Decisions #1, #4, and #5 require:
- Contact unlocking requires **mutual consent**.
- Phone numbers stay private until mutual unlock succeeds.
- Exact property addresses require **explicit property-owner consent** (separable from phone sharing).

### 6.1 State Machine & Flow
1. **Prerequisite Check:**
   - User A (requester) and User B (target) are authenticated, neither has blocked the other (`user_blocks`), and User B has a saved phone number in `user_private_contacts` (and optionally User A also has a phone number so unlock is truly mutual—recommended rule: require phone verification/entry on both sides before mutual reveal).
   - User A has `credits_remaining >= 1` on an active, unexpired `subscriptions` row.
2. **Step 1 — Request & Atomic Credit Hold (`request_contact_unlock` RPC, `SECURITY DEFINER`):**
   - Validates `auth.uid() = p_requester_id`, checks blocks, checks no duplicate `pending` request or existing `contact_unlocks` row for the pair/listing.
   - Locks User A's active `subscriptions` row (`FOR UPDATE`), decrements `credits_remaining` by `1` immediately (**credit reservation/hold** prevents concurrent request double-spend), and inserts a `credit_ledger` entry (`delta = -1`, `reason = 'contact_request_hold'`).
   - Inserts `contact_requests` row (`status = 'pending'`, `credit_held = TRUE`, `expires_at = NOW() + INTERVAL '7 days'`, `share_address_requested = TRUE/FALSE`).
   - Inserts a `notifications` row for User B.
3. **Step 2 — Consent Decision (`respond_to_contact_request` RPC, `SECURITY DEFINER`):**
   - Only `target_user_id = auth.uid()` can accept or reject a `pending` request.
   - **If Rejected (or Expired/Cancelled):**
     - Sets `contact_requests.status = 'rejected'` (or `'expired'`/`'cancelled'`).
     - **Refunds the held credit** atomically back to User A's subscription (`credits_remaining + 1`, plus `credit_ledger` `delta = +1`, `reason = 'contact_request_refund'`) provided the subscription has not expired (or grants a grace refund). *Note: Refunding on reject/expiry is strongly recommended in India's rental market so paid users are not penalized when hosts ignore or decline requests.*
   - **If Accepted:**
     - Sets `contact_requests.status = 'accepted'`.
     - Explicit owner check for exact address: `p_grant_address` can only be `TRUE` if `auth.uid()` is the `listings.user_id` of the referenced `listing_id` AND User B explicitly toggles "Share exact property address". Accepting phone contact does **not** automatically expose `exact_address` unless `p_grant_address = TRUE`.
     - Upserts `contact_unlocks` (`user_a_id = LEAST(...)`, `user_b_id = GREATEST(...)`, `phone_unlocked = TRUE`, `address_unlocked = p_grant_address`).
     - Notifies User A that contact (and optionally exact address) is unlocked.
4. **Step 3 — Private Data Access via RLS:**
   - `user_private_contacts` SELECT policy permits `auth.uid() = user_id` OR `EXISTS (SELECT 1 FROM contact_unlocks WHERE phone_unlocked = TRUE AND ((user_a_id = auth.uid() AND user_b_id = user_private_contacts.user_id) OR (user_b_id = auth.uid() AND user_a_id = user_private_contacts.user_id)))`.
   - `listing_private_details` SELECT policy permits `auth.uid() = owner_id` OR `EXISTS (SELECT 1 FROM contact_unlocks WHERE listing_id = listing_private_details.listing_id AND address_unlocked = TRUE AND (user_a_id = auth.uid() OR user_b_id = auth.uid()))`.
   - Additionally, property owners can grant exact-address consent later even if phone contact was unlocked first (e.g., via `grant_listing_address_access(p_listing_id, p_recipient_id)`).

---

## 7. Subscription and Credit Architecture

### 7.1 Proposed Tiers (From Product Decision #6 — Proposed Defaults, Not Yet Validated)

| Plan ID | Display Name | Price | Validity | Contact Unlock Credits | In-App Chat Tier |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `free` | Free | ₹0 | Unlimited | `0` credits (cannot initiate contact unlock; can still accept incoming unlocked requests if desired, or browse/match freely) | Limited (see Section 9) |
| `monthly_199` | Monthly Plan | ₹199 | 30 days | `15` credits | Expanded / Unlimited |
| `pass_399` | 7-Day Pass | ₹399 | 7 days | `8` credits | Expanded / Unlimited |

> **Pricing Note for Product Validation:** Under the proposed numbers, the 7-day pass (₹399, 8 credits = ₹49.88/credit) is priced higher with fewer credits than the 30-day monthly plan (₹199, 15 credits = ₹13.27/credit). Before launch, confirm whether ₹199 vs ₹399 pricing/durations/credits are intentionally inverted (e.g., pass vs recurring subscription) or should be rebalanced. The database schema should keep plan prices and credit quotas configurable in `subscription_plans` rather than hardcoding them in SQL functions.

### 7.2 Credit Lifecycle Rules
- **Single Active Subscription Constraint:** Partial unique index `CREATE UNIQUE INDEX idx_one_active_sub_per_user ON subscriptions (user_id) WHERE status = 'active';`. Purchasing a new plan while active either extends/stacks credits or marks the prior subscription `'superseded'` in a single transaction—define rule clearly before coding.
- **No Unchecked Rollover:** When `NOW() > expires_at`, credits from that subscription are no longer spendable (`WHERE status = 'active' AND expires_at > NOW() AND credits_remaining > 0`). A scheduled job or lazy expiry check transitions expired rows to `status = 'expired'`.
- **Server-Only Mutation:** Clients must have `SELECT` only on their own `subscriptions` and `credit_ledger`. All `INSERT`/`UPDATE` privileges on `subscriptions`, `credit_ledger`, `payment_orders`, and `contact_unlocks` are restricted to `service_role` / `SECURITY DEFINER` RPCs.
- **Concurrency Safety:** Credit deductions must use row-level locking (`SELECT ... FROM subscriptions WHERE ... FOR UPDATE`) inside PostgreSQL functions so parallel requests cannot spend the same credit twice.

---

## 8. Payment Verification and Webhook Requirements

### 8.1 Recommended Gateway (Indian Market)
- **Razorpay** (supports UPI Intent/QR, Cards, Netbanking, Wallets in INR; operates via paise integer amounts: `19900` for ₹199, `39900` for ₹399).
- Required environment variables:
  - `RAZORPAY_KEY_ID` (public checkout key — safe for client)
  - `RAZORPAY_KEY_SECRET` (server-only — **never** prefix with `NEXT_PUBLIC_`)
  - `RAZORPAY_WEBHOOK_SECRET` (server-only — **never** prefix with `NEXT_PUBLIC_`)
  - `SUPABASE_SERVICE_ROLE_KEY` (only inside trusted server routes / Edge Functions if not using Edge Function's built-in env)

### 8.2 End-to-End Verification Architecture
1. **Create Order (Server Route / Edge Function):**
   - Authenticated user sends `{ plan_id }` (`'monthly_199'` or `'pass_399'`) — **never accept price/credits from the client**.
   - Server reads canonical `price_inr` from `subscription_plans`, creates Razorpay order (`amount = price_inr * 100`, `currency = "INR"`), and inserts `payment_orders` (`status = 'created'`).
2. **Checkout & Pending Confirmation:**
   - Frontend opens Razorpay Checkout with `order_id`.
   - Frontend callback must **never directly activate a subscription**. At most, it calls a server verification endpoint that verifies the Razorpay HMAC-SHA256 signature (`order_id + "|" + payment_id` with `RAZORPAY_KEY_SECRET`) AND checks order status with Razorpay API, or waits for the webhook.
3. **Webhook Handler (Authoritative Source of Truth):**
   - Must read the **raw request body bytes/text** before JSON parsing to compute HMAC-SHA256 using `RAZORPAY_WEBHOOK_SECRET` (`x-razorpay-signature` header) with constant-time comparison. (A Supabase Edge Function or Next.js Route Handler using `await request.text()` works; ensure Next.js middleware does not mutate or block the webhook route.)
   - Events to handle: `order.paid` / `payment.captured`, `payment.failed`, `refund.processed`.
   - **Idempotency:** Extract unique event identifier (`x-razorpay-event-id` or composite `event + entity.id`). Insert into `payment_webhooks` (`ON CONFLICT (event_id) DO NOTHING`). If already processed, return `200 OK` immediately without granting duplicate credits.
   - On verified payment capture: verify `amount_paise` and `currency == 'INR'` match `payment_orders`, update `payment_orders.status = 'paid'`, create/activate `subscriptions` row, and write `credit_ledger` (`reason = 'plan_purchase'`).

---

## 9. Free Chat Enforcement Requirements

Product Decisions #2 & #3 specify:
- Public browsing of profiles and listings is free.
- Free users receive **limited** in-app chat.

### 9.1 Current State & Gap
- In `src/app/messages/[id]/page.tsx`:
  - Line 91 only caps *display fetch* at `.limit(100)` messages.
  - Line 128 inserts directly into `messages` (`supabase.from("messages").insert(...)`) with **no count check, no quota check, and no error handling** in `sendMessage()` (errors are silently ignored).
- In `001_initial_schema.sql` (lines 482–488), `"Members can send messages"` checks only `auth.uid() = sender_id AND is_conversation_member(conversation_id, auth.uid())`.
- Supabase Realtime listens to `postgres_changes` on `messages`, and inserts go directly from browser to PostgREST—so UI-only checks can be bypassed trivially.

### 9.2 Enforcement Requirements
1. **Define Concrete Free Tier Quota (Product Calibration Required):**
   - Example policy options:
     - *Option A (Per-conversation cap):* Free users can send up to e.g. `10` messages per conversation (allows intro & basic vetting, blocks extended off-platform negotiation without upgrading).
     - *Option B (Daily/Monthly global cap + active conversation cap):* e.g. `3` active conversations or `20` messages/day for free tier, unlimited for active paid plans.
2. **Database-Level Enforcement (Mandatory):**
   - Create `STABLE SECURITY DEFINER` helper `can_send_message(p_user_id UUID, p_conversation_id UUID) RETURNS BOOLEAN`.
   - Checks if user has an active paid `subscriptions` row (`status = 'active' AND expires_at > NOW()`). If yes -> `TRUE`.
   - Otherwise, counts sender's existing messages in `messages` (`WHERE sender_id = p_user_id AND conversation_id = p_conversation_id` and/or `created_at >= NOW() - INTERVAL '24 hours'`) and returns `count < free_limit`.
   - Enforce inside `messages` `INSERT` RLS policy (or `BEFORE INSERT` trigger returning a structured Postgres error code such as `P0001` / custom message `CHAT_LIMIT_REACHED`) so **both direct PostgREST inserts and Realtime clients are blocked server-side**.
3. **Anti-Bypass Guardrails:**
   - Without server-side checks, a free user can attempt to send phone numbers in their first free message. Consider optional lightweight regex warning/filtering or moderation flagging on `messages` if phone sharing in free chat needs deterrence, while keeping legitimate conversation smooth.
4. **Frontend UX (`src/app/messages/[id]/page.tsx`):**
   - Inspect insert error returned by `supabase.from("messages").insert(...)` (currently unchecked), restore unsent draft text on failure, display remaining free messages counter, and render a clear upgrade prompt when quota is reached.

---

## 10. City & Locality Data Requirements (PAN India)

Product Decision #7 mandates **supporting all major Indian cities from day one** (no sequential city rollout).

### 10.1 Current Deficiencies
- `listings.location` (`TEXT NOT NULL`) and `listings.area` (`TEXT`) are unvalidated free-text inputs (`src/app/listings/create/page.tsx` lines 192–198).
- `user_preferences.preferred_locations` (`TEXT[]`) is free-text comma-separated strings (`src/app/onboarding/page.tsx` lines 385–390).
- `src/lib/matching.ts` (`scoreLocation`, lines 51–57) performs substring matching (`bl.includes(l) || l.includes(bl)`), which causes mismatches across spelling variants (`Bengaluru` vs `Bangalore`, `Gurgaon` vs `Gurugram`, `Bombay` vs `Mumbai`, `Trivandrum` vs `Thiruvananthapuram`) and false positives on short strings.
- `src/app/listings/page.tsx` (line 42) filters only `.ilike("location", ...)` and ignores `area`.

### 10.2 Required Data Model & Seed Scope
1. **Canonical `cities` Table:**
   - Include canonical `name`, `state_or_ut`, `slug`, `aliases TEXT[]` (e.g., `['Bangalore']` on `Bengaluru`, `['Gurgaon']` on `Gurugram`, `['Bombay']` on `Mumbai`), and `is_active = TRUE` for all seeded cities from day one.
   - **Minimum Day-One Coverage:** Seed all Tier-1 metros, major Tier-2 IT/education/industrial hubs, and State/UT capitals across India (80–150+ cities covering North, South, East, West, Central, and Northeast India—e.g., Bengaluru, Mumbai, Navi Mumbai, Thane, Pune, Delhi, New Delhi, Noida, Greater Noida, Gurugram, Faridabad, Ghaziabad, Hyderabad, Chennai, Kolkata, Ahmedabad, Gandhinagar, Surat, Vadodara, Jaipur, Chandigarh, Mohali, Panchkula, Lucknow, Kanpur, Indore, Bhopal, Nagpur, Nashik, Kochi, Thiruvananthapuram, Kozhikode, Coimbatore, Madurai, Visakhapatnam, Vijayawada, Bhubaneswar, Patna, Ranchi, Guwahati, Dehradun, Mysuru, Mangaluru, Manipal, Kota, Udaipur, Jodhpur, Raipur, Goa/Panaji, etc.).
2. **Locality Support (`localities` + fallback custom area):**
   - Provide curated localities for high-density rental cities plus a normalized custom `area_text` field so Tier-2/Tier-3 users are never blocked from posting if their neighborhood isn't listed.
3. **Backward-Compatible Schema Integration:**
   - Add `city_id UUID REFERENCES cities(id)` on `listings` and `preferred_city_ids UUID[]` on `user_preferences` while keeping existing `location` / `preferred_locations` columns populated during transition.
   - Update `scoreLocation()` in `src/lib/matching.ts` to match by `city_id` first, then normalized alias/locality.

---

## 11. Ordered Implementation Milestones

Each milestone below lists exact files and database objects to touch when implementation begins.

### Milestone 1 — Security & Pre-Launch Foundations (Critical Blockers)
- **Database (`supabase/migrations/002_security_hardening.sql`):**
  - Drop/replace the 4 `WITH CHECK (TRUE)` INSERT policies on `matches`, `conversations`, `conversation_members`, and `notifications` (restrict inserts to `SECURITY DEFINER` RPCs / `service_role`).
  - Update `create_match_if_mutual` to enforce `p_swiper = auth.uid()` and verify neither user blocked the other.
  - Narrow `user_preferences` SELECT access or move matching into a server-side/RPC query that avoids exposing raw preference rows across blocked/inactive users.
  - Ensure least-privilege `GRANT`s on `public` tables are codified in migrations; create `avatars` and `listing-photos` buckets + Storage RLS policies.
- **Application:**
  - `src/middleware.ts`: add `"/discover"` to `protectedPaths`.
  - `src/app/messages/[id]/page.tsx`: fix ESLint function-before-declaration on `loadConversation()` and add error handling in `sendMessage()`.
  - Deployment env: configure `NEXT_PUBLIC_SITE_URL` for production.

### Milestone 2 — Private Data Isolation (Phone & Exact Address)
- **Database (`003_private_contact_and_address.sql`):**
  - Create `user_private_contacts` and `listing_private_details` with owner-only RLS (unlock check added in Milestone 5).
- **Application:**
  - `src/lib/types.ts`: add `UserPrivateContact` and `ListingPrivateDetails` types.
  - `src/app/listings/create/page.tsx`: add private `exact_address` input + insert into `listing_private_details`.
  - Build missing `/profile` page (`src/app/profile/page.tsx`) with private phone/WhatsApp entry saved to `user_private_contacts`.

### Milestone 3 — PAN-India City & Locality Catalog
- **Database (`004_pan_india_cities.sql`):**
  - Create `cities` (and optional `localities`) tables + public read RLS + day-one PAN-India seed data (80–150+ cities with aliases).
  - Add `city_id` to `listings` and `preferred_city_ids` to `user_preferences`; backfill existing rows.
- **Application:**
  - `src/components/listings/listing-filters.tsx`, `src/app/listings/page.tsx`, `src/app/listings/create/page.tsx`, `src/app/onboarding/page.tsx`: searchable city selector (supporting aliases like Bangalore/Bengaluru).
  - `src/lib/matching.ts`: city-ID + alias-aware `scoreLocation()`.

### Milestone 4 — Subscriptions, Plans & Atomic Credit Ledger
- **Database (`005_subscriptions_and_credits.sql`):**
  - Create `subscription_plans`, `subscriptions`, `credit_ledger`, `payment_orders`, `payment_webhooks`.
  - Seed `'free'`, `'monthly_199'`, `'pass_399'` plans in `subscription_plans`.
  - Add RLS policies (users read own `subscriptions`, `credit_ledger`, `payment_orders`; no direct client writes).
- **Application:**
  - `src/lib/types.ts`: subscription & credit types.
  - `src/app/dashboard/page.tsx` and `src/components/layout/navbar.tsx`: show active plan & credit badge.

### Milestone 5 — Mutual Contact-Unlock Workflow
- **Database (`006_contact_unlock_workflow.sql`):**
  - Create `contact_requests` and `contact_unlocks`.
  - Create `SECURITY DEFINER` RPCs: `request_contact_unlock(...)`, `respond_to_contact_request(...)`, `grant_listing_address_access(...)`, and expiry/refund helper.
  - Update `user_private_contacts` and `listing_private_details` RLS policies to allow `SELECT` when a valid `contact_unlocks` record exists.
  - Relax `conversations` if listing-inquiry chats before swipe-match are supported, or keep match + request notifications cleanly linked.
- **Application:**
  - Build `/listings/[id]`, `/profile/[id]`, `/notifications` (or notification drawer in `Navbar`) with "Request Contact", "Accept / Reject", and "Share Exact Address" controls.

### Milestone 6 — Payment Gateway Integration (Razorpay + Webhooks)
- **Dependencies & Env:** Install Razorpay server SDK (`razorpay`), configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- **Backend Endpoints:**
  - `src/app/api/payments/create-order/route.ts` (authenticated order creation).
  - `src/app/api/payments/verify/route.ts` (signature check + status sync fallback).
  - `supabase/functions/razorpay-webhook/index.ts` or `src/app/api/webhooks/razorpay/route.ts` (raw-body HMAC verification, `payment_webhooks` idempotency, atomic `subscriptions` + `credit_ledger` activation).
- **Application:** Pricing & checkout page (`src/app/pricing/page.tsx` or modal from `/dashboard` and `/messages/[id]`).

### Milestone 7 — Free Tier Chat Enforcement
- **Database (`007_free_chat_limits.sql`):**
  - Create `can_send_message(p_user_id, p_conversation_id)` `SECURITY DEFINER` helper and attach it to `messages` INSERT RLS policy (or trigger).
- **Application:**
  - `src/app/messages/[id]/page.tsx`: display remaining free messages, handle RLS/trigger limit errors gracefully, preserve unsent message input, and show upgrade CTA.

### Milestone 8 — Remaining Core MVP Pages
- **Application:**
  - `src/app/listings/manage/page.tsx`, `src/app/listings/[id]/page.tsx`, `src/app/listings/[id]/edit/page.tsx`.
  - `src/app/terms/page.tsx`, `src/app/privacy/page.tsx`.

---

## 12. Testing and Acceptance Criteria

| Area | Verification Test & Expected Result |
| :--- | :--- |
| **RLS Forgery Prevention** | Authenticated User A tries `supabase.from('matches').insert(...)`, `conversations.insert(...)`, `conversation_members.insert(...)`, `notifications.insert(...)` directly -> all fail with `42501` / RLS violation. |
| **Private Data Isolation** | `anon` and non-unlocked authenticated User B call `select('*')` on `profiles`, `listings`, `user_private_contacts`, and `listing_private_details` -> `user_private_contacts` and `listing_private_details` return `0` rows; `profiles` and `listings` contain no phone or exact address columns. |
| **Mutual Consent & Address Separation** | User A requests contact for User B's listing; before acceptance, neither phone nor exact address is readable. User B accepts phone unlock with `grant_address = false` -> both see phones, `listing_private_details` still returns `0` rows. Only after owner explicitly sets `address_unlocked = true` can User A read `exact_address`. |
| **Atomic Credit Spend & Refund** | User with `1` credit fires two concurrent `request_contact_unlock` RPC calls -> exactly `1` succeeds (`credits_remaining = 0`) and `1` fails with insufficient credits. Rejecting the pending request refunds `credits_remaining` back to `1` and writes a balancing `credit_ledger` entry. |
| **Payment Idempotency** | Replay the same `payment.captured` webhook payload twice with valid `x-razorpay-signature` -> second call returns `200`, `subscriptions` is created once, and `credits_remaining` is credited once. Tampered signature or mismatched amount returns `400`/`401`. |
| **Free Chat Limit** | Free-tier user sends messages `1..N` successfully; message `N+1` is rejected by DB RLS/trigger (even via raw Supabase JS / curl POST to `/rest/v1/messages`). After upgrading to an active paid plan, message `N+1` succeeds. |
| **PAN-India Search** | Creating listings in Tier-1 and Tier-2/3 cities (e.g., Bengaluru, Indore, Guwahati, Kochi) and filtering via alias (`Bangalore` -> matches `Bengaluru`) returns accurate results without exact address leakage. |
| **Auth & Route Protection** | Unauthenticated `GET /discover` redirects to `/auth/login?redirect=/discover`. `auth/callback?next=//evil.com` redirects safely to `/dashboard` (or `/onboarding`). |

---

## 13. Summary of Findings and Highest-Priority Risks

1. **Public `SELECT *` + Missing Private Tables (High Risk):** Currently no `phone_number` or `exact_address` columns exist, so none are leaking today—but adding them directly to `profiles` or `listings` would immediately expose them via existing `SELECT *` queries and public/authenticated RLS policies. Separate `user_private_contacts` and `listing_private_details` tables are mandatory before collecting those fields.
2. **Four `WITH CHECK (TRUE)` RLS Policies (High Risk):** `matches`, `conversations`, `conversation_members`, and `notifications` allow any authenticated user to insert rows directly—including joining another user's private conversation (`conversation_members`) and reading their messages.
3. **Missing Storage Buckets & Env Config (Operational Blocker):** `avatars` and `listing-photos` buckets are commented out in `001_initial_schema.sql` (causing silent photo upload failures), and `NEXT_PUBLIC_SITE_URL` is absent from `.env.local` (required for production auth email redirects).
4. **Zero Monetization / Quota / Consent Infrastructure:** No subscription, credit ledger, Razorpay webhook, contact-request, or free-chat enforcement mechanism exists yet.
5. **Unstructured City Strings & Missing Core Routes:** Free-text `location` / `preferred_locations` breaks PAN-India matching across city aliases, `/discover` lacks middleware protection, and linked pages (`/listings/[id]`, `/listings/manage`, `/profile`, `/terms`, `/privacy`) are not yet implemented.
