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
import { Button } from '@/components/ui/button';
import { createClient } from '@/utils/supabase/server';
import { normalizeSiteAbout } from '@/lib/about';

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
  const { data: aboutData } = await supabase
    .from('site_about')
    .select('*')
    .limit(1)
    .maybeSingle();

  const about = normalizeSiteAbout(aboutData);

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
