'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import {
  DEFAULT_SITE_ABOUT,
  normalizeSiteAbout,
  type SiteAboutContent,
  type TeamCardItem,
} from '@/lib/about';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TeamMembersManager } from '@/components/admin/TeamMembersManager';

type AboutManagementTabProps = {
  initialData?: Record<string, any> | null;
  initialAboutId?: string | null;
  onSaved?: (saved: SiteAboutContent, id: string | null) => void;
};

export function AboutManagementTab({
  initialData,
  initialAboutId,
  onSaved,
}: AboutManagementTabProps) {
  const supabase = useMemo(() => createClient(), []);
  const normalizedInitial = useMemo(() => normalizeSiteAbout(initialData), [initialData]);

  const [aboutId, setAboutId] = useState<string | null>(
    initialAboutId ?? initialData?.id ?? null
  );
  const [form, setForm] = useState<SiteAboutContent>(normalizedInitial);
  const [lastCommitted, setLastCommitted] = useState<SiteAboutContent>(normalizedInitial);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const next = normalizeSiteAbout(initialData);
    setForm(next);
    setLastCommitted(next);
    setAboutId(initialAboutId ?? initialData?.id ?? null);
  }, [initialData, initialAboutId]);

  const updateField = <K extends keyof SiteAboutContent>(key: K, value: SiteAboutContent[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddTeamCard = () => {
    const newCard: TeamCardItem = {
      id: `team-${Date.now()}`,
      title: '',
      badge: '',
      description: '',
    };
    setForm((prev) => ({
      ...prev,
      team_cards: [...prev.team_cards, newCard],
    }));
  };

  const handleUpdateTeamCard = (
    id: string,
    field: keyof Omit<TeamCardItem, 'id'>,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      team_cards: prev.team_cards.map((card) =>
        card.id === id ? { ...card, [field]: value } : card
      ),
    }));
  };

  const handleRemoveTeamCard = (id: string) => {
    setForm((prev) => ({
      ...prev,
      team_cards: prev.team_cards.filter((card) => card.id !== id),
    }));
  };

  const handleMoveTeamCard = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    setForm((prev) => {
      if (targetIndex < 0 || targetIndex >= prev.team_cards.length) return prev;
      const nextCards = [...prev.team_cards];
      const [moved] = nextCards.splice(index, 1);
      nextCards.splice(targetIndex, 0, moved);
      return { ...prev, team_cards: nextCards };
    });
  };

  const handleRestoreDefaults = () => {
    if (!window.confirm('Form alanlarını varsayılan şablon metinlerine döndürmek istiyor musunuz? (Kaydet butonuna basana kadar yayınlanmaz)')) {
      return;
    }
    setForm({
      ...DEFAULT_SITE_ABOUT,
      team_cards: DEFAULT_SITE_ABOUT.team_cards.map((c) => ({ ...c })),
    });
    toast.info('Varsayılan metinler forma yüklendi. Yayınlamak için Kaydet butonuna basın.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Lütfen sayfa ana başlığını girin.');
      return;
    }

    const cleanedCards: TeamCardItem[] = form.team_cards
      .map((card, idx) => ({
        id: card.id || `team-card-${idx + 1}`,
        title: card.title.trim(),
        badge: card.badge.trim(),
        description: card.description.trim(),
      }))
      .filter((card) => card.title || card.badge || card.description);

    const optimisticData: SiteAboutContent = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      story_title: form.story_title.trim() || DEFAULT_SITE_ABOUT.story_title,
      story: form.story.trim(),
      mission_title: form.mission_title.trim() || DEFAULT_SITE_ABOUT.mission_title,
      mission: form.mission.trim(),
      vision_title: form.vision_title.trim() || DEFAULT_SITE_ABOUT.vision_title,
      vision: form.vision.trim(),
      team_title: form.team_title.trim() || DEFAULT_SITE_ABOUT.team_title,
      team_subtitle: form.team_subtitle.trim(),
      team_cards: cleanedCards,
      cta_title: form.cta_title.trim() || DEFAULT_SITE_ABOUT.cta_title,
      cta_description: form.cta_description.trim(),
      cta_button_text: form.cta_button_text.trim(),
      cta_button_link: form.cta_button_link.trim(),
    };

    const previousSnapshot = lastCommitted;

    // Optimistic UI: Formu temizlenmiş son haliyle anında güncelle
    setForm(optimisticData);
    setIsSubmitting(true);

    try {
      const payload = {
        title: optimisticData.title,
        subtitle: optimisticData.subtitle || null,
        story_title: optimisticData.story_title,
        story: optimisticData.story || null,
        mission_title: optimisticData.mission_title,
        mission: optimisticData.mission || null,
        vision_title: optimisticData.vision_title,
        vision: optimisticData.vision || null,
        team_title: optimisticData.team_title,
        team_subtitle: optimisticData.team_subtitle || null,
        team_cards: optimisticData.team_cards,
        cta_title: optimisticData.cta_title,
        cta_description: optimisticData.cta_description || null,
        cta_button_text: optimisticData.cta_button_text || null,
        cta_button_link: optimisticData.cta_button_link || null,
        updated_at: new Date().toISOString(),
      };

      let targetId = aboutId;
      if (!targetId) {
        const { data: existingRow } = await supabase
          .from('site_about')
          .select('id')
          .limit(1)
          .maybeSingle();

        if (existingRow?.id) {
          targetId = existingRow.id;
          setAboutId(existingRow.id);
        }
      }

      if (targetId) {
        const { data: updatedRow, error } = await supabase
          .from('site_about')
          .update(payload)
          .eq('id', targetId)
          .select()
          .single();

        if (error) {
          setForm(previousSnapshot);
          toast.error('Hakkımızda sayfası güncellenemedi: ' + error.message);
          return;
        }

        const resolvedId = updatedRow?.id ?? targetId;
        setAboutId(resolvedId);
        setLastCommitted(optimisticData);
        onSaved?.(optimisticData, resolvedId);
        toast.success('Hakkımızda sayfası başarıyla güncellendi ve yayınlandı.');
      } else {
        const { data: insertedRow, error } = await supabase
          .from('site_about')
          .insert(payload)
          .select()
          .single();

        if (error) {
          setForm(previousSnapshot);
          toast.error('Hakkımızda kaydı oluşturulamadı: ' + error.message);
          return;
        }

        const newId = insertedRow?.id ?? null;
        setAboutId(newId);
        setLastCommitted(optimisticData);
        onSaved?.(optimisticData, newId);
        toast.success('Hakkımızda sayfası oluşturuldu ve yayınlandı.');
      }
    } catch (err: any) {
      setForm(previousSnapshot);
      toast.error('Beklenmeyen bir hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Ekip / Kişiler Yönetimi (team_members) */}
      <TeamMembersManager />

      <Card className="border-purple-200 dark:border-purple-900/40">
      <CardHeader className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Badge className="bg-purple-600 text-white inline-flex items-center gap-1 font-semibold w-fit">
              <Sparkles className="w-3 h-3" />
              Süper Yönetici Yetkisi
            </Badge>
            <CardTitle className="text-xl">Hakkımızda Sayfası İçerik Yönetimi</CardTitle>
            <CardDescription>
              Bu form üzerinden yapılan düzenlemeler doğrudan <code>/about</code> sayfasında
              yayınlanır. Tüm başlıklar, ekip kartları ve alt çağrı alanı buradan yönetilebilir.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestoreDefaults}
              disabled={isSubmitting}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Varsayılana Dön
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              render={<Link href="/about" target="_blank" rel="noopener noreferrer" />}
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
              /about Önizle
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSave} className="space-y-8">
          {/* 1. ÜST ALAN (HERO) */}
          <section className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-4">
            <div className="border-b pb-2.5">
              <h3 className="text-base font-semibold">1. Üst Alan (Hero)</h3>
              <p className="text-xs text-muted-foreground">
                Sayfanın en üstünde görünen ana başlık ve giriş özeti.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Sayfa Ana Başlığı *</label>
              <Input
                placeholder="Örn: Hakkımızda"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                className="text-base sm:text-sm"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Alt Başlık (Hero Özeti)</label>
              <Textarea
                placeholder="unirny, üniversite öğrencilerinin fikirlerini projelere dönüştürdüğü..."
                value={form.subtitle}
                onChange={(e) => updateField('subtitle', e.target.value)}
                rows={3}
                className="text-base sm:text-sm"
              />
            </div>
          </section>

          {/* 2. HİKAYE, MİSYON & VİZYON */}
          <section className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-5">
            <div className="border-b pb-2.5">
              <h3 className="text-base font-semibold">2. Hikaye, Misyon &amp; Vizyon</h3>
              <p className="text-xs text-muted-foreground">
                Hikaye, misyon ve vizyon bölümlerinin hem başlıklarını hem içeriklerini düzenleyin.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Hikaye Bölümü Başlığı</label>
                <Input
                  placeholder="Biz Kimiz & Hikayemiz"
                  value={form.story_title}
                  onChange={(e) => updateField('story_title', e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Hikaye Metni</label>
                <Textarea
                  placeholder="Platformun kuruluş hikayesi, amacı ve ekosisteme katkıları..."
                  value={form.story}
                  onChange={(e) => updateField('story', e.target.value)}
                  rows={5}
                  className="text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t">
              <div className="space-y-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Misyon Başlığı</label>
                  <Input
                    placeholder="Misyonumuz"
                    value={form.mission_title}
                    onChange={(e) => updateField('mission_title', e.target.value)}
                    className="text-base sm:text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Misyon İçeriği</label>
                  <Textarea
                    placeholder="Akademik sınırların ötesine geçerek öğrencileri pratik projeler etrafında birleştirmek..."
                    value={form.mission}
                    onChange={(e) => updateField('mission', e.target.value)}
                    rows={4}
                    className="text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Vizyon Başlığı</label>
                  <Input
                    placeholder="Vizyonumuz"
                    value={form.vision_title}
                    onChange={(e) => updateField('vision_title', e.target.value)}
                    className="text-base sm:text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Vizyon İçeriği</label>
                  <Textarea
                    placeholder="Start-up kültürünü kampüse taşıyan global standartlarda bir yetenek platformu olmak..."
                    value={form.vision}
                    onChange={(e) => updateField('vision', e.target.value)}
                    rows={4}
                    className="text-base sm:text-sm"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 3. EKİBİMİZ VE YAPILANMA */}
          <section className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
              <div>
                <h3 className="text-base font-semibold">3. Ekibimiz ve Yapılanma</h3>
                <p className="text-xs text-muted-foreground">
                  Bölüm başlığı, alt açıklaması ve ekip kartlarını dinamik olarak ekleyin, sıralayın veya silin.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddTeamCard}
                className="w-full sm:w-auto shrink-0"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Yeni Ekip Kartı Ekle
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Ekip Bölümü Başlığı</label>
                <Input
                  placeholder="Ekibimiz ve Yapılanma"
                  value={form.team_title}
                  onChange={(e) => updateField('team_title', e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Ekip Bölümü Alt Açıklaması</label>
                <Input
                  placeholder="Topluluğumuz, işini tutkuyla yapan gönüllü öğrenciler ve profesyonel mentörlerden oluşmaktadır."
                  value={form.team_subtitle}
                  onChange={(e) => updateField('team_subtitle', e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-4">
              {form.team_cards.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Henüz ekip kartı eklenmemiş. &ldquo;Yeni Ekip Kartı Ekle&rdquo; butonunu kullanarak kart ekleyebilirsiniz.
                </div>
              ) : (
                form.team_cards.map((card, index) => (
                  <div
                    key={card.id}
                    className="rounded-xl border bg-background p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Ekip Kartı #{index + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={index === 0}
                          onClick={() => handleMoveTeamCard(index, -1)}
                          title="Yukarı Taşı"
                          aria-label="Yukarı Taşı"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          disabled={index === form.team_cards.length - 1}
                          onClick={() => handleMoveTeamCard(index, 1)}
                          title="Aşağı Taşı"
                          aria-label="Aşağı Taşı"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleRemoveTeamCard(card.id)}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          title="Kartı Sil"
                          aria-label="Kartı Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground">
                          Başlık
                        </label>
                        <Input
                          placeholder="Örn: Kurucu Ekip"
                          value={card.title}
                          onChange={(e) => handleUpdateTeamCard(card.id, 'title', e.target.value)}
                          className="text-base sm:text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground">
                          Rol / Alt Etiket
                        </label>
                        <Input
                          placeholder="Örn: Platform Geliştiricileri"
                          value={card.badge}
                          onChange={(e) => handleUpdateTeamCard(card.id, 'badge', e.target.value)}
                          className="text-base sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">
                        Açıklama
                      </label>
                      <Textarea
                        placeholder="Bu ekibin sorumlulukları ve rolü..."
                        value={card.description}
                        onChange={(e) =>
                          handleUpdateTeamCard(card.id, 'description', e.target.value)
                        }
                        rows={2}
                        className="text-base sm:text-sm"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 4. ALT ÇAĞRI (CTA) ALANI */}
          <section className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-4">
            <div className="border-b pb-2.5">
              <h3 className="text-base font-semibold">4. Alt Çağrı (CTA) Alanı</h3>
              <p className="text-xs text-muted-foreground">
                Sayfa sonundaki aksiyon çağrısı bloğu ve yönlendirme butonu.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">CTA Başlığı</label>
              <Input
                placeholder="Sen de Aramıza Katıl!"
                value={form.cta_title}
                onChange={(e) => updateField('cta_title', e.target.value)}
                className="text-base sm:text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">CTA Açıklaması</label>
              <Textarea
                placeholder="Fikrini projeye dönüştürmek, yeteneklerine uygun bir ekip bulmak..."
                value={form.cta_description}
                onChange={(e) => updateField('cta_description', e.target.value)}
                rows={3}
                className="text-base sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Buton Metni (Opsiyonel)</label>
                <Input
                  placeholder="Örn: Topluluğa Katıl veya Projeleri İncele"
                  value={form.cta_button_text}
                  onChange={(e) => updateField('cta_button_text', e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Buton Linki (Opsiyonel)</label>
                <Input
                  placeholder="Örn: /register veya /projects"
                  value={form.cta_button_link}
                  onChange={(e) => updateField('cta_button_link', e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700 text-white font-medium"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Kaydediliyor...
                </>
              ) : (
                'Hakkımızda Sayfasını Güncelle'
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
    </div>
  );
}
