import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CalendarIcon, MapPinIcon, ArrowRight } from 'lucide-react';
import AnnouncementBanner from '@/components/common/AnnouncementBanner';
import { PollsAndGiveawaysSection } from '@/components/home/PollsAndGiveawaysSection';
import { createClient } from '@/utils/supabase/server';
import { getServerAuthContext } from '@/lib/auth-server';
import {
  getGiveawayWinnerIds,
  type PollEntry,
  type PollGiveaway,
  type PollUserProfile,
} from '@/lib/polls';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();

  const [
    { user },
    { data: events },
    { data: announcements },
    { data: showcaseItems },
    { data: pollsData },
  ] = await Promise.all([
    getServerAuthContext(),
    supabase
      .from('events')
      .select('id, title, category, event_date, location, description, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('announcements')
      .select('id, title, content, type, is_active, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('showcase_items')
      .select('id, title, description, metric, link, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('polls_giveaways')
      .select(
        'id, type, title, description, options, button_text, ends_at, is_active, winner_count, winner_ids, winner_user_id, created_at'
      )
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const eventsList = events || [];
  // Aktif olanları filtrele (is_active null veya undefined ise de göster)
  const announcementsList = (announcements || []).filter((a: any) => a.is_active !== false);
  const showcaseList = showcaseItems || [];
  const activePolls = (pollsData || []) as PollGiveaway[];

  let pollEntriesList: PollEntry[] = [];
  const winnerProfiles: Record<string, PollUserProfile> = {};

  if (activePolls.length > 0) {
    const pollIds = activePolls.map((p) => p.id);
    const winnerIds = Array.from(
      new Set(activePolls.flatMap((p) => getGiveawayWinnerIds(p)))
    );

    const [{ data: entriesData }, winnersRes] = await Promise.all([
      supabase.from('poll_entries').select('id, poll_id, user_id, selected_option, created_at').in('poll_id', pollIds),
      winnerIds.length > 0
        ? supabase.from('profiles').select('id, name, avatar_url, avatar').in('id', winnerIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    pollEntriesList = (entriesData || []) as PollEntry[];
    (winnersRes.data || []).forEach((prof: any) => {
      winnerProfiles[prof.id] = prof;
    });
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-16">
      <AnnouncementBanner />
      {/* Hero Section */}
      <section className="text-center space-y-6 py-8 sm:py-12 md:py-24">
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight mb-4 sm:mb-6 break-words">
          unirny <span className="text-primary">Topluluk Platformu</span>
        </h1>
        <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
          Projeler üretin, yeni insanlarla tanışın ve mentörlük süreçleriyle kariyerinize yön verin.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 max-w-md sm:max-w-none mx-auto">
          <Button render={<Link href="/feed" />} size="lg" className="w-full sm:w-auto">
            Hemen Başla
          </Button>
          <Button variant="outline" size="lg" render={<Link href="/about" />} className="w-full sm:w-auto">
            Daha Fazla Bilgi
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
        {/* Etkinlik Takvimi */}
        <section className="space-y-6 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Yaklaşan Etkinlikler</h2>
            <Link href="/events" className="text-sm font-medium text-primary hover:underline flex items-center gap-1 shrink-0">
              Tümünü Gör <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid gap-4">
            {eventsList.length === 0 ? (
              <Card className="p-8 text-center border-dashed">
                <p className="text-sm text-muted-foreground">Yaklaşan etkinlik bulunmuyor.</p>
              </Card>
            ) : (
              eventsList.map((event: any) => {
                const eventDateVal = event.event_date || event.date;
                return (
                  <Card key={event.id} className="hover:border-primary/40 transition-colors overflow-hidden">
                    <CardHeader>
                      <div className="flex justify-between items-start gap-2">
                        <CardTitle className="text-lg sm:text-xl break-words min-w-0">{event.title}</CardTitle>
                        <Badge variant={event.category === 'Online' || event.type === 'Online' ? 'secondary' : 'default'} className="shrink-0">
                          {event.category || event.type || 'Etkinlik'}
                        </Badge>
                      </div>
                      {eventDateVal && (
                        <CardDescription className="flex items-center gap-2 mt-2">
                          <CalendarIcon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{new Date(eventDateVal).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                        </CardDescription>
                      )}
                      {event.location && (
                        <CardDescription className="flex items-center gap-2 min-w-0">
                          <MapPinIcon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </CardDescription>
                      )}
                    </CardHeader>
                    {event.description && (
                      <CardContent>
                        <p className="text-sm text-muted-foreground line-clamp-2 break-words">{event.description}</p>
                        {event.speaker && (
                          <p className="text-sm font-medium mt-2 break-words">Konuşmacı: {event.speaker}</p>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        </section>

        {/* Duyurular Panosu */}
        <section className="space-y-6 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Duyurular Panosu</h2>
          </div>
          <div className="grid gap-4">
            {announcementsList.length === 0 ? (
              <Card className="p-8 text-center border-dashed">
                <p className="text-sm text-muted-foreground">Aktif duyuru bulunmuyor.</p>
              </Card>
            ) : (
              announcementsList.map((announcement: any) => (
                <Card key={announcement.id} className="hover:border-primary/40 transition-colors overflow-hidden">
                  <CardHeader>
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-lg break-words min-w-0">{announcement.title}</CardTitle>
                      <Badge variant={announcement.type === 'warning' || announcement.priority === 'High' ? 'destructive' : 'secondary'} className="shrink-0">
                        {announcement.type === 'warning' ? 'Uyarı' : announcement.type === 'info' ? 'Bilgi' : (announcement.type || 'Duyuru')}
                      </Badge>
                    </div>
                    {announcement.created_at && (
                      <CardDescription>
                        {new Date(announcement.created_at).toLocaleDateString('tr-TR')}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground break-words">{announcement.content}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Oylamalar & Çekilişler */}
      <PollsAndGiveawaysSection
        initialItems={activePolls}
        initialEntries={pollEntriesList}
        winnerProfiles={winnerProfiles}
        currentUserId={user?.id || null}
      />

      {/* Faaliyet Vitrini (Neler Yaptık?) */}
      <section className="space-y-6 pt-8">
        <div className="text-center space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Neler Yaptık?</h2>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            Topluluğumuz bünyesinde hayata geçirilen projeler, etkinlikler ve kazanımlar.
          </p>
        </div>

        {showcaseList.length === 0 ? (
          <Card className="p-8 text-center border-dashed max-w-lg mx-auto">
            <p className="text-sm text-muted-foreground">Henüz vitrin içeriği eklenmedi.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {showcaseList.map((item: any) => (
              <Card key={item.id} className="hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden">
                <CardHeader>
                  <div className="flex justify-between items-start gap-2">
                    <CardTitle className="text-lg font-semibold break-words min-w-0">{item.title}</CardTitle>
                    {item.metric && (
                      <Badge variant="secondary" className="font-bold text-primary bg-primary/10 shrink-0 max-w-[45%] truncate">
                        {item.metric}
                      </Badge>
                    )}
                  </div>
                  {item.description && (
                    <CardDescription className="text-sm leading-relaxed mt-2 line-clamp-3 break-words">
                      {item.description}
                    </CardDescription>
                  )}
                </CardHeader>
                {item.link && (
                  <CardContent className="pt-0">
                    <Button render={<Link href={item.link} />} variant="link" size="sm" className="px-0 text-primary flex items-center gap-1">
                      İncele <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
