-- =====================================================================
-- LIVORA SECURITY HARDENING MIGRATION (MILESTONE 1)
-- Do NOT modify 001_initial_schema.sql.
-- Review carefully before applying via Supabase SQL Editor or CLI.
-- =====================================================================

-- ─── 1. Private Schema & Internal Security Helpers ────────────────────────────
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;

-- Checks whether a bidirectional block exists between the current authenticated
-- user and another user. Accepts only the target user ID so callers cannot
-- probe blocks between two unrelated users.
CREATE OR REPLACE FUNCTION private.has_block_with(p_other_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL OR p_other_user_id IS NULL THEN FALSE
    ELSE EXISTS (
      SELECT 1
      FROM public.user_blocks
      WHERE (blocker_id = (SELECT auth.uid()) AND blocked_id = p_other_user_id)
         OR (blocker_id = p_other_user_id AND blocked_id = (SELECT auth.uid()))
    )
  END;
$$;

REVOKE ALL ON FUNCTION private.has_block_with(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.has_block_with(UUID) TO authenticated;

-- Internal compatibility scoring helper used exclusively by
-- public.get_discover_candidates(). Never exposed as an RPC endpoint.
CREATE OR REPLACE FUNCTION private.compute_compatibility(
  a public.user_preferences,
  b public.user_preferences
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_budget NUMERIC := 0.5;
  v_location NUMERIC := 0.5;
  v_food NUMERIC := 0.75;
  v_smoking NUMERIC := 0.75;
  v_move_in NUMERIC := 0.5;
  v_lifestyle NUMERIC := 0.5;
  v_a_min INTEGER;
  v_b_min INTEGER;
  v_eff_a_max INTEGER;
  v_eff_b_max INTEGER;
  v_overlap_min INTEGER;
  v_overlap_max INTEGER;
  v_range INTEGER;
  v_diff_days INTEGER;
  v_life_score NUMERIC := 0;
  v_life_factors INTEGER := 0;
  v_clean_a INTEGER;
  v_clean_b INTEGER;
  v_total INTEGER;
BEGIN
  -- 1. Budget (weight 0.25)
  IF COALESCE(a.budget_min, 0) = 0 AND COALESCE(a.budget_max, 0) = 0
     AND COALESCE(b.budget_min, 0) = 0 AND COALESCE(b.budget_max, 0) = 0 THEN
    v_budget := 0.5;
  ELSE
    v_a_min := COALESCE(a.budget_min, 0);
    v_b_min := COALESCE(b.budget_min, 0);
    v_overlap_min := GREATEST(v_a_min, v_b_min);

    IF a.budget_max IS NULL AND b.budget_max IS NULL THEN
      v_budget := 1.0;
    ELSE
      v_eff_a_max := COALESCE(a.budget_max, b.budget_max);
      v_eff_b_max := COALESCE(b.budget_max, a.budget_max);
      v_overlap_max := LEAST(v_eff_a_max, v_eff_b_max);
      IF v_overlap_min <= v_overlap_max THEN
        v_budget := 1.0;
      ELSE
        v_range := GREATEST(v_eff_a_max, v_eff_b_max) - LEAST(v_a_min, v_b_min);
        IF v_range <= 0 THEN
          v_budget := 0.0;
        ELSE
          v_budget := GREATEST(0.0, 1.0 - (v_overlap_min - v_overlap_max)::NUMERIC / v_range::NUMERIC);
        END IF;
      END IF;
    END IF;
  END IF;

  -- 2. Location (weight 0.20)
  IF COALESCE(array_length(a.preferred_locations, 1), 0) = 0
     OR COALESCE(array_length(b.preferred_locations, 1), 0) = 0 THEN
    v_location := 0.5;
  ELSIF EXISTS (
    SELECT 1
    FROM unnest(a.preferred_locations) AS al(val)
    CROSS JOIN unnest(b.preferred_locations) AS bl(val)
    WHERE NULLIF(btrim(al.val), '') IS NOT NULL
      AND NULLIF(btrim(bl.val), '') IS NOT NULL
      AND (
        strpos(lower(btrim(bl.val)), lower(btrim(al.val))) > 0
        OR strpos(lower(btrim(al.val)), lower(btrim(bl.val))) > 0
      )
  ) THEN
    v_location := 1.0;
  ELSE
    v_location := 0.0;
  END IF;

  -- 3. Food (weight 0.15)
  IF a.food_preference::TEXT = 'no_preference' OR b.food_preference::TEXT = 'no_preference' THEN
    v_food := 0.75;
  ELSIF a.food_preference = b.food_preference THEN
    v_food := 1.0;
  ELSIF (a.food_preference::TEXT = 'vegetarian' AND b.food_preference::TEXT = 'vegan')
     OR (a.food_preference::TEXT = 'vegan' AND b.food_preference::TEXT = 'vegetarian') THEN
    v_food := 0.75;
  ELSE
    v_food := 0.25;
  END IF;

  -- 4. Smoking (weight 0.15)
  IF a.smoking_preference::TEXT = 'no_preference' OR b.smoking_preference::TEXT = 'no_preference' THEN
    v_smoking := 0.75;
  ELSIF a.smoking_preference = b.smoking_preference THEN
    v_smoking := 1.0;
  ELSIF (a.smoking_preference::TEXT = 'non_smoker' AND b.smoking_preference::TEXT = 'smoker')
     OR (a.smoking_preference::TEXT = 'smoker' AND b.smoking_preference::TEXT = 'non_smoker') THEN
    v_smoking := 0.0;
  ELSE
    v_smoking := 0.5;
  END IF;

  -- 5. Move-in date (weight 0.10)
  IF a.move_in_date IS NULL OR b.move_in_date IS NULL THEN
    v_move_in := 0.5;
  ELSE
    v_diff_days := ABS(a.move_in_date - b.move_in_date);
    IF v_diff_days <= 7 THEN v_move_in := 1.0;
    ELSIF v_diff_days <= 30 THEN v_move_in := 0.75;
    ELSIF v_diff_days <= 60 THEN v_move_in := 0.5;
    ELSIF v_diff_days <= 90 THEN v_move_in := 0.25;
    ELSE v_move_in := 0.0;
    END IF;
  END IF;

  -- 6. Lifestyle (weight 0.15)
  IF a.sleep_schedule IS NOT NULL AND b.sleep_schedule IS NOT NULL THEN
    v_life_factors := v_life_factors + 1;
    IF a.sleep_schedule = b.sleep_schedule THEN
      v_life_score := v_life_score + 1.0;
    ELSIF a.sleep_schedule::TEXT = 'flexible' OR b.sleep_schedule::TEXT = 'flexible' THEN
      v_life_score := v_life_score + 0.75;
    ELSE
      v_life_score := v_life_score + 0.25;
    END IF;
  END IF;

  IF a.cleanliness IS NOT NULL AND b.cleanliness IS NOT NULL THEN
    v_life_factors := v_life_factors + 1;
    v_clean_a := CASE a.cleanliness::TEXT
      WHEN 'relaxed' THEN 0
      WHEN 'moderate' THEN 1
      WHEN 'clean' THEN 2
      WHEN 'very_clean' THEN 3
      ELSE 1
    END;
    v_clean_b := CASE b.cleanliness::TEXT
      WHEN 'relaxed' THEN 0
      WHEN 'moderate' THEN 1
      WHEN 'clean' THEN 2
      WHEN 'very_clean' THEN 3
      ELSE 1
    END;
    v_life_score := v_life_score + CASE ABS(v_clean_a - v_clean_b)
      WHEN 0 THEN 1.0
      WHEN 1 THEN 0.75
      WHEN 2 THEN 0.5
      ELSE 0.0
    END;
  END IF;

  IF a.social_lifestyle IS NOT NULL AND b.social_lifestyle IS NOT NULL THEN
    v_life_factors := v_life_factors + 1;
    IF a.social_lifestyle = b.social_lifestyle THEN
      v_life_score := v_life_score + 1.0;
    ELSIF a.social_lifestyle::TEXT = 'moderate' OR b.social_lifestyle::TEXT = 'moderate' THEN
      v_life_score := v_life_score + 0.75;
    ELSE
      v_life_score := v_life_score + 0.5;
    END IF;
  END IF;

  IF a.pets IS NOT NULL AND b.pets IS NOT NULL THEN
    v_life_factors := v_life_factors + 1;
    IF (a.pets::TEXT = 'no_pets' AND b.pets::TEXT = 'has_pets')
       OR (a.pets::TEXT = 'has_pets' AND b.pets::TEXT = 'no_pets') THEN
      v_life_score := v_life_score + 0.25;
    ELSIF a.pets = b.pets THEN
      v_life_score := v_life_score + 1.0;
    ELSE
      v_life_score := v_life_score + 0.75;
    END IF;
  END IF;

  v_lifestyle := CASE
    WHEN v_life_factors = 0 THEN 0.5
    ELSE v_life_score / v_life_factors::NUMERIC
  END;

  v_total := LEAST(
    ROUND(
      (v_budget * 0.25 + v_location * 0.20 + v_food * 0.15 + v_smoking * 0.15 + v_move_in * 0.10 + v_lifestyle * 0.15) * 100
    )::INTEGER,
    100
  );

  RETURN jsonb_build_object(
    'total', v_total,
    'breakdown', jsonb_build_object(
      'budget', ROUND(v_budget, 4),
      'location', ROUND(v_location, 4),
      'food', ROUND(v_food, 4),
      'smoking', ROUND(v_smoking, 4),
      'moveInDate', ROUND(v_move_in, 4),
      'lifestyle', ROUND(v_lifestyle, 4)
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION private.compute_compatibility(public.user_preferences, public.user_preferences) FROM PUBLIC, anon, authenticated;

-- ─── 2. Harden Existing Public Functions ──────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.update_updated_at() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, onboarding_completed)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    FALSE
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Restrict is_admin so callers can only check their own admin status.
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT (
    p_user_id IS NOT NULL
    AND p_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.admin_roles
      WHERE user_id = p_user_id
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;

-- Restrict is_conversation_member so callers can only verify their own membership.
CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conv_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT (
    p_user_id IS NOT NULL
    AND p_user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.conversation_members
      WHERE conversation_id = p_conv_id
        AND user_id = p_user_id
    )
  );
$$;

REVOKE ALL ON FUNCTION public.is_conversation_member(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(UUID, UUID) TO authenticated;

-- Harden mutual match RPC:
-- 1. Enforce p_swiper = auth.uid() (prevent spoofing).
-- 2. Prevent self-matches and blocked-pair matches.
-- 3. Verify BOTH users have an explicit 'like' swipe.
-- 4. Repair missing conversations or conversation_members if a match already exists,
--    while only sending notifications on newly created matches.
CREATE OR REPLACE FUNCTION public.create_match_if_mutual(p_swiper UUID, p_swiped UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := (SELECT auth.uid());
  v_match_id UUID;
  v_conv_id UUID;
  v_user1 UUID;
  v_user2 UUID;
  v_created_new_match BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL OR p_swiper IS DISTINCT FROM v_caller_id THEN
    RAISE EXCEPTION 'Unauthorized: p_swiper must match the authenticated user'
      USING ERRCODE = '42501';
  END IF;

  IF p_swiped IS NULL OR p_swiper = p_swiped THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.user_blocks
    WHERE (blocker_id = p_swiper AND blocked_id = p_swiped)
       OR (blocker_id = p_swiped AND blocked_id = p_swiper)
  ) THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.swipes
    WHERE swiper_id = p_swiper AND swiped_id = p_swiped AND direction = 'like'
  ) OR NOT EXISTS (
    SELECT 1
    FROM public.swipes
    WHERE swiper_id = p_swiped AND swiped_id = p_swiper AND direction = 'like'
  ) THEN
    RETURN NULL;
  END IF;

  v_user1 := LEAST(p_swiper, p_swiped);
  v_user2 := GREATEST(p_swiper, p_swiped);

  INSERT INTO public.matches (user1_id, user2_id)
  VALUES (v_user1, v_user2)
  ON CONFLICT (user1_id, user2_id) DO NOTHING
  RETURNING id INTO v_match_id;

  IF v_match_id IS NOT NULL THEN
    v_created_new_match := TRUE;
  ELSE
    SELECT id INTO v_match_id
    FROM public.matches
    WHERE user1_id = v_user1 AND user2_id = v_user2;
  END IF;

  INSERT INTO public.conversations (match_id)
  VALUES (v_match_id)
  ON CONFLICT (match_id) DO NOTHING
  RETURNING id INTO v_conv_id;

  IF v_conv_id IS NULL THEN
    SELECT id INTO v_conv_id
    FROM public.conversations
    WHERE match_id = v_match_id;
  END IF;

  INSERT INTO public.conversation_members (conversation_id, user_id)
  VALUES
    (v_conv_id, p_swiper),
    (v_conv_id, p_swiped)
  ON CONFLICT (conversation_id, user_id) DO NOTHING;

  IF v_created_new_match THEN
    INSERT INTO public.notifications (user_id, type, title, body)
    VALUES
      (p_swiper, 'match', 'You have a new match!', 'You and someone both liked each other.'),
      (p_swiped, 'match', 'You have a new match!', 'You and someone both liked each other.');
  END IF;

  RETURN v_match_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_match_if_mutual(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_match_if_mutual(UUID, UUID) TO authenticated;

-- Scoped Discover RPC:
-- Replaces cross-user SELECT on public.user_preferences.
-- Requires an active, onboarded authenticated caller, excludes already-swiped
-- and bidirectionally blocked users, caps rows at 1..25, computes compatibility
-- server-side, and omits private lifestyle fields (move_in_date, smoking,
-- cleanliness, social_lifestyle, pets, work_from_home, full preferred_locations).
CREATE OR REPLACE FUNCTION public.get_discover_candidates(p_limit INTEGER DEFAULT 25)
RETURNS TABLE (
  profile_id UUID,
  user_id UUID,
  full_name TEXT,
  avatar_url TEXT,
  age INTEGER,
  occupation TEXT,
  bio TEXT,
  intent public.user_intent,
  profile_created_at TIMESTAMPTZ,
  profile_updated_at TIMESTAMPTZ,
  has_preferences BOOLEAN,
  preferred_locations_preview TEXT[],
  food_preference TEXT,
  sleep_schedule TEXT,
  budget_min INTEGER,
  budget_max INTEGER,
  compatibility_total INTEGER,
  compatibility_breakdown JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := (SELECT auth.uid());
  v_safe_limit INTEGER := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 25);
  v_my_prefs public.user_preferences%ROWTYPE;
  v_has_my_prefs BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required'
      USING ERRCODE = '42501';
  END IF;

  -- Only active, onboarded users may browse Discover candidates.
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles self_p
    WHERE self_p.user_id = v_caller_id
      AND self_p.is_active = TRUE
      AND self_p.onboarding_completed = TRUE
  ) THEN
    RETURN;
  END IF;

  SELECT * INTO v_my_prefs
  FROM public.user_preferences up_self
  WHERE up_self.user_id = v_caller_id;

  v_has_my_prefs := FOUND;

  RETURN QUERY
  WITH scored AS (
    SELECT
      p.id AS profile_id,
      p.user_id,
      p.full_name,
      p.avatar_url,
      p.age,
      p.occupation,
      p.bio,
      p.intent,
      p.created_at AS profile_created_at,
      p.updated_at AS profile_updated_at,
      (up.id IS NOT NULL) AS has_preferences,
      CASE
        WHEN up.id IS NOT NULL AND COALESCE(array_length(up.preferred_locations, 1), 0) > 0
          THEN up.preferred_locations[1:2]
        ELSE '{}'::TEXT[]
      END AS preferred_locations_preview,
      CASE WHEN up.id IS NOT NULL THEN up.food_preference::TEXT ELSE NULL END AS food_preference,
      CASE WHEN up.id IS NOT NULL THEN up.sleep_schedule::TEXT ELSE NULL END AS sleep_schedule,
      CASE WHEN up.id IS NOT NULL THEN up.budget_min ELSE NULL END AS budget_min,
      CASE WHEN up.id IS NOT NULL THEN up.budget_max ELSE NULL END AS budget_max,
      CASE
        WHEN v_has_my_prefs AND up.id IS NOT NULL
          THEN private.compute_compatibility(v_my_prefs, up)
        ELSE jsonb_build_object('total', 0, 'breakdown', '{}'::JSONB)
      END AS score_obj
    FROM public.profiles p
    LEFT JOIN public.user_preferences up
      ON up.user_id = p.user_id
    WHERE p.is_active = TRUE
      AND p.onboarding_completed = TRUE
      AND p.user_id <> v_caller_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.swipes s
        WHERE s.swiper_id = v_caller_id
          AND s.swiped_id = p.user_id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.user_blocks b
        WHERE (b.blocker_id = v_caller_id AND b.blocked_id = p.user_id)
           OR (b.blocker_id = p.user_id AND b.blocked_id = v_caller_id)
      )
    LIMIT 100
  )
  SELECT
    s.profile_id,
    s.user_id,
    s.full_name,
    s.avatar_url,
    s.age,
    s.occupation,
    s.bio,
    s.intent,
    s.profile_created_at,
    s.profile_updated_at,
    s.has_preferences,
    s.preferred_locations_preview,
    s.food_preference,
    s.sleep_schedule,
    s.budget_min,
    s.budget_max,
    COALESCE((s.score_obj->>'total')::INTEGER, 0) AS compatibility_total,
    COALESCE(s.score_obj->'breakdown', '{}'::JSONB) AS compatibility_breakdown
  FROM scored s
  ORDER BY COALESCE((s.score_obj->>'total')::INTEGER, 0) DESC, s.profile_created_at DESC
  LIMIT v_safe_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_discover_candidates(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_discover_candidates(INTEGER) TO authenticated;

-- ─── 3. Remove Dangerous WITH CHECK (TRUE) Policies & Harden All RLS ──────────

-- Matches: remove open INSERT policy; only SECURITY DEFINER / service_role may insert
DROP POLICY IF EXISTS "System can insert matches via function" ON public.matches;
DROP POLICY IF EXISTS "Users can see their own matches" ON public.matches;

CREATE POLICY "Users can see their own matches"
  ON public.matches FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user1_id OR (SELECT auth.uid()) = user2_id);

-- Conversations: remove open INSERT policy; members may only SELECT
DROP POLICY IF EXISTS "System can create conversations" ON public.conversations;
DROP POLICY IF EXISTS "Members can read their conversations" ON public.conversations;

CREATE POLICY "Members can read their conversations"
  ON public.conversations FOR SELECT
  TO authenticated
  USING ((SELECT public.is_conversation_member(id, (SELECT auth.uid()))));

-- Conversation Members: remove open INSERT policy; restrict UPDATE to own membership
DROP POLICY IF EXISTS "System can manage members" ON public.conversation_members;
DROP POLICY IF EXISTS "Members can read conversation membership" ON public.conversation_members;
DROP POLICY IF EXISTS "Users can update own read status" ON public.conversation_members;

CREATE POLICY "Members can read conversation membership"
  ON public.conversation_members FOR SELECT
  TO authenticated
  USING ((SELECT public.is_conversation_member(conversation_id, (SELECT auth.uid()))));

CREATE POLICY "Users can update own read status"
  ON public.conversation_members FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND (SELECT public.is_conversation_member(conversation_id, (SELECT auth.uid())))
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (SELECT public.is_conversation_member(conversation_id, (SELECT auth.uid())))
  );

-- Messages: tighten with TO authenticated and (select auth.uid()) initPlan caching
DROP POLICY IF EXISTS "Members can read messages" ON public.messages;
DROP POLICY IF EXISTS "Members can send messages" ON public.messages;

CREATE POLICY "Members can read messages"
  ON public.messages FOR SELECT
  TO authenticated
  USING ((SELECT public.is_conversation_member(conversation_id, (SELECT auth.uid()))));

CREATE POLICY "Members can send messages"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = sender_id
    AND (SELECT public.is_conversation_member(conversation_id, (SELECT auth.uid())))
  );

-- Notifications: remove open INSERT policy; users can only read/mark-read their own
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can read own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;

CREATE POLICY "Users can read own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Profiles: keep active profiles publicly readable for listing attribution,
-- allow authenticated users to always read their own profile regardless of is_active
DROP POLICY IF EXISTS "Profiles are publicly readable if active" ON public.profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

CREATE POLICY "Profiles are publicly readable if active"
  ON public.profiles FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- User Preferences: strict owner-only access.
-- Other users can never SELECT another user's public.user_preferences rows
-- directly; Discover matching runs via public.get_discover_candidates().
DROP POLICY IF EXISTS "Own preferences are readable" ON public.user_preferences;
DROP POLICY IF EXISTS "Authenticated users can read preferences for matching" ON public.user_preferences;
DROP POLICY IF EXISTS "Users can read own or eligible matching preferences" ON public.user_preferences;
DROP POLICY IF EXISTS "Users can read own preferences" ON public.user_preferences;
DROP POLICY IF EXISTS "Users can upsert own preferences" ON public.user_preferences;
DROP POLICY IF EXISTS "Users can update own preferences" ON public.user_preferences;

CREATE POLICY "Users can read own preferences"
  ON public.user_preferences FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can upsert own preferences"
  ON public.user_preferences FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own preferences"
  ON public.user_preferences FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Listings: preserve public read of active listings; tighten owner policies
DROP POLICY IF EXISTS "Active listings are publicly readable" ON public.listings;
DROP POLICY IF EXISTS "Users can read own listings" ON public.listings;
DROP POLICY IF EXISTS "Users can create listings" ON public.listings;
DROP POLICY IF EXISTS "Users can update own listings" ON public.listings;
DROP POLICY IF EXISTS "Users can delete own listings" ON public.listings;

CREATE POLICY "Active listings are publicly readable"
  ON public.listings FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

CREATE POLICY "Users can read own listings"
  ON public.listings FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can create listings"
  ON public.listings FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own listings"
  ON public.listings FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete own listings"
  ON public.listings FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Listing Photos: add TO authenticated and explicit WITH CHECK on owner management
DROP POLICY IF EXISTS "Photos of active listings are readable" ON public.listing_photos;
DROP POLICY IF EXISTS "Listing owner can manage photos" ON public.listing_photos;

CREATE POLICY "Photos of active listings are readable"
  ON public.listing_photos FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings
      WHERE listings.id = listing_id
        AND (listings.status = 'active' OR listings.user_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "Listing owner can manage photos"
  ON public.listing_photos FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings
      WHERE listings.id = listing_id
        AND listings.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.listings
      WHERE listings.id = listing_id
        AND listings.user_id = (SELECT auth.uid())
    )
  );

-- Saved Listings
DROP POLICY IF EXISTS "Users can manage own saved listings" ON public.saved_listings;

CREATE POLICY "Users can manage own saved listings"
  ON public.saved_listings FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Swipes: add UPDATE policy to support upsert cleanly and block swipes across blocks
DROP POLICY IF EXISTS "Users can read own swipes" ON public.swipes;
DROP POLICY IF EXISTS "Users can create swipes" ON public.swipes;
DROP POLICY IF EXISTS "Users can update own swipes" ON public.swipes;

CREATE POLICY "Users can read own swipes"
  ON public.swipes FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = swiper_id);

CREATE POLICY "Users can create swipes"
  ON public.swipes FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = swiper_id
    AND NOT (SELECT private.has_block_with(swiped_id))
  );

CREATE POLICY "Users can update own swipes"
  ON public.swipes FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = swiper_id)
  WITH CHECK (
    (SELECT auth.uid()) = swiper_id
    AND NOT (SELECT private.has_block_with(swiped_id))
  );

-- Reports
DROP POLICY IF EXISTS "Users can submit reports" ON public.reports;
DROP POLICY IF EXISTS "Users can read own reports" ON public.reports;
DROP POLICY IF EXISTS "Admins can manage reports" ON public.reports;

CREATE POLICY "Users can submit reports"
  ON public.reports FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = reporter_id);

CREATE POLICY "Users can read own reports"
  ON public.reports FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = reporter_id);

CREATE POLICY "Admins can manage reports"
  ON public.reports FOR ALL
  TO authenticated
  USING ((SELECT public.is_admin((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.is_admin((SELECT auth.uid()))));

-- User Blocks
DROP POLICY IF EXISTS "Users can manage own blocks" ON public.user_blocks;

CREATE POLICY "Users can manage own blocks"
  ON public.user_blocks FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = blocker_id)
  WITH CHECK ((SELECT auth.uid()) = blocker_id);

-- Admin Roles
DROP POLICY IF EXISTS "Admins can read admin roles" ON public.admin_roles;

CREATE POLICY "Admins can read admin roles"
  ON public.admin_roles FOR SELECT
  TO authenticated
  USING ((SELECT public.is_admin((SELECT auth.uid()))));

-- ─── 4. Codify Least-Privilege Grants on Public Schema ────────────────────────

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Public browsing (read-only on active profiles/listings/photos)
GRANT SELECT ON TABLE public.profiles TO anon;
GRANT SELECT ON TABLE public.listings TO anon;
GRANT SELECT ON TABLE public.listing_photos TO anon;

-- Authenticated user table privileges (least privilege)
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.listings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.listing_photos TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_listings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.swipes TO authenticated;
GRANT SELECT ON TABLE public.matches TO authenticated;
GRANT SELECT ON TABLE public.conversations TO authenticated;
GRANT SELECT ON TABLE public.conversation_members TO authenticated;
GRANT UPDATE (last_read_at) ON TABLE public.conversation_members TO authenticated;
GRANT SELECT, INSERT ON TABLE public.messages TO authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read) ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.reports TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.user_blocks TO authenticated;
GRANT SELECT ON TABLE public.admin_roles TO authenticated;

-- Service role keeps full privileges
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ─── 5. Storage Buckets & Storage RLS Policies ────────────────────────────────
-- Note: Also verify in Supabase Dashboard -> Storage -> Policies on storage.objects
-- that no legacy dashboard-created permissive policies exist for avatars or
-- listing-photos (permissive policies OR together in Postgres RLS).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('listing-photos', 'listing-photos', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "LIVORA public read media" ON storage.objects;
DROP POLICY IF EXISTS "LIVORA users upload own media" ON storage.objects;
DROP POLICY IF EXISTS "LIVORA users update own media" ON storage.objects;
DROP POLICY IF EXISTS "LIVORA users delete own media" ON storage.objects;

CREATE POLICY "LIVORA public read media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('avatars', 'listing-photos'));

CREATE POLICY "LIVORA users upload own media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('avatars', 'listing-photos')
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- UPDATE + SELECT + INSERT are all required for storage .upload(..., { upsert: true })
CREATE POLICY "LIVORA users update own media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'listing-photos')
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id IN ('avatars', 'listing-photos')
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "LIVORA users delete own media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('avatars', 'listing-photos')
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- =====================================================================
-- END OF MILESTONE 1 MIGRATION
-- =====================================================================
