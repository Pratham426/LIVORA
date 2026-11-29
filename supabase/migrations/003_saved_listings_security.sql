-- Migration: 003_saved_listings_security.sql
-- Purpose: Harden RLS policies, least-privilege grants, and indexes for public.saved_listings

CREATE INDEX IF NOT EXISTS idx_saved_listings_user_created
  ON public.saved_listings (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_listings_listing_id
  ON public.saved_listings (listing_id);

ALTER TABLE public.saved_listings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own saved listings" ON public.saved_listings;
DROP POLICY IF EXISTS "Users can view own saved listings" ON public.saved_listings;
DROP POLICY IF EXISTS "Users can save listings" ON public.saved_listings;
DROP POLICY IF EXISTS "Users can remove own saved listings" ON public.saved_listings;

CREATE POLICY "Users can view own saved listings"
  ON public.saved_listings FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can save listings"
  ON public.saved_listings FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_id
        AND (l.status = 'active' OR l.user_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "Users can remove own saved listings"
  ON public.saved_listings FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

REVOKE ALL ON TABLE public.saved_listings FROM anon;
REVOKE ALL ON TABLE public.saved_listings FROM public;
REVOKE UPDATE ON TABLE public.saved_listings FROM authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_listings TO authenticated;
