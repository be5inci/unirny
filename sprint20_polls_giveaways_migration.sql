-- =========================================
-- unirny - Sprint 20 Migration Script
-- Oylamalar & Çekilişler (polls_giveaways & poll_entries)
-- =========================================

CREATE TABLE IF NOT EXISTS public.polls_giveaways (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('poll', 'giveaway')),
  title text NOT NULL,
  description text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  button_text text DEFAULT 'Çekilişe Katıl',
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  winner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.poll_entries (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  poll_id uuid NOT NULL REFERENCES public.polls_giveaways(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  selected_option text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT poll_entries_poll_user_unique UNIQUE (poll_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_poll_entries_poll_id ON public.poll_entries(poll_id);
CREATE INDEX IF NOT EXISTS idx_poll_entries_user_id ON public.poll_entries(user_id);

-- RLS Etkinleştir
ALTER TABLE public.polls_giveaways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_entries ENABLE ROW LEVEL SECURITY;

-- polls_giveaways Politikaları
DROP POLICY IF EXISTS "Anyone can view active polls_giveaways" ON public.polls_giveaways;
CREATE POLICY "Anyone can view active polls_giveaways"
ON public.polls_giveaways FOR SELECT
TO public
USING (
  is_active = true
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can manage polls_giveaways" ON public.polls_giveaways;
CREATE POLICY "Admins can manage polls_giveaways"
ON public.polls_giveaways FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.platform_role IN ('admin', 'super_admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

-- poll_entries Politikaları
DROP POLICY IF EXISTS "Anyone can view poll_entries" ON public.poll_entries;
CREATE POLICY "Anyone can view poll_entries"
ON public.poll_entries FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Authenticated users can submit own poll_entry" ON public.poll_entries;
CREATE POLICY "Authenticated users can submit own poll_entry"
ON public.poll_entries FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or admins can delete poll_entries" ON public.poll_entries;
CREATE POLICY "Users or admins can delete poll_entries"
ON public.poll_entries FOR DELETE
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.platform_role IN ('admin', 'super_admin')
  )
);
