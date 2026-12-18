import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Layers,
  Lightbulb,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { InstagramIcon, LinkedInIcon } from '@/components/common/SocialIcons';
import { createClient } from '@/utils/supabase/server';
import { normalizeExternalUrl, normalizeSiteAbout, type TeamMember } from '@/lib/about';
import { getInitials } from '@/lib/avatar';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const TEAM_CARD_STYLES = [
  {
    icon: Rocket,
    wrapperClass: 'bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400',
  },
  {
    icon: Users,
    wrapperClass: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: ShieldCheck,
    wrapperClass: 'bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400',
  },
  {
    icon: Sparkles,
    wrapperClass: 'bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400',
  },
  {
    icon: Layers,
    wrapperClass: 'bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
  },
];

export default async function AboutPage() {
  const supabase = await createClient();
  const [{ data: aboutData }, { data: teamMembersData }] = await Promise.all([
    supabase.from('site_about').select('*').limit(1).maybeSingle(),
    supabase
      .from('team_members')
      .select('id, full_name, title, bio, avatar_url, linkedin_url, instagram_url, sort_order, created_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);

  const about = normalizeSiteAbout(aboutData);
  const teamMembers = (teamMembersData || []) as TeamMember[];

  return (
    <div className="container mx-auto px-4 py-12 sm:py-16 max-w-6xl space-y-14 sm:space-y-20">
      {/* 1. Hero Section */}
      <section className="text-center space-y-4 sm:space-y-6">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight break-words">
          {about.title}
        </h1>
        {about.subtitle && (
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto break-words">
            {about.subtitle}
          </p>
        )}
      </section>

      {/* 2. Hikaye / Biz Kimiz Bölümü */}
      {about.story && (
        <section className="bg-card border rounded-2xl p-6 sm:p-8 md:p-12 shadow-sm space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight break-words">
              {about.story_title}
            </h2>
          </div>
          <p className="text-muted-foreground leading-relaxed text-sm sm:text-base md:text-lg whitespace-pre-line break-words">
            {about.story}
          </p>
        </section>
      )}

      {/* Misyon & Vizyon */}
      {(about.mission || about.vision) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {about.mission && (
            <Card className="border-primary/20 bg-primary/5">
              <CardHeader>
                <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mb-4">
                  <Target className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="text-xl sm:text-2xl break-words">
                  {about.mission_title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground leading-relaxed text-sm sm:text-base whitespace-pre-line break-words">
                {about.mission}
              </CardContent>
            </Card>
          )}

          {about.vision && (
            <Card className="border-secondary/20 bg-secondary/5">
              <CardHeader>
                <div className="w-12 h-12 bg-secondary/20 rounded-full flex items-center justify-center mb-4">
                  <Lightbulb className="w-6 h-6 text-secondary-foreground" />
                </div>
                <CardTitle className="text-xl sm:text-2xl break-words">
                  {about.vision_title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground leading-relaxed text-sm sm:text-base whitespace-pre-line break-words">
                {about.vision}
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {/* 3. Ekip & Yapılanma */}
      {about.team_cards.length > 0 && (
        <section className="space-y-8 sm:space-y-10">
          <div className="text-center space-y-3 sm:space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">
              {about.team_title}
            </h2>
            {about.team_subtitle && (
              <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto break-words">
                {about.team_subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {about.team_cards.map((card, index) => {
              const style = TEAM_CARD_STYLES[index % TEAM_CARD_STYLES.length];
              const Icon = style.icon;
              return (
                <Card key={card.id} className="overflow-hidden">
                  <CardHeader className="text-center pb-2">
                    <div
                      className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${style.wrapperClass}`}
                    >
                      <Icon className="w-8 h-8" />
                    </div>
                    <CardTitle className="break-words">{card.title}</CardTitle>
                    {card.badge && (
                      <CardDescription className="break-words">{card.badge}</CardDescription>
                    )}
                  </CardHeader>
                  {card.description && (
                    <CardContent className="text-center text-sm text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                      {card.description}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* 3.5 Ekip Üyeleri / Kişiler (team_members) */}
      {teamMembers.length > 0 && (
        <section className="space-y-8 sm:space-y-10">
          <div className="text-center space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">
              Ekip Üyelerimiz
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto break-words">
              unirny topluluğuna yön veren ve emeğini paylaşan ekip arkadaşlarımızla tanışın.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {teamMembers.map((member) => {
              const linkedinHref = normalizeExternalUrl(member.linkedin_url);
              const instagramHref = normalizeExternalUrl(member.instagram_url);

              return (
                <Card
                  key={member.id}
                  className="group flex flex-col justify-between rounded-2xl border border-black/5 dark:border-white/8 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_8px_rgba(0,0,0,0.28)]"
                >
                  <CardContent className="flex flex-1 flex-col items-center p-6 text-center">
                    <Avatar className="h-24 w-24 mb-4 ring-2 ring-primary/15 shadow-sm transition-transform duration-200 group-hover:scale-[1.03]">
                      {member.avatar_url && (
                        <AvatarImage
                          src={member.avatar_url}
                          alt={member.full_name}
                          className="object-cover"
                        />
                      )}
                      <AvatarFallback className="bg-primary/12 text-2xl font-bold tracking-tight text-primary">
                        {getInitials(member.full_name)}
                      </AvatarFallback>
                    </Avatar>

                    <h3 className="text-lg font-bold tracking-tight text-foreground break-words">
                      {member.full_name}
                    </h3>

                    <Badge
                      variant="secondary"
                      className="mt-1.5 rounded-full bg-primary/10 text-primary border-0 font-medium"
                    >
                      {member.title}
                    </Badge>

                    {member.bio && (
                      <p className="mt-3.5 text-sm text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                        {member.bio}
                      </p>
                    )}

                    {(linkedinHref || instagramHref) && (
                      <div className="mt-auto flex items-center justify-center gap-2 pt-5">
                        {linkedinHref && (
                          <a
                            href={linkedinHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${member.full_name} LinkedIn profili`}
                            title="LinkedIn"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/8 dark:border-white/10 bg-muted/40 text-muted-foreground transition-all duration-150 hover:bg-primary/10 hover:text-primary active:scale-95"
                          >
                            <LinkedInIcon className="h-4 w-4" />
                          </a>
                        )}
                        {instagramHref && (
                          <a
                            href={instagramHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${member.full_name} Instagram profili`}
                            title="Instagram"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/8 dark:border-white/10 bg-muted/40 text-muted-foreground transition-all duration-150 hover:bg-rose-500/10 hover:text-rose-500 active:scale-95"
                          >
                            <InstagramIcon className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Alt Çağrı (CTA) */}
      {(about.cta_title || about.cta_description) && (
        <section className="bg-muted/40 border rounded-2xl p-6 sm:p-8 md:p-12 text-center space-y-5">
          {about.cta_title && (
            <h2 className="text-2xl md:text-3xl font-bold break-words">{about.cta_title}</h2>
          )}
          {about.cta_description && (
            <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto whitespace-pre-line break-words">
              {about.cta_description}
            </p>
          )}
          {about.cta_button_text && about.cta_button_link && (
            <div className="pt-1">
              <Button
                size="lg"
                className="w-full sm:w-auto"
                render={<Link href={about.cta_button_link} />}
              >
                {about.cta_button_text}
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
