-- =====================================================================
-- LIVORA DATABASE SCHEMA
-- Run this migration in Supabase SQL Editor
-- Project: livora-finder-2026
-- =====================================================================

-- ─── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ─── ENUM TYPES ───────────────────────────────────────────────────────────────
CREATE TYPE user_intent AS ENUM ('have_room', 'need_room', 'find_roommate');
CREATE TYPE food_preference AS ENUM ('vegetarian', 'non_vegetarian', 'vegan', 'no_preference');
CREATE TYPE smoking_preference AS ENUM ('non_smoker', 'smoker', 'outdoor_only', 'no_preference');
CREATE TYPE sleep_schedule AS ENUM ('early_bird', 'night_owl', 'flexible');
CREATE TYPE cleanliness_level AS ENUM ('very_clean', 'clean', 'moderate', 'relaxed');
CREATE TYPE social_lifestyle AS ENUM ('homebody', 'social', 'moderate', 'varies');
CREATE TYPE pets_preference AS ENUM ('has_pets', 'loves_pets', 'no_pets', 'no_preference');
CREATE TYPE room_type AS ENUM ('private', 'shared', 'entire_flat');
CREATE TYPE furnished_status AS ENUM ('furnished', 'semi_furnished', 'unfurnished');
CREATE TYPE listing_status AS ENUM ('active', 'paused', 'deleted');
CREATE TYPE swipe_direction AS ENUM ('like', 'pass');
CREATE TYPE report_type AS ENUM ('user', 'listing', 'message');
CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'dismissed', 'actioned');

-- ─── PROFILES ─────────────────────────────────────────────────────────────────
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  age INTEGER CHECK (age >= 18 AND age <= 100),
  occupation TEXT,
  bio TEXT CHECK (char_length(bio) <= 500),
  intent user_intent,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_user_id ON profiles(user_id);
CREATE INDEX idx_profiles_intent ON profiles(intent) WHERE is_active = TRUE;

-- ─── USER PREFERENCES ─────────────────────────────────────────────────────────
CREATE TABLE user_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  budget_min INTEGER CHECK (budget_min >= 0),
  budget_max INTEGER CHECK (budget_max >= 0),
  preferred_locations TEXT[] NOT NULL DEFAULT '{}',
  move_in_date DATE,
  food_preference food_preference NOT NULL DEFAULT 'no_preference',
  smoking_preference smoking_preference NOT NULL DEFAULT 'no_preference',
  sleep_schedule sleep_schedule NOT NULL DEFAULT 'flexible',
  cleanliness cleanliness_level NOT NULL DEFAULT 'moderate',
  social_lifestyle social_lifestyle NOT NULL DEFAULT 'moderate',
  pets pets_preference NOT NULL DEFAULT 'no_preference',
  work_from_home BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT budget_range_valid CHECK (budget_max IS NULL OR budget_min IS NULL OR budget_max >= budget_min)
);

CREATE INDEX idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX idx_user_preferences_locations ON user_preferences USING GIN(preferred_locations);

-- ─── LISTINGS ─────────────────────────────────────────────────────────────────
CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 10 AND 100),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 2000),
  rent INTEGER NOT NULL CHECK (rent > 0),
  deposit INTEGER NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  location TEXT NOT NULL,
  area TEXT,
  room_type room_type NOT NULL,
  total_occupants INTEGER NOT NULL DEFAULT 1 CHECK (total_occupants > 0),
  available_from DATE NOT NULL,
  furnished furnished_status NOT NULL DEFAULT 'unfurnished',
  amenities TEXT[] NOT NULL DEFAULT '{}',
  preferred_food food_preference,
  preferred_smoking smoking_preference,
  status listing_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_listings_user_id ON listings(user_id);
CREATE INDEX idx_listings_status ON listings(status);
CREATE INDEX idx_listings_rent ON listings(rent) WHERE status = 'active';
CREATE INDEX idx_listings_location ON listings USING GIN(to_tsvector('english', location || ' ' || COALESCE(area, '')));

-- ─── LISTING PHOTOS ───────────────────────────────────────────────────────────
CREATE TABLE listing_photos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_listing_photos_listing_id ON listing_photos(listing_id);

-- ─── SAVED LISTINGS ───────────────────────────────────────────────────────────
CREATE TABLE saved_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, listing_id)
);

CREATE INDEX idx_saved_listings_user_id ON saved_listings(user_id);

-- ─── SWIPES ───────────────────────────────────────────────────────────────────
CREATE TABLE swipes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  swiper_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  swiped_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  direction swipe_direction NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(swiper_id, swiped_id),
  CONSTRAINT no_self_swipe CHECK (swiper_id != swiped_id)
);

CREATE INDEX idx_swipes_swiper_id ON swipes(swiper_id);
CREATE INDEX idx_swipes_swiped_id ON swipes(swiped_id);
CREATE INDEX idx_swipes_mutual ON swipes(swiped_id, swiper_id, direction);

-- ─── MATCHES ──────────────────────────────────────────────────────────────────
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user1_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user2_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user1_id, user2_id),
  CONSTRAINT ordered_match CHECK (user1_id < user2_id)
);

CREATE INDEX idx_matches_user1_id ON matches(user1_id);
CREATE INDEX idx_matches_user2_id ON matches(user2_id);

-- ─── CONVERSATIONS ────────────────────────────────────────────────────────────
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL UNIQUE REFERENCES matches(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── CONVERSATION MEMBERS ─────────────────────────────────────────────────────
CREATE TABLE conversation_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(conversation_id, user_id)
);

CREATE INDEX idx_conversation_members_user_id ON conversation_members(user_id);
CREATE INDEX idx_conversation_members_conversation_id ON conversation_members(conversation_id);

-- ─── MESSAGES ─────────────────────────────────────────────────────────────────
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);

-- ─── NOTIFICATIONS ────────────────────────────────────────────────────────────
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  data JSONB,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_id ON notifications(user_id, read, created_at DESC);

-- ─── REPORTS ──────────────────────────────────────────────────────────────────
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type report_type NOT NULL,
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  target_listing_id UUID REFERENCES listings(id) ON DELETE SET NULL,
  target_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 1000),
  status report_status NOT NULL DEFAULT 'pending',
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_status ON reports(status, created_at DESC);
CREATE INDEX idx_reports_reporter ON reports(reporter_id);

-- ─── USER BLOCKS ──────────────────────────────────────────────────────────────
CREATE TABLE user_blocks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(blocker_id, blocked_id),
  CONSTRAINT no_self_block CHECK (blocker_id != blocked_id)
);

CREATE INDEX idx_user_blocks_blocker_id ON user_blocks(blocker_id);
CREATE INDEX idx_user_blocks_blocked_id ON user_blocks(blocked_id);

-- ─── ADMIN ROLES ──────────────────────────────────────────────────────────────
CREATE TABLE admin_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'moderator' CHECK (role IN ('admin', 'moderator')),
  granted_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── UPDATED_AT TRIGGER ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER user_preferences_updated_at BEFORE UPDATE ON user_preferences FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER listings_updated_at BEFORE UPDATE ON listings FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER reports_updated_at BEFORE UPDATE ON reports FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── AUTO-CREATE PROFILE ON SIGNUP ────────────────────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (user_id, full_name, onboarding_completed)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    FALSE
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─── MUTUAL MATCH FUNCTION ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION create_match_if_mutual(p_swiper UUID, p_swiped UUID)
RETURNS UUID AS $$
DECLARE
  v_match_id UUID;
  v_conv_id UUID;
  v_user1 UUID;
  v_user2 UUID;
BEGIN
  -- Check for mutual like
  IF NOT EXISTS (
    SELECT 1 FROM swipes
    WHERE swiper_id = p_swiped AND swiped_id = p_swiper AND direction = 'like'
  ) THEN
    RETURN NULL;
  END IF;

  -- Ensure consistent ordering
  v_user1 := LEAST(p_swiper, p_swiped);
  v_user2 := GREATEST(p_swiper, p_swiped);

  -- Upsert match
  INSERT INTO matches (user1_id, user2_id)
  VALUES (v_user1, v_user2)
  ON CONFLICT (user1_id, user2_id) DO NOTHING
  RETURNING id INTO v_match_id;

  IF v_match_id IS NULL THEN
    SELECT id INTO v_match_id FROM matches WHERE user1_id = v_user1 AND user2_id = v_user2;
    RETURN v_match_id;
  END IF;

  -- Create conversation
  INSERT INTO conversations (match_id) VALUES (v_match_id) RETURNING id INTO v_conv_id;

  -- Add both users as members
  INSERT INTO conversation_members (conversation_id, user_id) VALUES (v_conv_id, p_swiper);
  INSERT INTO conversation_members (conversation_id, user_id) VALUES (v_conv_id, p_swiped);

  -- Notifications
  INSERT INTO notifications (user_id, type, title, body)
  VALUES
    (p_swiper, 'match', 'You have a new match!', 'You and someone both liked each other.'),
    (p_swiped, 'match', 'You have a new match!', 'You and someone both liked each other.');

  RETURN v_match_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─── HELPER: is_admin ─────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION is_admin(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM admin_roles WHERE user_id = p_user_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ─── HELPER: is_conversation_member ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION is_conversation_member(p_conv_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM conversation_members
    WHERE conversation_id = p_conv_id AND user_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================

-- ─── Profiles ─────────────────────────────────────────────────────────────────
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are publicly readable if active"
  ON profiles FOR SELECT
  USING (is_active = TRUE);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ─── User Preferences ─────────────────────────────────────────────────────────
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own preferences are readable"
  ON user_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can upsert own preferences"
  ON user_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences"
  ON user_preferences FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Allow authenticated users to read preferences for matching
CREATE POLICY "Authenticated users can read preferences for matching"
  ON user_preferences FOR SELECT
  TO authenticated
  USING (TRUE);

-- ─── Listings ─────────────────────────────────────────────────────────────────
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active listings are publicly readable"
  ON listings FOR SELECT
  USING (status = 'active');

CREATE POLICY "Users can read own listings"
  ON listings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create listings"
  ON listings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own listings"
  ON listings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own listings"
  ON listings FOR DELETE
  USING (auth.uid() = user_id);

-- ─── Listing Photos ───────────────────────────────────────────────────────────
ALTER TABLE listing_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Photos of active listings are readable"
  ON listing_photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_id AND (listings.status = 'active' OR listings.user_id = auth.uid())
    )
  );

CREATE POLICY "Listing owner can manage photos"
  ON listing_photos FOR ALL
  USING (
    EXISTS (SELECT 1 FROM listings WHERE listings.id = listing_id AND listings.user_id = auth.uid())
  );

-- ─── Saved Listings ───────────────────────────────────────────────────────────
ALTER TABLE saved_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own saved listings"
  ON saved_listings FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─── Swipes ───────────────────────────────────────────────────────────────────
ALTER TABLE swipes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own swipes"
  ON swipes FOR SELECT
  USING (auth.uid() = swiper_id);

CREATE POLICY "Users can create swipes"
  ON swipes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = swiper_id);

-- ─── Matches ──────────────────────────────────────────────────────────────────
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see their own matches"
  ON matches FOR SELECT
  USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "System can insert matches via function"
  ON matches FOR INSERT
  WITH CHECK (TRUE);

-- ─── Conversations ────────────────────────────────────────────────────────────
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read their conversations"
  ON conversations FOR SELECT
  USING (is_conversation_member(id, auth.uid()));

CREATE POLICY "System can create conversations"
  ON conversations FOR INSERT
  WITH CHECK (TRUE);

-- ─── Conversation Members ─────────────────────────────────────────────────────
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read conversation membership"
  ON conversation_members FOR SELECT
  USING (is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY "System can manage members"
  ON conversation_members FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Users can update own read status"
  ON conversation_members FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─── Messages ─────────────────────────────────────────────────────────────────
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read messages"
  ON messages FOR SELECT
  USING (is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY "Members can send messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND is_conversation_member(conversation_id, auth.uid())
  );

-- ─── Notifications ────────────────────────────────────────────────────────────
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "System can insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (TRUE);

-- ─── Reports ──────────────────────────────────────────────────────────────────
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can submit reports"
  ON reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can read own reports"
  ON reports FOR SELECT
  USING (auth.uid() = reporter_id);

CREATE POLICY "Admins can manage reports"
  ON reports FOR ALL
  USING (is_admin(auth.uid()));

-- ─── User Blocks ──────────────────────────────────────────────────────────────
ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own blocks"
  ON user_blocks FOR ALL
  USING (auth.uid() = blocker_id)
  WITH CHECK (auth.uid() = blocker_id);

-- ─── Admin Roles ──────────────────────────────────────────────────────────────
ALTER TABLE admin_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read admin roles"
  ON admin_roles FOR SELECT
  USING (is_admin(auth.uid()));

-- =====================================================================
-- STORAGE BUCKETS (run separately if using Supabase dashboard)
-- =====================================================================
-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES
--   ('avatars', 'avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
--   ('listing-photos', 'listing-photos', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']);

-- =====================================================================
-- END OF MIGRATION
-- =====================================================================
