-- sprint18_legal_compliance_migration.sql
-- KVKK, Kullanım Koşulları ve Ticari İleti/Bilgilendirme Onay Alanları

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS kvkk_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false;

-- auth.users metadata'sındaki onay zaman damgalarını ve pazarlama iznini
-- profiles kaydı oluşturulurken otomatik olarak eşitle (e-posta doğrulaması açık olsa bile çalışır).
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

