-- =========================================
-- unirny - Sprint 19 Migration Script
-- site_about (Hakkımızda) Tam Kapsamlı Dinamik Alanlar
-- =========================================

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

-- Mevcut satırda NULL kalan yeni alanları varsayılanlarla doldur
UPDATE public.site_about
SET
  story_title = COALESCE(story_title, 'Biz Kimiz & Hikayemiz'),
  mission_title = COALESCE(mission_title, 'Misyonumuz'),
  vision_title = COALESCE(vision_title, 'Vizyonumuz'),
  team_title = COALESCE(team_title, 'Ekibimiz ve Yapılanma'),
  team_subtitle = COALESCE(team_subtitle, 'Topluluğumuz, işini tutkuyla yapan gönüllü öğrenciler ve profesyonel mentörlerden oluşmaktadır.'),
  team_cards = COALESCE(team_cards, '[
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
  ]'::jsonb),
  cta_title = COALESCE(cta_title, 'Sen de Aramıza Katıl!'),
  cta_description = COALESCE(cta_description, 'Fikrini projeye dönüştürmek, yeteneklerine uygun bir ekip bulmak veya deneyimlerini paylaşmak için hemen topluluğumuzun bir parçası ol.'),
  cta_button_text = COALESCE(cta_button_text, 'Topluluğa Katıl'),
  cta_button_link = COALESCE(cta_button_link, '/register')
WHERE id = 1;
