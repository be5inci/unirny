"use client";

import { useState, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { User, BookOpen, Edit, MapPin, GraduationCap, Star, Award, Heart, MessageSquare, DownloadIcon, Bookmark, KeyRound, ShieldCheck, Camera, Loader2, Trash2 } from "lucide-react";
import { GroupedCard, GroupedRow } from "@/components/ui/grouped-list";
import { emitAvatarUpdated, extractAvatarStoragePath, getInitials } from "@/lib/avatar";
import { triggerHaptic } from "@/lib/confetti";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { toast } from 'sonner';

export default function ProfilePage() {
  const [authUser, setAuthUser] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const supabase = createClient();
  
  const [editForm, setEditForm] = useState({
    faculty: "",
    class_level: "",
    interests: "",
    city: "",
  });
  
  const [posts, setPosts] = useState<any[]>([]);
  const [homeworks, setHomeworks] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function fetchProfile() {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      
      if (!currentUser) {
        setLoading(false);
        return;
      }
      
      setAuthUser(currentUser);
      
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser?.id)
        .single();
        
      if (data) {
        setUser(data);
        setEditForm({
          faculty: data.faculty || "",
          class_level: data.class_level || "",
          interests: data.interests ? data.interests.join(", ") : (data.skills ? data.skills.join(", ") : ""),
          city: data.city || "",
        });

        // Projeleri çek (Sahibi oldukları)
        const { data: ownedProjects } = await supabase
          .from('projects')
          .select('*')
          .eq('owner_id', currentUser?.id);
        
        // Projeleri çek (Kabul edildikleri başvurular)
        const { data: applications } = await supabase
          .from('project_applications')
          .select('projects(*)')
          .eq('user_id', currentUser?.id)
          .eq('status', 'Approved');
        
        let myProjects = [...(ownedProjects || [])];
        if (applications) {
          const appliedProjects = applications.map(app => app.projects).filter(Boolean);
          myProjects = [...myProjects, ...appliedProjects];
        }
        
        // Tekilleştirme
        const uniqueProjects = Array.from(new Map(myProjects.map(item => [item.id, item])).values());
        setProjects(uniqueProjects);

        // Kullanıcının gerçek gönderilerini, ödevlerini ve etkinliklerini çek
        const [{ data: userPosts }, { data: userHomeworks }, { data: userEvents }] = await Promise.all([
          supabase.from('posts').select('*').eq('author_id', currentUser.id).order('created_at', { ascending: false }),
          supabase.from('homeworks').select('*').eq('uploader_id', currentUser.id).order('created_at', { ascending: false }),
          supabase.from('events').select('*').eq('creator_id', currentUser.id).order('created_at', { ascending: false })
        ]);

        if (userPosts) setPosts(userPosts);
        if (userHomeworks) setHomeworks(userHomeworks);
        if (userEvents) setEvents(userEvents);
      }
      setLoading(false);
    }
    
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async () => {
    if (!authUser) return;
    
    const updatedData = {
      faculty: editForm.faculty,
      class_level: editForm.class_level,
      city: editForm.city,
      interests: editForm.interests.split(',').map(i => i.trim()).filter(i => i),
      skills: editForm.interests.split(',').map(i => i.trim()).filter(i => i), // fallback for backward compatibility
    };
    
    const { error } = await supabase
      .from('profiles')
      .update(updatedData)
      .eq('id', authUser.id);
      
    if (!error) {
      setUser({ ...user, ...updatedData });
      setIsEditModalOpen(false);
      toast.success('Profil başarıyla güncellendi!');
    } else {
      console.error("Error updating profile:", error);
      toast.error("Profil güncellenirken bir hata oluştu.");
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authUser) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Yalnızca PNG, JPEG veya WebP formatında fotoğraf yükleyebilirsiniz.');
      e.target.value = '';
      return;
    }

    const maxSizeBytes = 2 * 1024 * 1024; // 2 MB
    if (file.size > maxSizeBytes) {
      toast.error('Profil fotoğrafı en fazla 2 MB olabilir.');
      e.target.value = '';
      return;
    }

    setUploadingAvatar(true);
    try {
      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
      };
      const ext = extMap[file.type] || file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${authUser.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) {
        toast.error('Fotoğraf yüklenemedi: ' + uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
      const newAvatarUrl = publicUrlData.publicUrl;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: newAvatarUrl })
        .eq('id', authUser.id);

      if (updateError) {
        toast.error('Profil fotoğrafı kaydedilemedi: ' + updateError.message);
        return;
      }

      // Eski avatar dosyasını (varsa ve kullanıcı klasöründeyse) arka planda temizle
      const oldStoragePath = extractAvatarStoragePath(user?.avatar_url);
      if (oldStoragePath && oldStoragePath.startsWith(`${authUser.id}/`) && oldStoragePath !== filePath) {
        void supabase.storage.from('avatars').remove([oldStoragePath]);
      }

      setUser((prev: any) => (prev ? { ...prev, avatar_url: newAvatarUrl } : prev));
      emitAvatarUpdated(newAvatarUrl);
      triggerHaptic(10);
      toast.success('Profil fotoğrafı güncellendi');
    } catch {
      toast.error('Fotoğraf yüklenirken beklenmeyen bir hata oluştu.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (!authUser || !user?.avatar_url) return;
    setRemovingAvatar(true);
    try {
      const oldStoragePath = extractAvatarStoragePath(user.avatar_url);

      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', authUser.id);

      if (error) {
        toast.error('Fotoğraf kaldırılamadı: ' + error.message);
        return;
      }

      if (oldStoragePath && oldStoragePath.startsWith(`${authUser.id}/`)) {
        void supabase.storage.from('avatars').remove([oldStoragePath]);
      }

      setUser((prev: any) => (prev ? { ...prev, avatar_url: null } : prev));
      emitAvatarUpdated(null);
      triggerHaptic(8);
      toast.success('Profil fotoğrafı kaldırıldı');
    } catch {
      toast.error('Fotoğraf kaldırılırken bir hata oluştu.');
    } finally {
      setRemovingAvatar(false);
    }
  };

  if (loading) {
    return (
      <div className="container max-w-5xl mx-auto py-8 px-4 space-y-6">
        <div className="rounded-2xl border border-black/5 dark:border-white/5 bg-card overflow-hidden">
          <div className="h-32 animate-pulse bg-muted" />
          <div className="p-6 flex flex-col md:flex-row items-center md:items-start gap-6 -mt-12">
            <div className="h-28 w-28 animate-pulse rounded-full border-4 border-background bg-muted" />
            <div className="flex-1 space-y-3 mt-4 w-full">
              <div className="h-7 w-48 animate-pulse rounded-lg bg-muted mx-auto md:mx-0" />
              <div className="h-4 w-64 animate-pulse rounded bg-muted/70 mx-auto md:mx-0" />
              <div className="flex gap-2 justify-center md:justify-start pt-2">
                <div className="h-6 w-20 animate-pulse rounded-full bg-muted/70" />
                <div className="h-6 w-20 animate-pulse rounded-full bg-muted/70" />
              </div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-black/5 dark:border-white/5 bg-card p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-muted/50" />
          ))}
        </div>
      </div>
    );
  }

  if (!authUser || !user) {
    return (
      <div className="container max-w-md mx-auto py-16 px-4 text-center">
        <Card className="border-dashed">
          <CardContent className="py-10 space-y-3">
            <p className="font-semibold tracking-tight">Profilini görmek için giriş yapmalısın</p>
            <Button render={<Link href="/login" />} className="mt-2">Giriş Yap</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-5xl mx-auto py-8 px-4 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Profile Header Card */}
      <Card className="border-none shadow-md overflow-hidden relative">
        {/* Cover Background */}
        <div className="h-32 bg-gradient-to-r from-primary/80 to-primary w-full absolute top-0 left-0 z-0"></div>
        
        <CardContent className="pt-16 pb-6 relative z-10">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
            <div className="flex flex-col items-center gap-2.5 shrink-0">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarFileChange}
                className="hidden"
                disabled={uploadingAvatar || removingAvatar}
              />
              <div className="relative group/avatar">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar || removingAvatar}
                  aria-label="Profil fotoğrafını değiştir"
                  className="relative block rounded-full cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Avatar className="w-32 h-32 border-4 border-background shadow-lg bg-background">
                    {user?.avatar_url && (
                      <AvatarImage
                        src={user.avatar_url}
                        alt={user?.name || 'Profil fotoğrafı'}
                        className="object-cover"
                      />
                    )}
                    <AvatarFallback className="bg-primary/12 text-3xl font-bold tracking-tight text-primary">
                      {getInitials(user?.name, user?.email || authUser?.email)}
                    </AvatarFallback>
                  </Avatar>

                  {/* Hover / Yükleme Katmanı */}
                  <span
                    className={`absolute inset-1 flex items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-[1px] transition-opacity duration-150 ${
                      uploadingAvatar || removingAvatar
                        ? 'opacity-100'
                        : 'opacity-0 group-hover/avatar:opacity-100'
                    }`}
                  >
                    {uploadingAvatar || removingAvatar ? (
                      <Loader2 className="h-7 w-7 animate-spin" />
                    ) : (
                      <Camera className="h-7 w-7" />
                    )}
                  </span>
                </button>

                {/* Sağ Alt Kamera Butonu */}
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar || removingAvatar}
                  title="Fotoğrafı değiştir (PNG, JPEG, WebP - maks. 2 MB)"
                  aria-label="Fotoğraf yükle veya değiştir"
                  className="absolute right-1 bottom-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-md transition-all duration-150 hover:bg-primary/90 active:scale-90 disabled:opacity-60"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
              </div>

              {user?.avatar_url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleRemoveAvatar}
                  disabled={uploadingAvatar || removingAvatar}
                  className="gap-1 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{removingAvatar ? 'Kaldırılıyor...' : 'Fotoğrafı Kaldır'}</span>
                </Button>
              )}
            </div>
            
            <div className="flex-1 text-center md:text-left mt-2 md:mt-4 space-y-2">
              <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
                <div className="min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground break-words">{user?.name || 'İsimsiz Kullanıcı'}</h1>
                  <p className="text-muted-foreground font-medium flex items-center justify-center md:justify-start gap-1 mt-1 break-words">
                    {user?.major || user?.faculty ? (
                      <><GraduationCap className="w-4 h-4" /> {user?.major || 'Bölüm Belirtilmemiş'} {user?.faculty ? `(${user.faculty})` : ''}</>
                    ) : (
                      'Bölüm bilgisi yok'
                    )}
                  </p>
                </div>
                
                {/* Edit Button */}
                <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
                  <DialogTrigger render={<Button variant="outline" size="sm" className="shadow-sm"><Edit className="w-4 h-4 mr-2" /> Profili Düzenle</Button>} />
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Profilimi Düzenle</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Fakülte</label>
                          <Input placeholder="Örn: Mühendislik Fakültesi" value={editForm.faculty} onChange={e => setEditForm({...editForm, faculty: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Şehir</label>
                          <Input placeholder="Örn: İstanbul" value={editForm.city} onChange={e => setEditForm({...editForm, city: e.target.value})} />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Sınıf</label>
                        <Select value={editForm.class_level} onValueChange={v => setEditForm({...editForm, class_level: v || ''})}>
                          <SelectTrigger className="w-full"><SelectValue placeholder="Sınıf Seçin" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Hazırlık">Hazırlık</SelectItem>
                            <SelectItem value="1. Sınıf">1. Sınıf</SelectItem>
                            <SelectItem value="2. Sınıf">2. Sınıf</SelectItem>
                            <SelectItem value="3. Sınıf">3. Sınıf</SelectItem>
                            <SelectItem value="4. Sınıf">4. Sınıf</SelectItem>
                            <SelectItem value="5. Sınıf">5. Sınıf</SelectItem>
                            <SelectItem value="6. Sınıf">6. Sınıf</SelectItem>
                            <SelectItem value="Yüksek Lisans">Yüksek Lisans</SelectItem>
                            <SelectItem value="Mezun">Mezun</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">İlgi Alanları / Beceriler (Virgülle ayırın)</label>
                        <Input placeholder="React, Yapay Zeka, Müzik..." value={editForm.interests} onChange={e => setEditForm({...editForm, interests: e.target.value})} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="ghost" onClick={() => setIsEditModalOpen(false)}>İptal</Button>
                      <Button onClick={handleSaveProfile}>Kaydet</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Badges & Stats */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-2">
                {user?.class_level && (
                  <Badge variant="secondary" className="flex items-center gap-1"><BookOpen className="w-3 h-3" /> {user.class_level}</Badge>
                )}
                {user?.city && (
                  <Badge variant="outline" className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {user.city}</Badge>
                )}
                {user?.purpose && (
                  <Badge variant="outline" className="flex items-center gap-1"><User className="w-3 h-3" /> {user.purpose}</Badge>
                )}
                
                {/* Karma Score Badge */}
                <div className="ml-0 md:ml-auto flex items-center gap-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3 py-1 rounded-full font-bold tabular-nums border border-amber-500/20 shadow-sm mt-4 md:mt-0 transition-transform hover:scale-105">
                  <Award className="w-5 h-5" />
                  Karma: {user?.karma_score || 0}
                </div>
              </div>

              {/* Interests */}
              {(user?.interests || user?.skills) && (user.interests || user.skills).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-3 justify-center md:justify-start">
                  {(user.interests || user.skills).map((interest: string, i: number) => (
                    <Badge key={i} variant="default" className="bg-primary/10 text-primary hover:bg-primary/20 border-0">{interest}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Instagram Ayarlar Stili Gruplanmış Hesap & Kısayollar Kartı */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Hesap & Tercihler
        </h2>
        <GroupedCard>
          <GroupedRow
            icon={<Edit className="h-4 w-4" />}
            title="Profil Bilgilerini Düzenle"
            description="Fakülte, sınıf, şehir ve ilgi alanlarını güncelle"
            onClick={() => setIsEditModalOpen(true)}
          />
          <GroupedRow
            icon={<Bookmark className="h-4 w-4" />}
            title="Kaydedilen Forum Konularım"
            description="Daha sonra okumak için işaretlediğin tartışmalar"
            href="/forum?tab=saved"
          />
          <GroupedRow
            icon={<KeyRound className="h-4 w-4" />}
            title="Şifre ve Güvenlik"
            description="E-posta üzerinden şifre sıfırlama bağlantısı iste"
            href="/forgot-password"
          />
          <GroupedRow
            icon={<ShieldCheck className="h-4 w-4" />}
            title="Gizlilik ve KVKK"
            description="Veri işleme ilkeleri ve gizlilik politikasını incele"
            href="/legal/privacy"
          />
        </GroupedCard>
      </section>

      {/* Activities Tabs */}
      <Tabs defaultValue="posts" className="w-full">
        <TabsList className="w-full justify-start border-b rounded-none h-12 bg-transparent overflow-x-auto overflow-y-hidden no-scrollbar">
          <TabsTrigger value="posts" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-6 shadow-none tabular-nums">Gönderilerim ({posts.length})</TabsTrigger>
          <TabsTrigger value="homeworks" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-6 shadow-none tabular-nums">Kaynaklarım ({homeworks.length})</TabsTrigger>
          <TabsTrigger value="events" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-6 shadow-none tabular-nums">Etkinliklerim ({events.length})</TabsTrigger>
          <TabsTrigger value="projects" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-6 shadow-none tabular-nums">Projelerim ({projects.length})</TabsTrigger>
        </TabsList>
        
        <div className="mt-6">
          <TabsContent value="posts" className="space-y-4">
            {posts.length > 0 ? posts.map(post => (
              <Card key={post.id} className="hover:border-primary/50 transition-colors">
                <CardContent className="p-4 flex flex-col gap-3">
                  {post.content?.trim() && (
                    <p className="text-sm break-words">{post.content}</p>
                  )}
                  {post.media_url && (
                    <img
                      src={post.media_url}
                      alt="Gönderi görseli"
                      className="max-h-48 w-fit rounded-lg border object-contain"
                      loading="lazy"
                    />
                  )}
                  <div className="flex items-center gap-4 text-xs text-muted-foreground tabular-nums">
                    <span>{new Date(post.created_at).toLocaleDateString('tr-TR')}</span>
                    <span className="flex items-center gap-1"><Heart className="w-3.5 h-3.5" /> {post.likes_count || 0}</span>
                    <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> {post.comments_count || 0}</span>
                  </div>
                </CardContent>
              </Card>
            )) : <p className="text-muted-foreground text-center py-8">Henüz paylaşım yapılmadı.</p>}
          </TabsContent>

          <TabsContent value="homeworks" className="grid md:grid-cols-2 gap-4">
            {homeworks.length > 0 ? homeworks.map(hw => (
              <Card key={hw.id} className="hover:shadow-md transition-all">
                <CardHeader className="p-4 pb-2">
                  <div className="flex justify-between items-start">
                    <Badge variant="outline">{hw.category || hw.course_code || 'Genel'}</Badge>
                    <Badge variant="secondary">{hw.file_type || 'PDF'}</Badge>
                  </div>
                  <CardTitle className="text-lg mt-2">{hw.title}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="flex justify-between text-xs text-muted-foreground border-t pt-3 mt-2">
                    <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-500" /> {hw.helpful_count || hw.helpful || 0} Faydalı</span>
                    <span className="flex items-center gap-1"><DownloadIcon className="w-3.5 h-3.5" /> {hw.download_count || hw.downloads || 0} İndirme</span>
                  </div>
                </CardContent>
              </Card>
            )) : <p className="text-muted-foreground text-center py-8 col-span-2">Henüz bir kaynak yüklenmedi.</p>}
          </TabsContent>

          <TabsContent value="events" className="grid md:grid-cols-2 gap-4">
            {events.length > 0 ? events.map(event => (
              <Card key={event.id}>
                <CardHeader className="p-4">
                  <div className="flex justify-between items-center mb-1">
                    <Badge variant="default">{event.event_type || event.category || 'Etkinlik'}</Badge>
                    <span className="text-xs text-muted-foreground">{new Date(event.event_date || event.created_at).toLocaleDateString('tr-TR')}</span>
                  </div>
                  <CardTitle className="text-md">{event.title}</CardTitle>
                  {event.description && <CardDescription className="line-clamp-2">{event.description}</CardDescription>}
                </CardHeader>
              </Card>
            )) : <p className="text-muted-foreground text-center py-8 col-span-2">Katılınan veya düzenlenen etkinlik bulunmuyor.</p>}
          </TabsContent>

          <TabsContent value="projects" className="grid md:grid-cols-2 gap-4">
            {projects.length > 0 ? projects.map(proj => (
              <Card key={proj.id} className="cursor-pointer hover:border-primary transition-colors" onClick={() => window.location.href = `/projects/${proj.id}`}>
                <CardHeader className="p-4">
                  <div className="flex justify-between items-center mb-1">
                    <Badge variant="outline">{proj.status === 'Open' ? 'Alıma Açık' : 'Alıma Kapalı'}</Badge>
                  </div>
                  <CardTitle className="text-md">{proj.title}</CardTitle>
                  <CardDescription className="font-medium text-primary line-clamp-1">
                    {proj.owner_id === user?.id ? 'Proje Sahibi' : 'Takım Üyesi'}
                  </CardDescription>
                </CardHeader>
              </Card>
            )) : <p className="text-muted-foreground text-center py-8 col-span-2">Herhangi bir projede yer almıyorsunuz.</p>}
          </TabsContent>
        </div>
      </Tabs>

    </div>
  );
}
