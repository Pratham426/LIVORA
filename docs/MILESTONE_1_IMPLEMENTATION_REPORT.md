# LIVORA — Milestone 1 Implementation Report (Security & Pre-Launch Foundations)

**Project Path:** `C:\Users\Pratham\Desktop\LIVORA\livora`  
**Milestone:** Milestone 1 — Security & Pre-Launch Foundations only (per [LIVORA_ACCESS_CONTROL_AUDIT.md](file:///C:/Users/Pratham/Desktop/LIVORA/livora/docs/LIVORA_ACCESS_CONTROL_AUDIT.md))  
**Date:** 2026-11-25  
**Execution Mode:** Code and migration authoring + local static checks only (no SQL executed against Supabase, no production data modified, Milestones 2–8 untouched).

---

## 1. Final Changed & Created Files

| File | Action | Purpose |
| :--- | :--- | :--- |
| [002_security_hardening.sql](file:///C:/Users/Pratham/Desktop/LIVORA/livora/supabase/migrations/002_security_hardening.sql) | **Created** | Security hardening migration: `private` helper schema with minimal `USAGE` grant, `private.has_block_with`, `private.compute_compatibility`, `public.get_discover_candidates`, function `search_path`/caller hardening, `create_match_if_mutual` repair for existing matches, owner-only `user_preferences` RLS, removal of all 4 `WITH CHECK (TRUE)` policies, least-privilege `GRANT`s across all 14 tables, Storage buckets (`avatars`, `listing-photos`) and Storage RLS policies. |
| [middleware.ts](file:///C:/Users/Pratham/Desktop/LIVORA/livora/src/middleware.ts) | **Modified** | Added `"/discover"` to `protectedPaths` so unauthenticated requests redirect to `/auth/login?redirect=/discover`. |
| [discover/page.tsx](file:///C:/Users/Pratham/Desktop/LIVORA/livora/src/app/discover/page.tsx) | **Modified** | Switched from direct cross-user `user_preferences` / `user_blocks` / `profiles` table queries to `supabase.rpc("get_discover_candidates", { p_limit: 25 })`, keeping Discover compatibility scoring and card rendering intact without exposing other users' full preference rows. Also removed unused imports/state and resolved `react-hooks/set-state-in-effect`. |
| [messages/[id]/page.tsx](file:///C:/Users/Pratham/Desktop/LIVORA/livora/src/app/messages/%5Bid%5D/page.tsx) | **Modified** | Preserved/verified on-disk merge: `useMemo(() => createClient(), [])`, `loadConversation` inside `useEffect` with `cancelled` guard (zero ESLint hook errors), and `sendError` handling in `sendMessage()` with draft restoration and dismissible error UI. |
| [MILESTONE_1_IMPLEMENTATION_REPORT.md](file:///C:/Users/Pratham/Desktop/LIVORA/livora/docs/MILESTONE_1_IMPLEMENTATION_REPORT.md) | **Updated** | Updated with preferences privacy architecture, private schema permission fix, storage path audit, function usage review, `page.tsx` conflict verification, and final test results. |

**Confirmed Unmodified:** [001_initial_schema.sql](file:///C:/Users/Pratham/Desktop/LIVORA/livora/supabase/migrations/001_initial_schema.sql) was **not** modified. No subscription, payment, contact-unlock, phone-number, exact-address, city, or free-chat-limit code/schema was added.

---

## 2. Security Corrections & Architecture Details

### 2.1 User Preferences Privacy Architecture (Part 1)
Previously, `user_preferences` allowed direct cross-user `SELECT` via `"Authenticated users can read preferences for matching"` (`USING (TRUE)`), and a candidate-level RLS rule would still expose complete `user_preferences` rows (`move_in_date`, `smoking_preference`, `cleanliness`, `social_lifestyle`, `pets`, `work_from_home`, full `preferred_locations`) to any authenticated user.

**Implemented Solution (Owner-Only `user_preferences` + Scoped Server-Side Scoring):**
1. **Strict Owner-Only RLS on `public.user_preferences`:**
   - Replaced cross-user `SELECT` access with `"Users can read own preferences"` (`TO authenticated USING ((SELECT auth.uid()) = user_id)`).
   - Preserves `onboarding/page.tsx` (`upsert` on `user_id`) and users reading/updating their own preferences while completely blocking PostgREST `SELECT` on other users' `user_preferences` rows.
   - Kept `src/lib/matching.ts` intact (no breaking removals).
2. **Scoped `public.get_discover_candidates(p_limit INTEGER DEFAULT 25)` + `private.compute_compatibility(...)`:**
   - Requires an authenticated, active, onboarded caller (`self_p.is_active = TRUE AND self_p.onboarding_completed = TRUE`); otherwise returns `0` rows.
   - Excludes already-swiped users (`public.swipes`) and bidirectionally blocked users (`public.user_blocks`).
   - Hard-caps result count via `LEAST(GREATEST(COALESCE(p_limit, 25), 1), 25)` (cannot dump all users at once).
   - Computes `compatibility_total` and `compatibility_breakdown` inside `private.compute_compatibility` using the exact same weights and formulas as `src/lib/matching.ts`.
   - Returns **only** public card profile fields plus the 4 minimum preference preview fields actually rendered by `src/app/discover/page.tsx` (`preferred_locations_preview` sliced to `1..2` items, `food_preference`, `sleep_schedule`, `budget_min`, `budget_max`) and computed compatibility scores.
   - **Never exposes** `move_in_date`, `smoking_preference`, `cleanliness`, `social_lifestyle`, `pets`, `work_from_home`, `user_preferences.id`, `created_at`, `updated_at`, or full `preferred_locations`.
   - `REVOKE ALL` from `PUBLIC, anon, authenticated` followed by `GRANT EXECUTE ... TO authenticated` ensures `anon` cannot call it, while `private.compute_compatibility` is uncallable directly by any non-owner role.
3. **Why not a Next.js API route instead?** `.env.local` only configures `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (no `SUPABASE_SERVICE_ROLE_KEY`), so a Next.js route using `supabase/server.ts` runs with the user's JWT and would still be blocked by owner-only `user_preferences` RLS unless backed by a `SECURITY DEFINER` Postgres function.

### 2.2 Private Schema Permissions (Part 2)
- Updated `002_security_hardening.sql` to run:
  ```sql
  CREATE SCHEMA IF NOT EXISTS private;
  REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
  GRANT USAGE ON SCHEMA private TO authenticated;
  ```
- `authenticated` receives **only `USAGE`** (explicitly no `CREATE`, no `ALL`).
- `private.has_block_with(p_other_user_id UUID)` revokes `ALL` from `PUBLIC, anon, authenticated` before granting `EXECUTE` to `authenticated` so RLS policies referencing `private.has_block_with(...)` (`swipes`) continue working cleanly.
- `private.compute_compatibility(...)` revokes `ALL` from `PUBLIC, anon, authenticated` with no `GRANT EXECUTE` to `authenticated` (invoked internally by `SECURITY DEFINER` `public.get_discover_candidates`).

### 2.3 Storage Security & Upload Path Verification (Part 3)
Inspected all storage references across `src/`:
- **Listing Photos ([listings/create/page.tsx](file:///C:/Users/Pratham/Desktop/LIVORA/livora/src/app/listings/create/page.tsx)):**
  - Bucket: `"listing-photos"` (line 101 & 106) — matches `'listing-photos'` in `002_security_hardening.sql` (5 MB limit, `image/jpeg`, `image/png`, `image/webp`).
  - Upload path: `` `${user.id}/${listing.id}/${index}.${ext}` `` (line 99) — first folder segment `(storage.foldername(name))[1]` equals `(SELECT auth.uid())::text`.
  - Options: `{ upsert: true }` (line 102) — supported by `SELECT` + `INSERT` + `UPDATE` (`USING` + `WITH CHECK`) policies on `storage.objects`.
  - URL reading: `getPublicUrl(path)` (lines 105–107) — public read policy `"LIVORA public read media"` on `avatars` and `listing-photos` is intentional for public listing cards and avatars.
- **Avatars:** No avatar upload code or `.from("avatars")` call exists in `src/` yet (`/profile` is scheduled for Milestone 2/8). The `'avatars'` bucket (2 MB limit) and matching `${user.id}/...` folder policies are provisioned consistently.
- **Existing Storage Policies Caveat:** Because Postgres RLS ORs permissive policies on `storage.objects`, `002_security_hardening.sql` includes an explicit pre-apply check comment reminding administrators to verify in Supabase Dashboard -> Storage -> Policies that no legacy permissive policies remain on `storage.objects`.

### 2.4 Function Usage & `create_match_if_mutual()` Audit (Part 4)
Searched all of `src/` and `supabase/` for `is_admin`, `is_conversation_member`, and `create_match_if_mutual`:
- **`is_admin(p_user_id UUID)`:** Used only in `reports` and `admin_roles` RLS policies passing `(SELECT auth.uid())`; no `src/` calls. Signature preserved; caller check `p_user_id = (SELECT auth.uid())` does not break RLS and blocks third-party admin enumeration.
- **`is_conversation_member(p_conv_id UUID, p_user_id UUID)`:** Used only in `conversations`, `conversation_members`, and `messages` RLS policies passing `(SELECT auth.uid())`; `src/app/messages/[id]/page.tsx` checks `conversation_members` directly. Signature preserved; `p_user_id = (SELECT auth.uid())` blocks third-party membership probing.
- **`create_match_if_mutual(p_swiper UUID, p_swiped UUID)`:** Called in `src/app/discover/page.tsx:130` with `{ p_swiper: user.id, p_swiped: candidate.profile.user_id }`. Signature preserved; caller check `p_swiper = (SELECT auth.uid())` matches `user.id`.
  - **Existing-Match Repair Fix:** Previously, when a `matches` row already existed (`ON CONFLICT DO NOTHING` returned `NULL`), `create_match_if_mutual()` returned early without checking `conversations` or `conversation_members`. Updated `create_match_if_mutual()` to track `v_created_new_match`, look up the existing `v_match_id` without returning early, `INSERT ... ON CONFLICT DO NOTHING` on `conversations` and both `conversation_members` rows to heal any missing chat records, and send `notifications` only when `v_created_new_match = TRUE`.

### 2.5 RLS & Least-Privilege `GRANT`s Summary
- Dropped all 4 `WITH CHECK (TRUE)` `INSERT` policies (`matches`, `conversations`, `conversation_members`, `notifications`).
- Hardened `conversation_members` `UPDATE` policy (`USING` + `WITH CHECK` verifying both `user_id` and existing membership) paired with column-level `GRANT UPDATE (last_read_at)` (and `GRANT UPDATE (read)` on `notifications`).
- Added `swipes` `UPDATE` policy (`TO authenticated`) for `.upsert()` conflict handling and enforced `NOT (SELECT private.has_block_with(swiped_id))` on `INSERT`/`UPDATE`.
- Codified `REVOKE ALL` followed by per-table least-privilege `GRANT`s across all 14 `public` tables.

---

## 3. Application Code & `page.tsx` Conflict Resolution (Part 5)

- **`src/app/messages/[id]/page.tsx`:** Read the latest 267-line on-disk file directly and verified all imports (`useState, useEffect, useRef, useMemo`), `loadConversation` inside `useEffect` with `cancelled` flag, Realtime `postgres_changes` subscription, `sendMessage()` `{ error }` check + draft restoration (`setText(content)`) + dismissible `sendError` UI. No overwrite was needed because the merged state was already intact on disk and passed TypeScript and ESLint cleanly.
- **`src/middleware.ts`:** Added `"/discover"` to `protectedPaths`.
- **`src/app/discover/page.tsx`:** Updated `fetchCandidates()` to call `supabase.rpc("get_discover_candidates", { p_limit: 25 })`, separated initial `useEffect` async load from `handleRefresh` to satisfy `react-hooks/set-state-in-effect`, and removed unused `Image`, `Badge`, `userPrefs`, and `calculateCompatibility` client-side preference exposure.

---

## 4. Verification Results (Part 6)

Commands run after the final edit:

1. **TypeScript (`npx tsc --noEmit`):**
   - **Result:** Passed — exit code `0` (`TSC_EXIT:0`), 0 errors.
2. **Targeted ESLint (`npx eslint src/middleware.ts "src/app/messages/[id]/page.tsx" src/app/discover/page.tsx`):**
   - **Result:** Passed — exit code `0` (`TARGET_LINT_EXIT:0`), **0 errors, 0 warnings** across all 3 Milestone 1 application files.

*(Pre-existing ESLint issues noted earlier in untouched files remain outside Milestone 1 scope: `src/components/layout/navbar.tsx:35` and `backup_before_premium_redesign/src/components/layout/navbar.tsx:35`.)*

---

## 5. Remaining Limitations & Pre-Apply Checklist

1. **Migration Not Yet Applied:** `supabase/migrations/002_security_hardening.sql` has not been executed against Supabase. Note that `src/app/discover/page.tsx` now calls `get_discover_candidates(p_limit)`, so `002_security_hardening.sql` must be applied to Supabase before running/testing `/discover`.
2. **Legacy Storage Policies:** Verify in Supabase Dashboard -> Storage -> Policies that no pre-existing permissive policies on `storage.objects` bypass folder-owner checks on `avatars` or `listing-photos`.
3. **Production Env Var:** `NEXT_PUBLIC_SITE_URL` is absent from `.env.local` (intentional for local/LAN testing) and must be configured in production hosting.
4. **Sequential Swipe Exhaustion Note:** `get_discover_candidates` caps each response to at most 25 unseen, unblocked candidates without exposing raw private lifestyle attributes (`move_in_date`, `smoking_preference`, `cleanliness`, `social_lifestyle`, `pets`, `work_from_home`). Adding explicit server-side swipe rate limiting can be layered in future milestones if needed.
5. **Pre-existing Lint Cleanup:** `src/components/layout/navbar.tsx:35` (`react-hooks/set-state-in-effect`) and `eslint.config.mjs` ignoring `backup_before_premium_redesign/**` remain untouched outside Milestone 1.
