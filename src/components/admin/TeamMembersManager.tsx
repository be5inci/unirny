'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { createClient } from '@/utils/supabase/client';
import { normalizeExternalUrl, type TeamMember } from '@/lib/about';
import { getInitials } from '@/lib/avatar';
import { triggerHaptic } from '@/lib/confetti';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { GroupedCard } from '@/components/ui/grouped-list';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InstagramIcon, LinkedInIcon } from '@/components/common/SocialIcons';

type MemberFormState = {
  full_name: string;
  title: string;
  bio: string;
  avatar_url: string;
  linkedin_url: string;
  instagram_url: string;
  sort_order: string;
};

const EMPTY_FORM: MemberFormState = {
  full_name: '',
  title: '',
  bio: '',
  avatar_url: '',
  linkedin_url: '',
  instagram_url: '',
  sort_order: '0',
};

function sortMembersList(list: TeamMember[]): TeamMember[] {
  return [...list].sort((a, b) => {
    const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

export function TeamMembersManager() {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [form, setForm] = useState<MemberFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('id, full_name, title, bio, avatar_url, linkedin_url, instagram_url, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) {
        console.error('team_members fetch error:', error);
        toast.error('Ekip listesi yüklenemedi: ' + error.message);
        return;
      }

      setMembers((data || []) as TeamMember[]);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const openAddModal = () => {
    const nextOrder =
      members.length > 0
        ? Math.max(...members.map((m) => m.sort_order ?? 0)) + 1
        : 0;
    setEditingMember(null);
    setForm({ ...EMPTY_FORM, sort_order: String(nextOrder) });
    setModalOpen(true);
  };

  const openEditModal = (member: TeamMember) => {
    setEditingMember(member);
    setForm({
      full_name: member.full_name || '',
      title: member.title || '',
      bio: member.bio || '',
      avatar_url: member.avatar_url || '',
      linkedin_url: member.linkedin_url || '',
      instagram_url: member.instagram_url || '',
      sort_order: String(member.sort_order ?? 0),
    });
    setModalOpen(true);
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Yalnızca PNG, JPEG veya WebP formatında görsel yükleyebilirsiniz.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Görsel boyutu en fazla 5 MB olabilir.');
      e.target.value = '';
      return;
    }

    setUploadingImage(true);
    try {
      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
      };
      const ext = extMap[file.type] || file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const storagePath = `team/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        toast.error('Görsel yüklenemedi: ' + uploadError.message);
        return;
      }

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(storagePath);
      setForm((prev) => ({ ...prev, avatar_url: urlData.publicUrl }));
      triggerHaptic(8);
      toast.success('Görsel yüklendi');
    } catch {
      toast.error('Görsel yüklenirken beklenmeyen bir hata oluştu.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const fullName = form.full_name.trim();
    const title = form.title.trim();

    if (!fullName) {
      toast.error('Lütfen isim soyisim girin.');
      return;
    }
    if (!title) {
      toast.error('Lütfen ünvan / rol girin.');
      return;
    }

    const parsedOrder = Number.parseInt(form.sort_order, 10);
    const sortOrder = Number.isNaN(parsedOrder) ? 0 : parsedOrder;

    const payload = {
      full_name: fullName,
      title,
      bio: form.bio.trim() || null,
      avatar_url: form.avatar_url.trim() || null,
      linkedin_url: normalizeExternalUrl(form.linkedin_url),
      instagram_url: normalizeExternalUrl(form.instagram_url),
      sort_order: sortOrder,
    };

    setSaving(true);
    try {
      if (editingMember) {
        const { data, error } = await supabase
          .from('team_members')
          .update(payload)
          .eq('id', editingMember.id)
          .select('id, full_name, title, bio, avatar_url, linkedin_url, instagram_url, sort_order, created_at')
          .single();

        if (error || !data) {
          toast.error('Kişi güncellenemedi: ' + (error?.message || 'Bilinmeyen hata'));
          return;
        }

        const updated = data as TeamMember;
        setMembers((prev) =>
          sortMembersList(prev.map((m) => (m.id === updated.id ? updated : m)))
        );
        triggerHaptic(10);
        toast.success(`${updated.full_name} güncellendi`);
      } else {
        const { data, error } = await supabase
          .from('team_members')
          .insert(payload)
          .select('id, full_name, title, bio, avatar_url, linkedin_url, instagram_url, sort_order, created_at')
          .single();

        if (error || !data) {
          toast.error('Kişi eklenemedi: ' + (error?.message || 'Bilinmeyen hata'));
          return;
        }

        const inserted = data as TeamMember;
        setMembers((prev) => sortMembersList([...prev, inserted]));
        triggerHaptic(10);
        toast.success(`${inserted.full_name} ekibe eklendi`);
      }

      setModalOpen(false);
      setEditingMember(null);
      setForm(EMPTY_FORM);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member: TeamMember) => {
    if (!window.confirm(`"${member.full_name}" kişisini ekipten silmek istediğinize emin misiniz?`)) {
      return;
    }

    const previous = members;
    setDeletingId(member.id);
    setMembers((prev) => prev.filter((m) => m.id !== member.id));

    const { error } = await supabase.from('team_members').delete().eq('id', member.id);

    setDeletingId(null);
    if (error) {
      setMembers(previous);
      toast.error('Kişi silinemedi: ' + error.message);
      return;
    }

    triggerHaptic(8);
    toast.success(`${member.full_name} ekipten silindi`);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= members.length) return;

    const previous = members;
    const next = [...members];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);

    // Tüm sıraları temiz indekslerle (0, 1, 2, ...) yeniden numaralandır
    const reindexed = next.map((m, idx) => ({ ...m, sort_order: idx }));
    setMembers(reindexed);
    triggerHaptic(6);

    const results = await Promise.all(
      reindexed.map((m) =>
        supabase
          .from('team_members')
          .update({ sort_order: m.sort_order })
          .eq('id', m.id)
      )
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      setMembers(previous);
      toast.error('Sıralama kaydedilemedi: ' + failed.error.message);
      return;
    }

    toast.success('Ekip sıralaması güncellendi');
  };

  return (
    <Card className="border-purple-200/80 dark:border-purple-900/40">
      <CardHeader className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Users className="h-5 w-5 text-primary" />
                Ekip / Kişiler
              </CardTitle>
              <Badge variant="secondary" className="rounded-full tabular-nums">
                {members.length} kişi
              </Badge>
            </div>
            <CardDescription>
              Hakkımızda sayfasında görünecek ekip üyelerini ekleyin, düzenleyin, sıralayın veya kaldırın.
            </CardDescription>
          </div>

          <Button
            type="button"
            onClick={openAddModal}
            className="w-full sm:w-auto min-h-11 sm:min-h-10 gap-2 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Yeni Kişi Ekle
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-2xl border border-black/5 dark:border-white/8 p-3.5"
              >
                <div className="h-11 w-11 animate-pulse rounded-full bg-muted shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 w-36 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-24 animate-pulse rounded bg-muted/70" />
                </div>
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/10 dark:border-white/10 py-10 px-4 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold tracking-tight">Henüz ekip üyesi eklenmemiş</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Kurucu, topluluk lideri veya gönüllü ekip arkadaşlarınızı ekleyerek Hakkımızda sayfasında sergileyebilirsiniz.
            </p>
            <Button type="button" size="sm" onClick={openAddModal} className="mt-4 gap-1.5">
              <Plus className="h-4 w-4" />
              İlk Kişiyi Ekle
            </Button>
          </div>
        ) : (
          <GroupedCard>
            {members.map((member, index) => (
              <div
                key={member.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="h-11 w-11 shrink-0 ring-1 ring-black/8 dark:ring-white/10">
                    {member.avatar_url && (
                      <AvatarImage
                        src={member.avatar_url}
                        alt={member.full_name}
                        className="object-cover"
                      />
                    )}
                    <AvatarFallback className="bg-primary/12 text-xs font-bold text-primary">
                      {getInitials(member.full_name)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold tracking-tight text-sm text-foreground">
                        {member.full_name}
                      </span>
                      <Badge variant="secondary" className="rounded-full text-[11px]">
                        {member.title}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        Sıra: {member.sort_order ?? 0}
                      </span>
                    </div>
                    {member.bio && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                        {member.bio}
                      </p>
                    )}
                    {(member.linkedin_url || member.instagram_url) && (
                      <div className="mt-1 flex items-center gap-2 text-muted-foreground">
                        {member.linkedin_url && (
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            <LinkedInIcon className="h-3 w-3" />
                            LinkedIn
                          </span>
                        )}
                        {member.instagram_url && (
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            <InstagramIcon className="h-3 w-3" />
                            Instagram
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={index === 0}
                    onClick={() => void handleMove(index, -1)}
                    title="Yukarı Taşı"
                    aria-label="Yukarı Taşı"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={index === members.length - 1}
                    onClick={() => void handleMove(index, 1)}
                    title="Aşağı Taşı"
                    aria-label="Aşağı Taşı"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(member)}
                    className="gap-1.5"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Düzenle</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void handleDelete(member)}
                    disabled={deletingId === member.id}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    title="Kişiyi Sil"
                    aria-label="Kişiyi Sil"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </GroupedCard>
        )}
      </CardContent>

      {/* Kişi Ekle / Düzenle Modalı */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-2xl border-black/5 dark:border-white/10 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="tracking-tight">
              {editingMember ? 'Ekip Üyesini Düzenle' : 'Yeni Kişi Ekle'}
            </DialogTitle>
            <DialogDescription>
              Bilgiler kaydedildiğinde Hakkımızda sayfasındaki ekip bölümünde anında görünür.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Görsel Önizleme + Yükleme / URL */}
            <div className="flex flex-col gap-3 rounded-2xl border border-black/5 dark:border-white/8 bg-muted/30 p-3.5 sm:flex-row sm:items-center">
              <Avatar className="h-16 w-16 shrink-0 mx-auto sm:mx-0 ring-2 ring-background shadow-sm">
                {form.avatar_url && (
                  <AvatarImage
                    src={form.avatar_url}
                    alt={form.full_name || 'Önizleme'}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="bg-primary/12 text-lg font-bold text-primary">
                  {getInitials(form.full_name || 'EK')}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 space-y-2 min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadAvatar}
                  className="hidden"
                  disabled={uploadingImage || saving}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage || saving}
                    className="gap-1.5"
                  >
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{uploadingImage ? 'Yükleniyor...' : 'Dosya Yükle'}</span>
                  </Button>
                  {form.avatar_url && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setForm((prev) => ({ ...prev, avatar_url: '' }))}
                      disabled={saving}
                      className="gap-1 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                      Görseli Kaldır
                    </Button>
                  )}
                </div>
                <Input
                  placeholder="veya görsel URL yapıştırın (opsiyonel)"
                  value={form.avatar_url}
                  onChange={(e) => setForm((prev) => ({ ...prev, avatar_url: e.target.value }))}
                  disabled={saving}
                  className="rounded-xl text-base sm:text-xs h-9"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tm-full-name">İsim Soyisim *</Label>
                <Input
                  id="tm-full-name"
                  placeholder="Örn: Erdem Yılmaz"
                  value={form.full_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  disabled={saving}
                  className="rounded-xl text-base sm:text-sm"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tm-title">Ünvan / Rol *</Label>
                <Input
                  id="tm-title"
                  placeholder="Örn: Kurucu, Topluluk Lideri, Tasarım"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  disabled={saving}
                  className="rounded-xl text-base sm:text-sm"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tm-bio">Kısa Açıklama / Bio (Opsiyonel)</Label>
              <Textarea
                id="tm-bio"
                placeholder="Bölümü, odak alanı veya topluluktaki katkısı hakkında kısa bir not..."
                value={form.bio}
                onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
                rows={3}
                disabled={saving}
                className="rounded-xl text-base sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tm-linkedin">LinkedIn Linki (Opsiyonel)</Label>
                <Input
                  id="tm-linkedin"
                  placeholder="https://linkedin.com/in/..."
                  value={form.linkedin_url}
                  onChange={(e) => setForm((prev) => ({ ...prev, linkedin_url: e.target.value }))}
                  disabled={saving}
                  className="rounded-xl text-base sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tm-instagram">Instagram Linki (Opsiyonel)</Label>
                <Input
                  id="tm-instagram"
                  placeholder="https://instagram.com/..."
                  value={form.instagram_url}
                  onChange={(e) => setForm((prev) => ({ ...prev, instagram_url: e.target.value }))}
                  disabled={saving}
                  className="rounded-xl text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5 max-w-[160px]">
              <Label htmlFor="tm-sort-order">Sıra No</Label>
              <Input
                id="tm-sort-order"
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm((prev) => ({ ...prev, sort_order: e.target.value }))}
                disabled={saving}
                className="rounded-xl tabular-nums text-base sm:text-sm"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                disabled={saving}
              >
                Vazgeç
              </Button>
              <Button type="submit" disabled={saving || uploadingImage}>
                {saving ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Kaydediliyor...
                  </>
                ) : editingMember ? (
                  'Değişiklikleri Kaydet'
                ) : (
                  'Kişiyi Ekle'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
