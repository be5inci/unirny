-- ============================================================================
-- UNIRNY PLATFORM - FULL DATABASE SETUP (full_setup.sql)
-- ============================================================================
-- Tüm sprint migration dosyaları (Sprint 2 - Sprint 20) ile en güncel
-- site_about (UUID id + ekip kartları + CTA), groups (üniversite/fakülte/amaç),
-- qr_scans (Junior Night QR takibi) ve polls_giveaways / poll_entries
-- tablolarını tek bir idempotent kurulum dosyasında birleştirir.
--
-- Kullanım: Supabase Dashboard -> SQL Editor -> Tümünü yapıştır ve çalıştır.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. UZANTILAR & ORTAK YARDIMCI FONKSİYONLAR
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (ÜYELER, ROLLER, KARMA & KVKK ONAYLARI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  name text,
  avatar text,
  avatar_url text,
  city text,
  university text,
  faculty text,
  major text,
  class_level text,
  purpose text,
  interests text[] DEFAULT '{}',
  skills text[] DEFAULT '{}',
  social_links jsonb DEFAULT '{}'::jsonb,
  platform_role text DEFAULT 'user',
  is_verified boolean NOT NULL DEFAULT false,
  karma_score integer DEFAULT 0,
  kvkk_accepted_at timestamptz,
  terms_accepted_at timestamptz,
  marketing_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Mevcut profiles tablosu varsa eksik kolonları tamamla
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS avatar text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS university text,
  ADD COLUMN IF NOT EXISTS faculty text,
  ADD COLUMN IF NOT EXISTS major text,
  ADD COLUMN IF NOT EXISTS class_level text,
  ADD COLUMN IF NOT EXISTS purpose text,
  ADD COLUMN IF NOT EXISTS interests text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS skills text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS social_links jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS platform_role text DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS karma_score integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS kvkk_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
CREATE POLICY "Anyone can view profiles"
ON public.profiles FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Yeni auth.users kaydında otomatik profil oluşturma
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    name,
    kvkk_accepted_at,
    terms_accepted_at,
    marketing_consent
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NULLIF(NEW.raw_user_meta_data->>'kvkk_accepted_at', '')::timestamptz,
    NULLIF(NEW.raw_user_meta_data->>'terms_accepted_at', '')::timestamptz,
    COALESCE((NEW.raw_user_meta_data->>'marketing_consent')::boolean, false)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- KVKK / Kullanım Koşulları onay metadatası eşitleme (Sprint 18)
CREATE OR REPLACE FUNCTION public.trg_sync_profile_legal_consents()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  user_meta jsonb;
BEGIN
  SELECT raw_user_meta_data INTO user_meta
  FROM auth.users
  WHERE id = NEW.id;

  IF user_meta IS NOT NULL THEN
    IF NEW.kvkk_accepted_at IS NULL AND user_meta ? 'kvkk_accepted_at' THEN
      NEW.kvkk_accepted_at := NULLIF(user_meta->>'kvkk_accepted_at', '')::timestamptz;
    END IF;

    IF NEW.terms_accepted_at IS NULL AND user_meta ? 'terms_accepted_at' THEN
      NEW.terms_accepted_at := NULLIF(user_meta->>'terms_accepted_at', '')::timestamptz;
    END IF;

    IF user_meta ? 'marketing_consent' THEN
      NEW.marketing_consent := COALESCE((user_meta->>'marketing_consent')::boolean, false);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_profile_legal_consents ON public.profiles;
CREATE TRIGGER trg_sync_profile_legal_consents
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_profile_legal_consents();

-- ----------------------------------------------------------------------------
-- 2. PROJELER & PROJE BAŞVURULARI (Sprint 3, 13)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  summary text,
  status text DEFAULT 'Open',
  owner_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  roles text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view projects" ON public.projects;
CREATE POLICY "Anyone can view projects"
ON public.projects FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert projects" ON public.projects;
CREATE POLICY "Authenticated users can insert projects"
ON public.projects FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Project owners can update projects" ON public.projects;
CREATE POLICY "Project owners can update projects"
ON public.projects FOR UPDATE
TO authenticated
USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Proje sahibi silebilir" ON public.projects;
CREATE POLICY "Proje sahibi silebilir"
ON public.projects FOR DELETE
TO authenticated
USING (
  auth.uid() = owner_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

CREATE TABLE IF NOT EXISTS public.project_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text,
  status text DEFAULT 'Pending',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.project_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own applications or project owners can view applications" ON public.project_applications;
CREATE POLICY "Users can view their own applications or project owners can view applications"
ON public.project_applications FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = project_applications.project_id AND p.owner_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Users can apply to projects" ON public.project_applications;
CREATE POLICY "Users can apply to projects"
ON public.project_applications FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Project owners can update application status" ON public.project_applications;
CREATE POLICY "Project owners can update application status"
ON public.project_applications FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = project_applications.project_id AND p.owner_id = auth.uid()
  )
);

-- ----------------------------------------------------------------------------
-- 3. TOPLULUKLAR (GROUPS) & ÜYELİKLER (GROUP_MEMBERS) (Sprint 13 + Güncel Alanlar)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text,
  university text,
  faculty text,
  purpose text,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_open boolean DEFAULT true,
  status text DEFAULT 'approved',
  members_count integer DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS university text,
  ADD COLUMN IF NOT EXISTS faculty text,
  ADD COLUMN IF NOT EXISTS purpose text,
  ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_open boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS members_count integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

UPDATE public.groups SET status = 'approved' WHERE status IS NULL;

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view groups" ON public.groups;
CREATE POLICY "Anyone can view groups"
ON public.groups FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Authenticated users can create groups" ON public.groups;
CREATE POLICY "Authenticated users can create groups"
ON public.groups FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Topluluk kurucusu güncelleyebilir" ON public.groups;
CREATE POLICY "Topluluk kurucusu güncelleyebilir"
ON public.groups FOR UPDATE
TO authenticated
USING (
  auth.uid() = owner_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Adminler topluluk güncelleyebilir" ON public.groups;

DROP POLICY IF EXISTS "Topluluk kurucusu veya admin silebilir" ON public.groups;
CREATE POLICY "Topluluk kurucusu veya admin silebilir"
ON public.groups FOR DELETE
TO authenticated
USING (
  auth.uid() = owner_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

CREATE TABLE IF NOT EXISTS public.group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text DEFAULT 'Üye',
  status text DEFAULT 'Pending', -- 'Approved' | 'Pending'
  created_at timestamptz DEFAULT now(),
  UNIQUE (group_id, user_id)
);

ALTER TABLE public.group_members
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS role text DEFAULT 'Üye',
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view group_members" ON public.group_members;
CREATE POLICY "Anyone can view group_members"
ON public.group_members FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Users can join or request group membership" ON public.group_members;
CREATE POLICY "Users can join or request group membership"
ON public.group_members FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Group managers can update memberships" ON public.group_members;
CREATE POLICY "Group managers can update memberships"
ON public.group_members FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.group_members gm
    WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.role = 'Kurucu'
      AND gm.status = 'Approved'
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Users or group managers can delete memberships" ON public.group_members;
CREATE POLICY "Users or group managers can delete memberships"
ON public.group_members FOR DELETE
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = group_members.group_id AND g.owner_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.group_members gm
    WHERE gm.group_id = group_members.group_id
      AND gm.user_id = auth.uid()
      AND gm.role = 'Kurucu'
      AND gm.status = 'Approved'
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

-- ----------------------------------------------------------------------------
-- 4. BULUŞMALAR (MEETUPS) & BİLDİRİMLER (NOTIFICATIONS) (Sprint 2)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  city text NOT NULL,
  date timestamptz NOT NULL,
  location text NOT NULL,
  creator_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.meetups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view meetups" ON public.meetups;
CREATE POLICY "Anyone can view meetups"
ON public.meetups FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Authenticated users can create meetups" ON public.meetups;
CREATE POLICY "Authenticated users can create meetups"
ON public.meetups FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creators or admins can delete meetups" ON public.meetups;
CREATE POLICY "Creators or admins can delete meetups"
ON public.meetups FOR DELETE TO authenticated
USING (
  auth.uid() = creator_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

CREATE TABLE IF NOT EXISTS public.meetup_attendees (
  meetup_id uuid REFERENCES public.meetups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (meetup_id, user_id)
);

ALTER TABLE public.meetup_attendees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view meetup_attendees" ON public.meetup_attendees;
CREATE POLICY "Anyone can view meetup_attendees"
ON public.meetup_attendees FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Users can manage own meetup_attendees" ON public.meetup_attendees;
CREATE POLICY "Users can manage own meetup_attendees"
ON public.meetup_attendees FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL,
  message text NOT NULL,
  is_read boolean DEFAULT false,
  related_entity_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications"
ON public.notifications FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users can insert notifications"
ON public.notifications FOR INSERT
TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications"
ON public.notifications FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. MENTÖRLÜK & MESAJLAŞMA (Sprint 3)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mentorships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentee_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  focus_area text,
  status text DEFAULT 'Pending',
  current_score integer DEFAULT 100,
  start_date timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.mentorships
  ADD COLUMN IF NOT EXISTS current_score integer DEFAULT 100,
  ADD COLUMN IF NOT EXISTS focus_area text,
  ADD COLUMN IF NOT EXISTS start_date timestamptz DEFAULT now();

ALTER TABLE public.mentorships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view mentorships" ON public.mentorships;
CREATE POLICY "Participants can view mentorships"
ON public.mentorships FOR SELECT TO authenticated
USING (auth.uid() = mentor_id OR auth.uid() = mentee_id);

DROP POLICY IF EXISTS "Users can request mentorships" ON public.mentorships;
CREATE POLICY "Users can request mentorships"
ON public.mentorships FOR INSERT TO authenticated
WITH CHECK (auth.uid() = mentee_id OR auth.uid() = mentor_id);

DROP POLICY IF EXISTS "Participants can update mentorships" ON public.mentorships;
CREATE POLICY "Participants can update mentorships"
ON public.mentorships FOR UPDATE TO authenticated
USING (auth.uid() = mentor_id OR auth.uid() = mentee_id);

CREATE TABLE IF NOT EXISTS public.mentorship_score_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentorship_id uuid REFERENCES public.mentorships(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score >= 0 AND score <= 100),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.mentorship_score_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view mentorship_score_history" ON public.mentorship_score_history;
CREATE POLICY "Participants can view mentorship_score_history"
ON public.mentorship_score_history FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.mentorships m
    WHERE m.id = mentorship_score_history.mentorship_id
      AND (m.mentor_id = auth.uid() OR m.mentee_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Mentors can insert mentorship_score_history" ON public.mentorship_score_history;
CREATE POLICY "Mentors can insert mentorship_score_history"
ON public.mentorship_score_history FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.mentorships m
    WHERE m.id = mentorship_score_history.mentorship_id
      AND m.mentor_id = auth.uid()
  )
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view messages for their session" ON public.messages;
CREATE POLICY "Anyone can view messages for their session"
ON public.messages FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Users can insert their own messages" ON public.messages;
CREATE POLICY "Users can insert their own messages"
ON public.messages FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS "Users can update their own messages" ON public.messages;
CREATE POLICY "Users can update their own messages"
ON public.messages FOR UPDATE
TO authenticated
USING (auth.uid() = sender_id);

-- ----------------------------------------------------------------------------
-- 6. DUYURULAR (ANNOUNCEMENTS) & VİTRİN (SHOWCASE_ITEMS) (Sprint 4, 14)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  content text NOT NULL,
  type text DEFAULT 'info',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view announcements" ON public.announcements;
CREATE POLICY "Anyone can view announcements"
ON public.announcements FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Admins can insert announcements" ON public.announcements;
CREATE POLICY "Admins can insert announcements"
ON public.announcements FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can update announcements" ON public.announcements;
CREATE POLICY "Admins can update announcements"
ON public.announcements FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can delete announcements" ON public.announcements;
CREATE POLICY "Admins can delete announcements"
ON public.announcements FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

CREATE TABLE IF NOT EXISTS public.showcase_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  description text,
  metric text,
  link text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.showcase_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view showcase items" ON public.showcase_items;
CREATE POLICY "Anyone can view showcase items"
ON public.showcase_items FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Admins can insert showcase items" ON public.showcase_items;
CREATE POLICY "Admins can insert showcase items"
ON public.showcase_items FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can update showcase items" ON public.showcase_items;
CREATE POLICY "Admins can update showcase items"
ON public.showcase_items FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can delete showcase items" ON public.showcase_items;
CREATE POLICY "Admins can delete showcase items"
ON public.showcase_items FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

-- ----------------------------------------------------------------------------
-- 7. KAYNAKLAR / ÖDEVLER (HOMEWORKS & RATINGS) (Sprint 5, 9)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.homeworks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  uploader_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  course_code text NOT NULL,
  department text,
  file_url text NOT NULL,
  type text NOT NULL,
  upvotes integer DEFAULT 0,
  view_count integer DEFAULT 0,
  download_count integer DEFAULT 0,
  is_verified boolean DEFAULT false,
  university text,
  faculty text,
  exam_type text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.homeworks
  ADD COLUMN IF NOT EXISTS view_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS download_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS university text,
  ADD COLUMN IF NOT EXISTS faculty text,
  ADD COLUMN IF NOT EXISTS exam_type text;

ALTER TABLE public.homeworks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view homeworks" ON public.homeworks;
CREATE POLICY "Anyone can view homeworks"
ON public.homeworks FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert homeworks" ON public.homeworks;
CREATE POLICY "Authenticated users can insert homeworks"
ON public.homeworks FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = uploader_id);

DROP POLICY IF EXISTS "Admins can update homeworks" ON public.homeworks;
CREATE POLICY "Admins can update homeworks"
ON public.homeworks FOR UPDATE
TO authenticated
USING (
  auth.uid() = uploader_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Users can delete own homeworks" ON public.homeworks;
CREATE POLICY "Users can delete own homeworks"
ON public.homeworks FOR DELETE
TO authenticated
USING (
  auth.uid() = uploader_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

CREATE TABLE IF NOT EXISTS public.homework_ratings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  homework_id uuid REFERENCES public.homeworks(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer CHECK (rating >= 1 AND rating <= 5),
  is_helpful boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE (homework_id, user_id)
);

ALTER TABLE public.homework_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view ratings" ON public.homework_ratings;
CREATE POLICY "Anyone can view ratings"
ON public.homework_ratings FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert ratings" ON public.homework_ratings;
CREATE POLICY "Authenticated users can insert ratings"
ON public.homework_ratings FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own ratings" ON public.homework_ratings;
CREATE POLICY "Users can update own ratings"
ON public.homework_ratings FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.increment_homework_views(target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.homeworks
  SET view_count = COALESCE(view_count, 0) + 1
  WHERE id = target_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_homework_downloads(target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.homeworks
  SET download_count = COALESCE(download_count, 0) + 1
  WHERE id = target_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. KAMPÜS AKIŞI (POSTS, LIKES, COMMENTS, BOOKMARKS, ANKETLER & VW_POSTS) (Sprint 6, 8, 17)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  author_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text DEFAULT '',
  media_url text,
  is_anonymous boolean DEFAULT false,
  hashtags text[] DEFAULT '{}',
  category text DEFAULT 'Genel',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS media_url text,
  ADD COLUMN IF NOT EXISTS is_anonymous boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS hashtags text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS category text DEFAULT 'Genel';

ALTER TABLE public.posts
  ALTER COLUMN content DROP NOT NULL,
  ALTER COLUMN content SET DEFAULT '';

ALTER TABLE public.posts
  DROP CONSTRAINT IF EXISTS posts_content_check;

ALTER TABLE public.posts
  ADD CONSTRAINT posts_content_check CHECK (
    char_length(COALESCE(content, '')) <= 500
    AND (
      char_length(trim(COALESCE(content, ''))) > 0
      OR (media_url IS NOT NULL AND char_length(trim(media_url)) > 0)
    )
  );

CREATE TABLE IF NOT EXISTS public.post_likes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_comments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) > 0),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.saved_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_bookmarks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_polls (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  question text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.poll_options (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  poll_id uuid REFERENCES public.post_polls(id) ON DELETE CASCADE,
  option_text text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.poll_votes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  poll_id uuid REFERENCES public.post_polls(id) ON DELETE CASCADE,
  option_id uuid REFERENCES public.poll_options(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (poll_id, user_id)
);

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view posts" ON public.posts;
CREATE POLICY "Anyone can view posts"
ON public.posts FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert posts" ON public.posts;
CREATE POLICY "Authenticated users can insert posts"
ON public.posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can delete own posts" ON public.posts;
CREATE POLICY "Users can delete own posts"
ON public.posts FOR DELETE TO authenticated
USING (
  auth.uid() = author_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Anyone can view likes" ON public.post_likes;
CREATE POLICY "Anyone can view likes"
ON public.post_likes FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Users can toggle likes" ON public.post_likes;
CREATE POLICY "Users can toggle likes"
ON public.post_likes FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can view comments" ON public.post_comments;
CREATE POLICY "Anyone can view comments"
ON public.post_comments FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Users can create comments" ON public.post_comments;
CREATE POLICY "Users can create comments"
ON public.post_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can delete own comments" ON public.post_comments;
CREATE POLICY "Users can delete own comments"
ON public.post_comments FOR DELETE TO authenticated
USING (
  auth.uid() = author_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Users can view own saved posts" ON public.saved_posts;
CREATE POLICY "Users can view own saved posts"
ON public.saved_posts FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can save posts" ON public.saved_posts;
CREATE POLICY "Users can save posts"
ON public.saved_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unsave posts" ON public.saved_posts;
CREATE POLICY "Users can unsave posts"
ON public.saved_posts FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own post_bookmarks" ON public.post_bookmarks;
CREATE POLICY "Users can view own post_bookmarks"
ON public.post_bookmarks FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert post_bookmarks" ON public.post_bookmarks;
CREATE POLICY "Users can insert post_bookmarks"
ON public.post_bookmarks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own post_bookmarks" ON public.post_bookmarks;
CREATE POLICY "Users can delete own post_bookmarks"
ON public.post_bookmarks FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can view polls" ON public.post_polls;
CREATE POLICY "Anyone can view polls"
ON public.post_polls FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert polls" ON public.post_polls;
CREATE POLICY "Authenticated users can insert polls"
ON public.post_polls FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can view poll options" ON public.poll_options;
CREATE POLICY "Anyone can view poll options"
ON public.poll_options FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert poll options" ON public.poll_options;
CREATE POLICY "Authenticated users can insert poll options"
ON public.poll_options FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can view poll votes" ON public.poll_votes;
CREATE POLICY "Anyone can view poll votes"
ON public.poll_votes FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Users can vote" ON public.poll_votes;
CREATE POLICY "Users can vote"
ON public.poll_votes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove vote" ON public.poll_votes;
CREATE POLICY "Users can remove vote"
ON public.poll_votes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Anonim gönderi maskeleme görünümü (Sprint 17 güncel sürüm)
DROP VIEW IF EXISTS public.vw_posts;
CREATE OR REPLACE VIEW public.vw_posts AS
SELECT
  p.id,
  p.content,
  p.media_url,
  p.is_anonymous,
  p.hashtags,
  p.category,
  p.created_at,
  CASE
    WHEN p.is_anonymous = true
         AND auth.uid() IS DISTINCT FROM p.author_id
         AND NOT EXISTS (
           SELECT 1 FROM public.profiles
           WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
         )
    THEN NULL
    ELSE p.author_id
  END AS author_id
FROM public.posts p;

GRANT SELECT ON public.vw_posts TO authenticated, anon;

-- ----------------------------------------------------------------------------
-- 9. ETKİNLİKLER, KATILIMCILAR, KİTLE FONLAMA & YORUMLAR (Sprint 7, 10, 14)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL,
  description text,
  location text NOT NULL,
  event_date timestamptz NOT NULL,
  quota integer,
  target_budget integer DEFAULT 0,
  cost_per_person integer DEFAULT 0,
  iban text,
  iban_name text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.event_participants (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.event_contributions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount > 0),
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  note text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.event_contributions
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS note text;

CREATE TABLE IF NOT EXISTS public.event_comments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) > 0),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view events" ON public.events;
CREATE POLICY "Anyone can view events"
ON public.events FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert events" ON public.events;
CREATE POLICY "Authenticated users can insert events"
ON public.events FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Users can delete own events" ON public.events;
DROP POLICY IF EXISTS "Admins can delete any event" ON public.events;
CREATE POLICY "Admins can delete any event"
ON public.events FOR DELETE TO authenticated
USING (
  auth.uid() = creator_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Anyone can view participants" ON public.event_participants;
CREATE POLICY "Anyone can view participants"
ON public.event_participants FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Users can RSVP to events" ON public.event_participants;
CREATE POLICY "Users can RSVP to events"
ON public.event_participants FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can view contributions" ON public.event_contributions;
CREATE POLICY "Anyone can view contributions"
ON public.event_contributions FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Users can make contributions" ON public.event_contributions;
CREATE POLICY "Users can make contributions"
ON public.event_contributions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Event organizers can update contributions" ON public.event_contributions;
CREATE POLICY "Event organizers can update contributions"
ON public.event_contributions FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_contributions.event_id AND e.creator_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_contributions.event_id AND e.creator_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Anyone can view event comments" ON public.event_comments;
CREATE POLICY "Anyone can view event comments"
ON public.event_comments FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert event comments" ON public.event_comments;
CREATE POLICY "Authenticated users can insert event comments"
ON public.event_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can delete own event comments" ON public.event_comments;
CREATE POLICY "Users can delete own event comments"
ON public.event_comments FOR DELETE TO authenticated
USING (
  auth.uid() = author_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

-- ----------------------------------------------------------------------------
-- 10. ÖĞRENCİ PAZARI (MARKET_ITEMS) (Sprint 12)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.market_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  price numeric NOT NULL CHECK (price >= 0),
  category text NOT NULL CHECK (category IN (
    'Ders Kitabı & Not',
    'Elektronik',
    'Yurt & Ev Eşyası',
    'Giyim & Aksesuar',
    'Kırtasiye & Hobi',
    'Diğer'
  )),
  condition text NOT NULL CHECK (condition IN (
    'Sıfır',
    'Çok İyi / Yeni Gibi',
    'Kullanılmış / İyi'
  )),
  images text[] DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold', 'reserved')),
  location text NOT NULL,
  contact_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS set_market_items_updated_at ON public.market_items;
CREATE TRIGGER set_market_items_updated_at
BEFORE UPDATE ON public.market_items
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.market_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Herkes ürünleri görebilir" ON public.market_items;
CREATE POLICY "Herkes ürünleri görebilir"
ON public.market_items FOR SELECT
USING (status = 'active' OR user_id = auth.uid());

DROP POLICY IF EXISTS "Giriş yapanlar ilan verebilir" ON public.market_items;
CREATE POLICY "Giriş yapanlar ilan verebilir"
ON public.market_items FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Sadece sahipleri ilanını güncelleyebilir" ON public.market_items;
CREATE POLICY "Sadece sahipleri ilanını güncelleyebilir"
ON public.market_items FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Sadece sahipleri ilanını silebilir" ON public.market_items;
CREATE POLICY "Sadece sahipleri ilanını silebilir"
ON public.market_items FOR DELETE
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

-- ----------------------------------------------------------------------------
-- 11. HAKKIMIZDA SAYFASI (SITE_ABOUT - UUID ID & TAM DİNAMİK ALANLAR) (Sprint 15, 19)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_about (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Hakkımızda',
  subtitle text,
  story_title text DEFAULT 'Biz Kimiz & Hikayemiz',
  story text,
  mission_title text DEFAULT 'Misyonumuz',
  mission text,
  vision_title text DEFAULT 'Vizyonumuz',
  vision text,
  team_title text DEFAULT 'Ekibimiz ve Yapılanma',
  team_subtitle text DEFAULT 'Topluluğumuz, işini tutkuyla yapan gönüllü öğrenciler ve profesyonel mentörlerden oluşmaktadır.',
  team_cards jsonb DEFAULT '[
    {
      "id": "team-founders",
      "title": "Kurucu Ekip",
      "badge": "Platform Geliştiricileri",
      "description": "unirny''nin temelini atan, teknik altyapıyı kodlayan ve vizyonu belirleyen çekirdek geliştirici kadromuz."
    },
    {
      "id": "team-leaders",
      "title": "Topluluk Liderleri",
      "badge": "Etkinlik & Organizasyon",
      "description": "Buluşmalar, hackathonlar ve eğitim bootcamp''lerini organize eden, üyeler arası etkileşimi sıcak tutan ekibimiz."
    },
    {
      "id": "team-moderation",
      "title": "Moderasyon",
      "badge": "Güvenlik & Kalite",
      "description": "Platformdaki proje ilanlarını, toplulukları ve mentörlük taleplerini denetleyerek güvenli ve nezih bir ortam sağlayan moderatörlerimiz."
    }
  ]'::jsonb,
  cta_title text DEFAULT 'Sen de Aramıza Katıl!',
  cta_description text DEFAULT 'Fikrini projeye dönüştürmek, yeteneklerine uygun bir ekip bulmak veya deneyimlerini paylaşmak için hemen topluluğumuzun bir parçası ol.',
  cta_button_text text DEFAULT 'Topluluğa Katıl',
  cta_button_link text DEFAULT '/register',
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.site_about
  ADD COLUMN IF NOT EXISTS story_title text DEFAULT 'Biz Kimiz & Hikayemiz',
  ADD COLUMN IF NOT EXISTS mission_title text DEFAULT 'Misyonumuz',
  ADD COLUMN IF NOT EXISTS vision_title text DEFAULT 'Vizyonumuz',
  ADD COLUMN IF NOT EXISTS team_title text DEFAULT 'Ekibimiz ve Yapılanma',
  ADD COLUMN IF NOT EXISTS team_subtitle text DEFAULT 'Topluluğumuz, işini tutkuyla yapan gönüllü öğrenciler ve profesyonel mentörlerden oluşmaktadır.',
  ADD COLUMN IF NOT EXISTS team_cards jsonb DEFAULT '[
    {
      "id": "team-founders",
      "title": "Kurucu Ekip",
      "badge": "Platform Geliştiricileri",
      "description": "unirny''nin temelini atan, teknik altyapıyı kodlayan ve vizyonu belirleyen çekirdek geliştirici kadromuz."
    },
    {
      "id": "team-leaders",
      "title": "Topluluk Liderleri",
      "badge": "Etkinlik & Organizasyon",
      "description": "Buluşmalar, hackathonlar ve eğitim bootcamp''lerini organize eden, üyeler arası etkileşimi sıcak tutan ekibimiz."
    },
    {
      "id": "team-moderation",
      "title": "Moderasyon",
      "badge": "Güvenlik & Kalite",
      "description": "Platformdaki proje ilanlarını, toplulukları ve mentörlük taleplerini denetleyerek güvenli ve nezih bir ortam sağlayan moderatörlerimiz."
    }
  ]'::jsonb,
  ADD COLUMN IF NOT EXISTS cta_title text DEFAULT 'Sen de Aramıza Katıl!',
  ADD COLUMN IF NOT EXISTS cta_description text DEFAULT 'Fikrini projeye dönüştürmek, yeteneklerine uygun bir ekip bulmak veya deneyimlerini paylaşmak için hemen topluluğumuzun bir parçası ol.',
  ADD COLUMN IF NOT EXISTS cta_button_text text DEFAULT 'Topluluğa Katıl',
  ADD COLUMN IF NOT EXISTS cta_button_link text DEFAULT '/register';

-- Tablo boşsa ilk varsayılan kaydı ekle (UUID id otomatik üretilir)
INSERT INTO public.site_about (title, subtitle, story, mission, vision)
SELECT
  'Hakkımızda',
  'unirny, üniversite öğrencilerinin fikirlerini projelere dönüştürdüğü, ekipler kurduğu ve deneyimli mentörlerle buluştuğu yenilikçi bir topluluk platformudur.',
  'unirny, üniversite ekosistemini pratik, inovatif ve üretken bir kuluçka merkezine dönüştürmek amacıyla kurulmuştur. Öğrencilerin derslerde öğrendiklerini gerçek projelere aktarabilmesini ve sektör profesyonelleriyle erken aşamada bağ kurmasını hedefliyoruz.',
  'Akademik sınırların ötesine geçerek öğrencileri pratik ve inovatif projeler etrafında birleştirmek. Teknolojiyi ve işbirliğini kullanarak, üniversite ekosistemini üretken bir kuluçka merkezine dönüştürmek istiyoruz.',
  'Sadece bir üniversite kulübü değil, binlerce öğrencinin kariyer yolculuğuna yön veren, start-up ruhunu kampüs kültürüne entegre eden global standartlarda bir yetenek platformu olmak.'
WHERE NOT EXISTS (SELECT 1 FROM public.site_about);

ALTER TABLE public.site_about ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view site_about" ON public.site_about;
CREATE POLICY "Anyone can view site_about"
ON public.site_about FOR SELECT
TO public
USING (true);

DROP POLICY IF EXISTS "Only super_admin can modify site_about" ON public.site_about;
CREATE POLICY "Only super_admin can modify site_about"
ON public.site_about FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role = 'super_admin'
  )
);

-- ----------------------------------------------------------------------------
-- 12. JUNIOR NIGHT QR & POSTER TAKİBİ (QR_SCANS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.qr_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poster_code text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_scans_poster_code ON public.qr_scans(poster_code);
CREATE INDEX IF NOT EXISTS idx_qr_scans_created_at ON public.qr_scans(created_at DESC);

ALTER TABLE public.qr_scans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can insert qr_scans" ON public.qr_scans;
CREATE POLICY "Anyone can insert qr_scans"
ON public.qr_scans FOR INSERT
TO public
WITH CHECK (char_length(trim(poster_code)) > 0);

DROP POLICY IF EXISTS "Admins can view qr_scans" ON public.qr_scans;
CREATE POLICY "Admins can view qr_scans"
ON public.qr_scans FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can delete qr_scans" ON public.qr_scans;
CREATE POLICY "Admins can delete qr_scans"
ON public.qr_scans FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.platform_role IN ('admin', 'super_admin')
  )
);

-- ----------------------------------------------------------------------------
-- 13. OYLAMALAR & ÇEKİLİŞLER (POLLS_GIVEAWAYS & POLL_ENTRIES) (Sprint 20)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.polls_giveaways (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('poll', 'giveaway')),
  title text NOT NULL,
  description text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  button_text text DEFAULT 'Çekilişe Katıl',
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  winner_count integer NOT NULL DEFAULT 1 CHECK (winner_count >= 1),
  winner_ids uuid[] NOT NULL DEFAULT '{}',
  winner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.polls_giveaways
  ADD COLUMN IF NOT EXISTS winner_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS winner_ids uuid[] NOT NULL DEFAULT '{}';

ALTER TABLE public.polls_giveaways
  DROP CONSTRAINT IF EXISTS polls_giveaways_winner_count_check;

ALTER TABLE public.polls_giveaways
  ADD CONSTRAINT polls_giveaways_winner_count_check CHECK (winner_count >= 1);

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

ALTER TABLE public.polls_giveaways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view active polls_giveaways" ON public.polls_giveaways;
CREATE POLICY "Anyone can view active polls_giveaways"
ON public.polls_giveaways FOR SELECT
TO public
USING (
  is_active = true
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND lower(profiles.platform_role) IN ('admin', 'super_admin')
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
      AND lower(profiles.platform_role) IN ('admin', 'super_admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND lower(profiles.platform_role) IN ('admin', 'super_admin')
  )
);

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

-- ----------------------------------------------------------------------------
-- 14. KARMA PUANI SİSTEMİ & TETİKLEYİCİLER (Sprint 11)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_karma(target_user_id uuid, amount integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF target_user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET karma_score = COALESCE(karma_score, 0) + amount
    WHERE id = target_user_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_karma_on_post()
RETURNS trigger AS $$
BEGIN
  PERFORM public.increment_karma(NEW.author_id, 5);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_karma_on_post ON public.posts;
CREATE TRIGGER trg_karma_on_post
AFTER INSERT ON public.posts
FOR EACH ROW
EXECUTE FUNCTION public.trg_karma_on_post();

CREATE OR REPLACE FUNCTION public.trg_karma_on_post_like()
RETURNS trigger AS $$
DECLARE
  post_author_id uuid;
BEGIN
  SELECT author_id INTO post_author_id FROM public.posts WHERE id = NEW.post_id;
  IF post_author_id IS NOT NULL AND post_author_id != NEW.user_id THEN
    PERFORM public.increment_karma(post_author_id, 1);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_karma_on_post_like ON public.post_likes;
CREATE TRIGGER trg_karma_on_post_like
AFTER INSERT ON public.post_likes
FOR EACH ROW
EXECUTE FUNCTION public.trg_karma_on_post_like();

CREATE OR REPLACE FUNCTION public.trg_karma_on_homework()
RETURNS trigger AS $$
BEGIN
  PERFORM public.increment_karma(NEW.uploader_id, 10);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_karma_on_homework ON public.homeworks;
CREATE TRIGGER trg_karma_on_homework
AFTER INSERT ON public.homeworks
FOR EACH ROW
EXECUTE FUNCTION public.trg_karma_on_homework();

CREATE OR REPLACE FUNCTION public.trg_karma_on_homework_helpful()
RETURNS trigger AS $$
DECLARE
  hw_uploader_id uuid;
BEGIN
  IF NEW.is_helpful = true THEN
    SELECT uploader_id INTO hw_uploader_id FROM public.homeworks WHERE id = NEW.homework_id;
    IF hw_uploader_id IS NOT NULL AND hw_uploader_id != NEW.user_id THEN
      PERFORM public.increment_karma(hw_uploader_id, 2);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_karma_on_homework_helpful ON public.homework_ratings;
CREATE TRIGGER trg_karma_on_homework_helpful
AFTER INSERT ON public.homework_ratings
FOR EACH ROW
EXECUTE FUNCTION public.trg_karma_on_homework_helpful();

CREATE OR REPLACE FUNCTION public.trg_karma_on_event()
RETURNS trigger AS $$
BEGIN
  PERFORM public.increment_karma(NEW.creator_id, 15);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_karma_on_event ON public.events;
CREATE TRIGGER trg_karma_on_event
AFTER INSERT ON public.events
FOR EACH ROW
EXECUTE FUNCTION public.trg_karma_on_event();

-- ----------------------------------------------------------------------------
-- 15. YÖNETİCİ & SÜPER YÖNETİCİ RPC FONKSİYONLARI
-- ----------------------------------------------------------------------------

-- Rol Güncelleme (Admin Paneli tarafından çağrılan ana RPC)
CREATE OR REPLACE FUNCTION public.update_user_platform_role(target_user_id uuid, new_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  target_current_role text;
BEGIN
  IF lower(trim(new_role)) NOT IN ('super_admin', 'admin', 'moderator', 'user', 'viewer') THEN
    RAISE EXCEPTION 'Geçersiz rol değeri: %', new_role;
  END IF;

  SELECT lower(trim(COALESCE(platform_role, 'user'))) INTO caller_role FROM public.profiles WHERE id = auth.uid();
  IF caller_role NOT IN ('super_admin', 'admin', 'founder', 'kurucu') THEN
    RAISE EXCEPTION 'Yetkisiz işlem: Yalnızca yöneticiler rol güncelleyebilir.';
  END IF;

  SELECT lower(trim(COALESCE(platform_role, 'user'))) INTO target_current_role FROM public.profiles WHERE id = target_user_id;

  IF target_current_role = 'super_admin' AND caller_role != 'super_admin' THEN
    RAISE EXCEPTION 'Yetkisiz işlem: Normal yöneticiler süper yönetici rolünü değiştiremez.';
  END IF;

  IF lower(trim(new_role)) = 'super_admin' AND caller_role != 'super_admin' THEN
    RAISE EXCEPTION 'Yetkisiz işlem: Yalnızca süper yöneticiler super_admin rolü atayabilir.';
  END IF;

  UPDATE public.profiles
  SET
    platform_role = lower(trim(new_role)),
    is_verified = CASE
      WHEN lower(trim(new_role)) IN ('super_admin', 'admin', 'moderator') THEN true
      ELSE is_verified
    END,
    updated_at = now()
  WHERE id = target_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_user_platform_role(uuid, text) TO authenticated;

-- Geriye dönük uyumluluk için admin_update_user_role alias'ı
CREATE OR REPLACE FUNCTION public.admin_update_user_role(target_id uuid, new_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.update_user_platform_role(target_id, new_role);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_user_role(uuid, text) TO authenticated;

-- Süper Yönetici Kullanıcı Silme RPC (Sprint 16)
CREATE OR REPLACE FUNCTION public.super_admin_delete_user(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  caller_role text;
BEGIN
  SELECT platform_role INTO caller_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF caller_role IS NULL OR caller_role != 'super_admin' THEN
    RAISE EXCEPTION 'Yetkisiz işlem: Sadece süper yöneticiler kullanıcıları silebilir.';
  END IF;

  IF auth.uid() = target_user_id THEN
    RAISE EXCEPTION 'Kendi hesabınızı silemezsiniz.';
  END IF;

  DELETE FROM public.poll_entries WHERE user_id = target_user_id;
  DELETE FROM public.homework_ratings WHERE user_id = target_user_id;
  DELETE FROM public.homeworks WHERE uploader_id = target_user_id;
  DELETE FROM public.group_members WHERE user_id = target_user_id;
  DELETE FROM public.groups WHERE owner_id = target_user_id;
  DELETE FROM public.project_applications WHERE user_id = target_user_id;
  DELETE FROM public.projects WHERE owner_id = target_user_id;
  DELETE FROM public.post_comments WHERE author_id = target_user_id;
  DELETE FROM public.post_likes WHERE user_id = target_user_id;
  DELETE FROM public.post_bookmarks WHERE user_id = target_user_id;
  DELETE FROM public.saved_posts WHERE user_id = target_user_id;
  DELETE FROM public.poll_votes WHERE user_id = target_user_id;
  DELETE FROM public.posts WHERE author_id = target_user_id;
  DELETE FROM public.event_comments WHERE author_id = target_user_id;
  DELETE FROM public.event_contributions WHERE user_id = target_user_id;
  DELETE FROM public.event_participants WHERE user_id = target_user_id;
  DELETE FROM public.events WHERE creator_id = target_user_id;
  DELETE FROM public.market_items WHERE user_id = target_user_id;
  DELETE FROM public.messages WHERE sender_id = target_user_id;
  DELETE FROM public.notifications WHERE user_id = target_user_id;
  DELETE FROM public.profiles WHERE id = target_user_id;
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.super_admin_delete_user(uuid) TO authenticated;

-- Admin içerik silme RPC fonksiyonları (admin ve super_admin destekli)
CREATE OR REPLACE FUNCTION public.admin_delete_project(target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')) THEN
    DELETE FROM public.projects WHERE id = target_id;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Only admins can delete projects';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_homework(target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')) THEN
    DELETE FROM public.homeworks WHERE id = target_id;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Only admins can delete homeworks globally';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_post(target_post_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')) THEN
    DELETE FROM public.posts WHERE id = target_post_id;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Only admins can delete posts globally';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_event(target_event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')) THEN
    DELETE FROM public.events WHERE id = target_event_id;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Only admins can delete events globally';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_event_comment(target_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')) THEN
    DELETE FROM public.event_comments WHERE id = target_id;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Only admins can delete event comments globally';
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 16. STORAGE BUCKET'LARI & POLİTİKALAR (feed_media, homework_files, market_images)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('feed_media', 'feed_media', true),
  ('homework_files', 'homework_files', true),
  ('market_images', 'market_images', true)
ON CONFLICT (id) DO NOTHING;

-- feed_media
DROP POLICY IF EXISTS "Public can view feed_media" ON storage.objects;
CREATE POLICY "Public can view feed_media" ON storage.objects
FOR SELECT TO public USING (bucket_id = 'feed_media');

DROP POLICY IF EXISTS "Authenticated users can upload to feed_media" ON storage.objects;
CREATE POLICY "Authenticated users can upload to feed_media" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'feed_media');

DROP POLICY IF EXISTS "Users can delete own feed_media" ON storage.objects;
CREATE POLICY "Users can delete own feed_media" ON storage.objects
FOR DELETE TO authenticated USING (bucket_id = 'feed_media' AND auth.uid() = owner);

-- homework_files
DROP POLICY IF EXISTS "Public can view homework_files" ON storage.objects;
CREATE POLICY "Public can view homework_files" ON storage.objects
FOR SELECT TO public USING (bucket_id = 'homework_files');

DROP POLICY IF EXISTS "Authenticated users can upload homework_files" ON storage.objects;
CREATE POLICY "Authenticated users can upload homework_files" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'homework_files');

DROP POLICY IF EXISTS "Users can delete own homework_files" ON storage.objects;
CREATE POLICY "Users can delete own homework_files" ON storage.objects
FOR DELETE TO authenticated USING (bucket_id = 'homework_files' AND auth.uid() = owner);

-- market_images
DROP POLICY IF EXISTS "Public Erişim - Okuma" ON storage.objects;
CREATE POLICY "Public Erişim - Okuma" ON storage.objects
FOR SELECT USING (bucket_id = 'market_images');

DROP POLICY IF EXISTS "Oturum Açanlar - Ekleme" ON storage.objects;
CREATE POLICY "Oturum Açanlar - Ekleme" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'market_images' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Sahipler - Güncelleme" ON storage.objects;
CREATE POLICY "Sahipler - Güncelleme" ON storage.objects
FOR UPDATE USING (bucket_id = 'market_images' AND auth.uid() = owner);

DROP POLICY IF EXISTS "Sahipler - Silme" ON storage.objects;
CREATE POLICY "Sahipler - Silme" ON storage.objects
FOR DELETE USING (bucket_id = 'market_images' AND auth.uid() = owner);

-- ----------------------------------------------------------------------------
-- 17. SUPABASE REALTIME YAYINI (Idempotent)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['notifications', 'messages', 'qr_scans']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 18. FORUM MODÜLÜ (FORUMS, THREADS, REPLIES, LIKES, BOOKMARKS & STORAGE)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.forums (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  slug text UNIQUE,
  description text,
  creator_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.forum_threads (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  forum_id uuid NOT NULL REFERENCES public.forums(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  content text NOT NULL,
  media_url text,
  file_url text,
  file_name text,
  is_anonymous boolean NOT NULL DEFAULT false,
  is_pinned boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.forum_replies (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  parent_id uuid REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  content text DEFAULT '',
  media_url text,
  file_url text,
  file_name text,
  is_anonymous boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.forum_replies
  ADD COLUMN IF NOT EXISTS media_url text,
  ADD COLUMN IF NOT EXISTS file_url text,
  ADD COLUMN IF NOT EXISTS file_name text;

ALTER TABLE public.forum_replies
  ALTER COLUMN content DROP NOT NULL,
  ALTER COLUMN content SET DEFAULT '';

ALTER TABLE public.forum_replies
  DROP CONSTRAINT IF EXISTS forum_replies_content_or_attachment_check;

ALTER TABLE public.forum_replies
  ADD CONSTRAINT forum_replies_content_or_attachment_check CHECK (
    char_length(trim(COALESCE(content, ''))) > 0
    OR (media_url IS NOT NULL AND char_length(trim(media_url)) > 0)
    OR (file_url IS NOT NULL AND char_length(trim(file_url)) > 0)
  );

CREATE TABLE IF NOT EXISTS public.forum_likes (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, thread_id)
);

CREATE TABLE IF NOT EXISTS public.forum_bookmarks (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, thread_id)
);

CREATE INDEX IF NOT EXISTS idx_forum_threads_forum_id ON public.forum_threads(forum_id);
CREATE INDEX IF NOT EXISTS idx_forum_threads_pinned_created ON public.forum_threads(is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_replies_thread_id ON public.forum_replies(thread_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_forum_replies_parent_id ON public.forum_replies(parent_id);
CREATE INDEX IF NOT EXISTS idx_forum_likes_thread_id ON public.forum_likes(thread_id);
CREATE INDEX IF NOT EXISTS idx_forum_bookmarks_user_id ON public.forum_bookmarks(user_id);

ALTER TABLE public.forums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_bookmarks ENABLE ROW LEVEL SECURITY;

-- forums RLS
DROP POLICY IF EXISTS "Herkes forumları okuyabilir" ON public.forums;
CREATE POLICY "Herkes forumları okuyabilir" ON public.forums
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Giriş yapanlar forum oluşturabilir" ON public.forums;
CREATE POLICY "Giriş yapanlar forum oluşturabilir" ON public.forums
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Admin forumları güncelleyebilir" ON public.forums;
CREATE POLICY "Admin forumları güncelleyebilir" ON public.forums
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role = 'admin'
  )
);

DROP POLICY IF EXISTS "Admin forumları silebilir" ON public.forums;
CREATE POLICY "Admin forumları silebilir" ON public.forums
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role = 'admin'
  )
);

-- forum_threads RLS
DROP POLICY IF EXISTS "Herkes forum konularını okuyabilir" ON public.forum_threads;
CREATE POLICY "Herkes forum konularını okuyabilir" ON public.forum_threads
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Giriş yapanlar konu açabilir" ON public.forum_threads;
CREATE POLICY "Giriş yapanlar konu açabilir" ON public.forum_threads
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Admin konuları güncelleyebilir (pin/lock)" ON public.forum_threads;
CREATE POLICY "Admin konuları güncelleyebilir (pin/lock)" ON public.forum_threads
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role = 'admin'
  )
);

DROP POLICY IF EXISTS "Yazar veya admin konuyu silebilir" ON public.forum_threads;
CREATE POLICY "Yazar veya admin konuyu silebilir" ON public.forum_threads
FOR DELETE TO authenticated
USING (
  auth.uid() = author_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role = 'admin'
  )
);

-- forum_replies RLS
DROP POLICY IF EXISTS "Herkes forum yanıtlarını okuyabilir" ON public.forum_replies;
CREATE POLICY "Herkes forum yanıtlarını okuyabilir" ON public.forum_replies
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Giriş yapanlar kilitli olmayan konulara yanıt yazabilir" ON public.forum_replies;
CREATE POLICY "Giriş yapanlar kilitli olmayan konulara yanıt yazabilir" ON public.forum_replies
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = author_id
  AND EXISTS (
    SELECT 1 FROM public.forum_threads
    WHERE id = thread_id AND is_locked = false
  )
);

DROP POLICY IF EXISTS "Yazar veya admin yanıtı silebilir" ON public.forum_replies;
CREATE POLICY "Yazar veya admin yanıtı silebilir" ON public.forum_replies
FOR DELETE TO authenticated
USING (
  auth.uid() = author_id
  OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role = 'admin'
  )
);

-- forum_likes RLS
DROP POLICY IF EXISTS "Herkes forum beğenilerini görebilir" ON public.forum_likes;
CREATE POLICY "Herkes forum beğenilerini görebilir" ON public.forum_likes
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Giriş yapanlar beğeni ekleyebilir" ON public.forum_likes;
CREATE POLICY "Giriş yapanlar beğeni ekleyebilir" ON public.forum_likes
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Kullanıcı kendi beğenisini kaldırabilir" ON public.forum_likes;
CREATE POLICY "Kullanıcı kendi beğenisini kaldırabilir" ON public.forum_likes
FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- forum_bookmarks RLS
DROP POLICY IF EXISTS "Kullanıcı kendi kaydettiklerini görebilir" ON public.forum_bookmarks;
CREATE POLICY "Kullanıcı kendi kaydettiklerini görebilir" ON public.forum_bookmarks
FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Giriş yapanlar konu kaydedebilir" ON public.forum_bookmarks;
CREATE POLICY "Giriş yapanlar konu kaydedebilir" ON public.forum_bookmarks
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Kullanıcı kendi kaydını kaldırabilir" ON public.forum_bookmarks;
CREATE POLICY "Kullanıcı kendi kaydını kaldırabilir" ON public.forum_bookmarks
FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- forum-uploads Storage Bucket & RLS
INSERT INTO storage.buckets (id, name, public)
VALUES ('forum-uploads', 'forum-uploads', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view forum-uploads" ON storage.objects;
CREATE POLICY "Public can view forum-uploads" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'forum-uploads');

DROP POLICY IF EXISTS "Authenticated users can upload to forum-uploads" ON storage.objects;
CREATE POLICY "Authenticated users can upload to forum-uploads" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'forum-uploads');

DROP POLICY IF EXISTS "Owner or admin can delete forum-uploads" ON storage.objects;
CREATE POLICY "Owner or admin can delete forum-uploads" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'forum-uploads'
  AND (
    auth.uid() = owner
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND platform_role = 'admin'
    )
  )
);

-- avatars Storage Bucket & RLS (Kullanıcılar yalnızca kendi {user.id}/... klasörünü yönetebilir)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view avatars" ON storage.objects;
CREATE POLICY "Public can view avatars" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload own avatars" ON storage.objects;
CREATE POLICY "Users can upload own avatars" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can update own avatars" ON storage.objects;
CREATE POLICY "Users can update own avatars" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can delete own avatars" ON storage.objects;
CREATE POLICY "Users can delete own avatars" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- ----------------------------------------------------------------------------
-- 19. TAKİP SİSTEMİ & KARŞILIKLI TAKİPLEŞENLERE ÖZEL MESAJLAŞMA (FOLLOWS & DIRECT_MESSAGES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follows (
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT follows_no_self_follow CHECK (follower_id <> following_id)
);

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(trim(content)) > 0),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT dm_no_self_message CHECK (sender_id <> receiver_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_follower_id ON public.follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following_id ON public.follows(following_id);
CREATE INDEX IF NOT EXISTS idx_direct_messages_pair ON public.direct_messages(sender_id, receiver_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_direct_messages_receiver_unread ON public.direct_messages(receiver_id, is_read);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

-- follows RLS
DROP POLICY IF EXISTS "Herkes takip ilişkilerini görebilir" ON public.follows;
CREATE POLICY "Herkes takip ilişkilerini görebilir" ON public.follows
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Kullanıcı başkasını takip edebilir" ON public.follows;
CREATE POLICY "Kullanıcı başkasını takip edebilir" ON public.follows
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);

DROP POLICY IF EXISTS "Kullanıcı takipten çıkabilir" ON public.follows;
CREATE POLICY "Kullanıcı takipten çıkabilir" ON public.follows
FOR DELETE TO authenticated
USING (auth.uid() = follower_id);

-- direct_messages RLS (Sadece karşılıklı takipleşenler mesaj gönderebilir)
DROP POLICY IF EXISTS "Kullanıcı kendi mesajlarını okuyabilir" ON public.direct_messages;
CREATE POLICY "Kullanıcı kendi mesajlarını okuyabilir" ON public.direct_messages
FOR SELECT TO authenticated
USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Sadece karşılıklı takipleşenler mesaj gönderebilir" ON public.direct_messages;
CREATE POLICY "Sadece karşılıklı takipleşenler mesaj gönderebilir" ON public.direct_messages
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = sender_id
  AND sender_id <> receiver_id
  AND EXISTS (
    SELECT 1 FROM public.follows
    WHERE follower_id = sender_id AND following_id = receiver_id
  )
  AND EXISTS (
    SELECT 1 FROM public.follows
    WHERE follower_id = receiver_id AND following_id = sender_id
  )
);

DROP POLICY IF EXISTS "Alıcı mesajı okundu olarak işaretleyebilir" ON public.direct_messages;
CREATE POLICY "Alıcı mesajı okundu olarak işaretleyebilir" ON public.direct_messages
FOR UPDATE TO authenticated
USING (auth.uid() = receiver_id)
WITH CHECK (auth.uid() = receiver_id);

-- direct_messages için Supabase Realtime yayını
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'direct_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 20. HAKKIMIZDA EKİP ÜYELERİ (TEAM_MEMBERS) & AVATARS/TEAM RLS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name text NOT NULL,
  title text NOT NULL,
  bio text,
  avatar_url text,
  linkedin_url text,
  instagram_url text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_members_sort_order
  ON public.team_members(sort_order ASC, created_at ASC);

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Herkes ekip üyelerini okuyabilir" ON public.team_members;
CREATE POLICY "Herkes ekip üyelerini okuyabilir" ON public.team_members
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin ekip üyesi ekleyebilir" ON public.team_members;
CREATE POLICY "Admin ekip üyesi ekleyebilir" ON public.team_members
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admin ekip üyesi güncelleyebilir" ON public.team_members;
CREATE POLICY "Admin ekip üyesi güncelleyebilir" ON public.team_members
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admin ekip üyesi silebilir" ON public.team_members;
CREATE POLICY "Admin ekip üyesi silebilir" ON public.team_members
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

-- Adminlerin avatars/team/... klasörüne görsel yükleyebilmesi için Storage politikaları
DROP POLICY IF EXISTS "Admins can upload team avatars" ON storage.objects;
CREATE POLICY "Admins can upload team avatars" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = 'team'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can update team avatars" ON storage.objects;
CREATE POLICY "Admins can update team avatars" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = 'team'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

DROP POLICY IF EXISTS "Admins can delete team avatars" ON storage.objects;
CREATE POLICY "Admins can delete team avatars" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = 'team'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND platform_role IN ('admin', 'super_admin')
  )
);

-- ----------------------------------------------------------------------------
-- 21. ŞİKAYET / RAPORLAMA SİSTEMİ (REPORTS) & ORTAK ADMIN KONTROL FONKSİYONU
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND lower(trim(COALESCE(platform_role, ''))) IN ('admin', 'super_admin', 'founder', 'kurucu')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_staff_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND lower(trim(COALESCE(platform_role, ''))) IN ('admin', 'super_admin', 'founder', 'kurucu', 'moderator')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_staff_user() TO authenticated;

-- Adminlerin kullanıcı profillerinde doğrulama (is_verified) ve rol alanlarını güncelleyebilmesi
DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

-- Mevcut yetkili hesaplarda mavi tiki otomatik aktif et
UPDATE public.profiles
SET is_verified = true
WHERE lower(trim(COALESCE(platform_role, ''))) IN ('super_admin', 'admin', 'founder', 'kurucu', 'moderator')
  AND COALESCE(is_verified, false) = false;

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('post', 'forum_thread', 'forum_reply', 'user', 'other')),
  target_id text NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  admin_note text,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status_created_at
  ON public.reports(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reports_reporter_id
  ON public.reports(reporter_id);

CREATE INDEX IF NOT EXISTS idx_reports_target
  ON public.reports(target_type, target_id);

DROP TRIGGER IF EXISTS set_reports_updated_at ON public.reports;
CREATE TRIGGER set_reports_updated_at
BEFORE UPDATE ON public.reports
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can create own reports" ON public.reports;
CREATE POLICY "Users can create own reports"
ON public.reports FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can view own reports or admins view all" ON public.reports;
CREATE POLICY "Users can view own reports or admins view all"
ON public.reports FOR SELECT
TO authenticated
USING (auth.uid() = reporter_id OR public.is_staff_user());

DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports"
ON public.reports FOR UPDATE
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Admins can delete reports" ON public.reports;
CREATE POLICY "Admins can delete reports"
ON public.reports FOR DELETE
TO authenticated
USING (public.is_admin_user());

-- Moderatör & Admin forum moderasyon yetkileri (sabitleme, kilitleme, silme)
DROP POLICY IF EXISTS "Staff can moderate forum threads" ON public.forum_threads;
CREATE POLICY "Staff can moderate forum threads"
ON public.forum_threads FOR UPDATE
TO authenticated
USING (public.is_staff_user())
WITH CHECK (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can delete forum threads" ON public.forum_threads;
CREATE POLICY "Staff can delete forum threads"
ON public.forum_threads FOR DELETE
TO authenticated
USING (public.is_staff_user());

DROP POLICY IF EXISTS "Staff can delete forum replies" ON public.forum_replies;
CREATE POLICY "Staff can delete forum replies"
ON public.forum_replies FOR DELETE
TO authenticated
USING (public.is_staff_user());

-- ============================================================================
-- NOT: İlk kullanıcıyı süper yönetici yapmak için kullanıcı kayıt olduktan
-- sonra aşağıdaki komutu kendi UUID veya e-posta adresinizle çalıştırın:
--
-- UPDATE public.profiles
-- SET platform_role = 'super_admin'
-- WHERE email = 'sizin@epostaniz.com';
-- ============================================================================
