-- =====================================================================
-- LIVORA MIGRATION 004 — REALTIME PUBLICATION & BLOCKING HARDENING
-- Do NOT re-run 002_security_hardening.sql or 003_saved_listings_security.sql.
-- Review and execute in Supabase Dashboard SQL Editor before production launch.
-- =====================================================================

-- ─── 1. Enable Supabase Realtime for Messaging & Notifications ────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'conversation_members'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;
  END IF;
END
$$;

-- ─── 2. Enforce Bidirectional Block Checks on Message Sending ──────────────────
-- Prevents blocked users (in either direction) from sending new messages in an
-- existing match conversation, using private.has_block_with() from migration 002.
DROP POLICY IF EXISTS "Members can send messages" ON public.messages;

CREATE POLICY "Members can send messages"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = sender_id
    AND (SELECT public.is_conversation_member(conversation_id, (SELECT auth.uid())))
    AND NOT EXISTS (
      SELECT 1
      FROM public.conversation_members cm
      WHERE cm.conversation_id = messages.conversation_id
        AND cm.user_id <> (SELECT auth.uid())
        AND (SELECT private.has_block_with(cm.user_id))
    )
  );
