export type TeamCardItem = {
  id: string;
  title: string;
  badge: string;
  description: string;
};

export type TeamMember = {
  id: string;
  full_name: string;
  title: string;
  bio: string | null;
  avatar_url: string | null;
  linkedin_url: string | null;
  instagram_url: string | null;
  sort_order: number;
  created_at: string;
};

export function normalizeExternalUrl(url?: string | null): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export type SiteAboutContent = {
  title: string;
  subtitle: string;
  story_title: string;
  story: string;
  mission_title: string;
  mission: string;
  vision_title: string;
  vision: string;
  team_title: string;
  team_subtitle: string;
  team_cards: TeamCardItem[];
  cta_title: string;
  cta_description: string;
  cta_button_text: string;
  cta_button_link: string;
};

export const DEFAULT_TEAM_CARDS: TeamCardItem[] = [
  {
    id: 'team-founders',
    title: 'Kurucu Ekip',
    badge: 'Platform Geliştiricileri',
    description:
      "unirny'nin temelini atan, teknik altyapıyı kodlayan ve vizyonu belirleyen çekirdek geliştirici kadromuz.",
  },
  {
    id: 'team-leaders',
    title: 'Topluluk Liderleri',
    badge: 'Etkinlik & Organizasyon',
    description:
      "Buluşmalar, hackathonlar ve eğitim bootcamp'lerini organize eden, üyeler arası etkileşimi sıcak tutan ekibimiz.",
  },
  {
    id: 'team-moderation',
    title: 'Moderasyon',
    badge: 'Güvenlik & Kalite',
    description:
      'Platformdaki proje ilanlarını, toplulukları ve mentörlük taleplerini denetleyerek güvenli ve nezih bir ortam sağlayan moderatörlerimiz.',
  },
];

export const DEFAULT_SITE_ABOUT: SiteAboutContent = {
  title: 'Hakkımızda',
  subtitle:
    'unirny, üniversite öğrencilerinin fikirlerini projelere dönüştürdüğü, ekipler kurduğu ve deneyimli mentörlerle buluştuğu yenilikçi bir topluluk platformudur.',
  story_title: 'Biz Kimiz & Hikayemiz',
  story:
    'unirny, üniversite ekosistemini pratik, inovatif ve üretken bir kuluçka merkezine dönüştürmek amacıyla kurulmuştur. Öğrencilerin derslerde öğrendiklerini gerçek projelere aktarabilmesini ve sektör profesyonelleriyle erken aşamada bağ kurmasını hedefliyoruz.',
  mission_title: 'Misyonumuz',
  mission:
    'Akademik sınırların ötesine geçerek öğrencileri pratik ve inovatif projeler etrafında birleştirmek. Teknolojiyi ve işbirliğini kullanarak, üniversite ekosistemini üretken bir kuluçka merkezine dönüştürmek istiyoruz.',
  vision_title: 'Vizyonumuz',
  vision:
    'Sadece bir üniversite kulübü değil, binlerce öğrencinin kariyer yolculuğuna yön veren, start-up ruhunu kampüs kültürüne entegre eden global standartlarda bir yetenek platformu olmak.',
  team_title: 'Ekibimiz ve Yapılanma',
  team_subtitle:
    'Topluluğumuz, işini tutkuyla yapan gönüllü öğrenciler ve profesyonel mentörlerden oluşmaktadır.',
  team_cards: DEFAULT_TEAM_CARDS,
  cta_title: 'Sen de Aramıza Katıl!',
  cta_description:
    'Fikrini projeye dönüştürmek, yeteneklerine uygun bir ekip bulmak veya deneyimlerini paylaşmak için hemen topluluğumuzun bir parçası ol.',
  cta_button_text: 'Topluluğa Katıl',
  cta_button_link: '/register',
};

function parseTeamCards(rawCards: unknown): TeamCardItem[] {
  let parsed = rawCards;
  if (typeof rawCards === 'string') {
    try {
      parsed = JSON.parse(rawCards);
    } catch {
      return DEFAULT_TEAM_CARDS;
    }
  }

  if (!Array.isArray(parsed)) {
    return DEFAULT_TEAM_CARDS;
  }

  const validCards = parsed
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id : `team-card-${idx + 1}`,
      title: typeof item.title === 'string' ? item.title : '',
      badge: typeof item.badge === 'string' ? item.badge : '',
      description: typeof item.description === 'string' ? item.description : '',
    }));

  return validCards;
}

export function normalizeSiteAbout(raw: Record<string, any> | null | undefined): SiteAboutContent {
  if (!raw) {
    return {
      ...DEFAULT_SITE_ABOUT,
      team_cards: DEFAULT_TEAM_CARDS.map((c) => ({ ...c })),
    };
  }

  const hasTeamCardsColumn = raw.team_cards !== null && raw.team_cards !== undefined;

  return {
    title: raw.title?.trim() || DEFAULT_SITE_ABOUT.title,
    subtitle: raw.subtitle ?? DEFAULT_SITE_ABOUT.subtitle,
    story_title: raw.story_title?.trim() || DEFAULT_SITE_ABOUT.story_title,
    story: raw.story || raw.content || DEFAULT_SITE_ABOUT.story,
    mission_title: raw.mission_title?.trim() || DEFAULT_SITE_ABOUT.mission_title,
    mission: raw.mission ?? DEFAULT_SITE_ABOUT.mission,
    vision_title: raw.vision_title?.trim() || DEFAULT_SITE_ABOUT.vision_title,
    vision: raw.vision ?? DEFAULT_SITE_ABOUT.vision,
    team_title: raw.team_title?.trim() || DEFAULT_SITE_ABOUT.team_title,
    team_subtitle: raw.team_subtitle ?? DEFAULT_SITE_ABOUT.team_subtitle,
    team_cards: hasTeamCardsColumn
      ? parseTeamCards(raw.team_cards)
      : DEFAULT_TEAM_CARDS.map((c) => ({ ...c })),
    cta_title: raw.cta_title?.trim() || DEFAULT_SITE_ABOUT.cta_title,
    cta_description: raw.cta_description ?? DEFAULT_SITE_ABOUT.cta_description,
    cta_button_text:
      'cta_button_text' in raw ? (raw.cta_button_text ?? '') : DEFAULT_SITE_ABOUT.cta_button_text,
    cta_button_link:
      'cta_button_link' in raw ? (raw.cta_button_link ?? '') : DEFAULT_SITE_ABOUT.cta_button_link,
  };
}
