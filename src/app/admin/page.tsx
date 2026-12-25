"use client";

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  ADMIN_PROFILE_SELECT,
  AdminUsersModerationSection,
  type AdminProfileRow,
} from '@/components/admin/AdminUsersModerationSection';
import {
  isAdminPlatformRole,
  isStaffPlatformRole,
  normalizePlatformRole,
} from '@/lib/reports';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Trash2, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  Calendar as CalendarIcon, 
  MapPin, 
  ExternalLink, 
  Plus, 
  Eye, 
  EyeOff,
  Shield,
  ShieldAlert,
  Sparkles,
  QrCode,
  Flag
} from 'lucide-react';

const JuniorNightQrTab = dynamic(
  () => import('@/components/admin/JuniorNightQrTab').then((mod) => mod.JuniorNightQrTab),
  { ssr: false }
);
const AboutManagementTab = dynamic(
  () => import('@/components/admin/AboutManagementTab').then((mod) => mod.AboutManagementTab),
  { ssr: false }
);
const PollsGiveawaysTab = dynamic(
  () => import('@/components/admin/PollsGiveawaysTab').then((mod) => mod.PollsGiveawaysTab),
  { ssr: false }
);
const AdminReportsTab = dynamic(
  () => import('@/components/admin/AdminReportsTab').then((mod) => mod.AdminReportsTab),
  { ssr: false }
);
const AdminForumModerationCard = dynamic(
  () =>
    import('@/components/admin/AdminForumModerationCard').then(
      (mod) => mod.AdminForumModerationCard
    ),
  { ssr: false }
);

export default function AdminPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [showcaseItems, setShowcaseItems] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [users, setUsers] = useState<AdminProfileRow[]>([]);
  const [totalUsersCount, setTotalUsersCount] = useState<number>(0);
  const [adminUsersCount, setAdminUsersCount] = useState<number>(0);
  const [recent7DaysCount, setRecent7DaysCount] = useState<number>(0);
  const [projects, setProjects] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [pendingReportsCount, setPendingReportsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Form submit states
  const [isSubmittingAnnouncement, setIsSubmittingAnnouncement] = useState(false);
  const [isSubmittingShowcase, setIsSubmittingShowcase] = useState(false);
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);
  
  const supabase = useMemo(() => createClient(), []);
  const isSuperAdmin =
    normalizePlatformRole(profile?.platform_role) === 'super_admin' ||
    normalizePlatformRole(currentUserRole) === 'super_admin';
  const isFullAdmin =
    isAdminPlatformRole(profile?.platform_role) || isAdminPlatformRole(currentUserRole);
  const hasStaffAccess =
    isStaffPlatformRole(profile?.platform_role) || isStaffPlatformRole(currentUserRole);
  const isModeratorOnly = hasStaffAccess && !isFullAdmin;

  // Announcement Form State
  const [newAnnouncement, setNewAnnouncement] = useState({ 
    title: '', 
    content: '', 
    type: 'info', 
    is_active: true 
  });

  // Showcase Item Form State (Neler Yaptık / Vitrin)
  const [newShowcase, setNewShowcase] = useState({
    title: '',
    description: '',
    metric: '',
    link: ''
  });

  // Event Form State (Yaklaşan Etkinlikler)
  const [newEvent, setNewEvent] = useState({
    title: '',
    category: 'Buluşma',
    event_date: '',
    location: '',
    description: ''
  });

  // Hakkımızda Yönetimi verisi (Sadece Super Admin)
  const [aboutRecord, setAboutRecord] = useState<Record<string, any> | null>(null);
  const [aboutId, setAboutId] = useState<string | null>(null);

  // 1. Yetki & Profil Kontrolü
  useEffect(() => {
    async function checkAdminAccess() {
      setIsLoadingProfile(true);
      setAuthError(null);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        console.log('Admin Auth Check - User ID:', user?.id);

        if (!user) {
          console.log('Admin Auth Check - No active user session found');
          // router.push('/');
          setAuthError('Giriş yapmış aktif bir kullanıcı bulunamadı. Lütfen önce giriş yapın.');
          setIsLoadingProfile(false);
          return;
        }

        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        console.log('Admin Auth Check - Profile Data:', data);
        console.log('Admin Auth Check - Error:', error);

        const canAccessPanel = isStaffPlatformRole(data?.platform_role);

        if (!canAccessPanel) {
          // router.push('/');
          setProfile(null);
          setCurrentUserRole(null);
          setAuthError(`Hata: Rolünüz yetersiz. Gelen rol: ${data?.platform_role || 'Yok / Tanımsız'}`);
          setIsLoadingProfile(false);
          return;
        }

        setProfile(data || null);
        setCurrentUserRole(data.platform_role);
      } catch (err: any) {
        console.error('Yetki kontrolü hatası:', err);
        // router.push('/');
        setAuthError(`Yetki kontrolünde beklenmeyen hata: ${err?.message}`);
      } finally {
        setIsLoadingProfile(false);
      }
    }

    checkAdminAccess();
  }, [router, supabase]);

  async function fetchProfilesWithStats() {
    const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [usersRes, adminsRes, recentRes] = await Promise.all([
      supabase
        .from('profiles')
        .select(ADMIN_PROFILE_SELECT, { count: 'exact' })
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .or('platform_role.ilike.admin,platform_role.ilike.super_admin,platform_role.ilike.founder,platform_role.ilike.kurucu,platform_role.ilike.moderator'),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', sevenDaysAgoIso),
    ]);

    let usersData = usersRes.data as AdminProfileRow[] | null;
    let totalCount = usersRes.count;

    if (usersRes.error) {
      console.error('Kullanıcı listesi seçili kolonlarla yüklenemedi, fallback deneniyor:', usersRes.error);
      const fallbackRes = await supabase
        .from('profiles')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .limit(500);

      if (fallbackRes.error) {
        console.error('Kullanıcı listesi yükleme hatası:', fallbackRes.error);
        return;
      }
      usersData = (fallbackRes.data || []) as AdminProfileRow[];
      totalCount = fallbackRes.count;
    }

    if (usersData) {
      setUsers(usersData);
      setTotalUsersCount(totalCount ?? usersData.length);
      setAdminUsersCount(
        adminsRes.count ??
          usersData.filter((u) => isStaffPlatformRole(u.platform_role)).length
      );
      setRecent7DaysCount(
        recentRes.count ??
          usersData.filter(
            (u) => u.created_at && new Date(u.created_at).getTime() >= Date.now() - 7 * 86400000
          ).length
      );
    }
  }

  async function fetchUsers() {
    await fetchProfilesWithStats();
  }

  // 2. Admin / Moderatör Verilerini Yükleme
  async function loadData() {
    setLoading(true);
    try {
      if (!isFullAdmin) {
        const [{ data: projectsData }, { count: pendingReportsTotal }] = await Promise.all([
          supabase
            .from('projects')
            .select('id, title, summary, status, created_at')
            .order('created_at', { ascending: false })
            .limit(50),
          supabase
            .from('reports')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pending'),
        ]);

        if (projectsData) setProjects(projectsData);
        if (typeof pendingReportsTotal === 'number') setPendingReportsCount(pendingReportsTotal);
        return;
      }

      const [
        { data: annData },
        { data: showcaseData },
        { data: eventsData },
        ,
        { data: projectsData },
        { data: groupsData },
        { data: aboutData },
        { count: pendingReportsTotal }
      ] = await Promise.all([
        supabase
          .from('announcements')
          .select('id, title, content, type, is_active, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('showcase_items')
          .select('id, title, description, metric, link, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('events')
          .select('id, title, category, event_date, location, description, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        fetchProfilesWithStats(),
        supabase
          .from('projects')
          .select('id, title, summary, status, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('groups')
          .select('id, name, category, description, status, members_count, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('site_about')
          .select('id, title, subtitle, story_title, story, mission_title, mission, vision_title, vision, team_title, team_subtitle, team_cards, cta_title, cta_description, cta_button_text, cta_button_link')
          .limit(1)
          .maybeSingle(),
        supabase
          .from('reports')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
      ]);

      if (annData) setAnnouncements(annData);
      if (showcaseData) setShowcaseItems(showcaseData);
      if (eventsData) setEvents(eventsData);
      if (projectsData) setProjects(projectsData);
      if (groupsData) setGroups(groupsData);
      if (typeof pendingReportsTotal === 'number') setPendingReportsCount(pendingReportsTotal);
      
      if (aboutData) {
        setAboutRecord(aboutData);
        setAboutId(aboutData.id ?? null);
      } else {
        setAboutRecord(null);
        setAboutId(null);
      }
    } catch (err) {
      console.error('Admin verisi yükleme hatası:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isLoadingProfile && profile && !authError && hasStaffAccess) {
      loadData();
    }
  }, [isLoadingProfile, profile, authError, hasStaffAccess, isFullAdmin]);

  // --- 1. Showcase Actions (Neler Yaptık) ---
  const handleCreateShowcase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowcase.title) {
      toast.error('Lütfen vitrin başlığını girin.');
      return;
    }

    setIsSubmittingShowcase(true);
    try {
      const { error } = await supabase.from('showcase_items').insert([{
        title: newShowcase.title.trim(),
        description: newShowcase.description.trim() || null,
        metric: newShowcase.metric.trim() || null,
        link: newShowcase.link.trim() || null
      }]);

      if (error) {
        toast.error('Vitrin öğesi eklenemedi: ' + error.message);
      } else {
        toast.success('Vitrin içeriği başarıyla eklendi.');
        setNewShowcase({ title: '', description: '', metric: '', link: '' });
        loadData();
      }
    } catch (err: any) {
      toast.error('Hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setIsSubmittingShowcase(false);
    }
  };

  const handleDeleteShowcase = async (id: string) => {
    if (!confirm('Bu vitrin içeriğini silmek istediğinize emin misiniz?')) return;
    setActionLoadingId(id);
    const { error } = await supabase.from('showcase_items').delete().eq('id', id);
    if (error) {
      toast.error('Silinirken hata oluştu: ' + error.message);
    } else {
      toast.success('Vitrin içeriği silindi.');
      loadData();
    }
    setActionLoadingId(null);
  };

  // --- 2. Announcements Actions ---
  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnnouncement.title || !newAnnouncement.content) {
      toast.error('Lütfen başlık ve içerik girin.');
      return;
    }

    setIsSubmittingAnnouncement(true);
    try {
      const { error } = await supabase.from('announcements').insert([{
        title: newAnnouncement.title.trim(),
        content: newAnnouncement.content.trim(),
        type: newAnnouncement.type || 'info',
        is_active: newAnnouncement.is_active
      }]);

      if (error) {
        toast.error('Duyuru eklenemedi: ' + error.message);
      } else {
        toast.success('Duyuru yayınlandı.');
        setNewAnnouncement({ title: '', content: '', type: 'info', is_active: true });
        loadData();
      }
    } catch (err: any) {
      toast.error('Hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setIsSubmittingAnnouncement(false);
    }
  };

  const handleToggleAnnouncementActive = async (id: string, currentActive: boolean) => {
    setActionLoadingId(id);
    const { error } = await supabase.from('announcements').update({ is_active: !currentActive }).eq('id', id);
    if (error) {
      toast.error('Duyuru durumu güncellenemedi: ' + error.message);
    } else {
      toast.success(!currentActive ? 'Duyuru aktifleştirildi.' : 'Duyuru yayından kaldırıldı.');
      loadData();
    }
    setActionLoadingId(null);
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm('Duyuruyu tamamen silmek istediğinize emin misiniz?')) return;
    setActionLoadingId(id);
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) {
      toast.error('Silinirken hata oluştu: ' + error.message);
    } else {
      toast.success('Duyuru silindi.');
      loadData();
    }
    setActionLoadingId(null);
  };

  // --- 3. Events Actions (Yaklaşan Etkinlikler) ---
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvent.title || !newEvent.event_date || !newEvent.location) {
      toast.error('Lütfen başlık, tarih ve konum alanlarını doldurun.');
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('İşlem için aktif oturum gereklidir.');
      return;
    }

    setIsSubmittingEvent(true);
    try {
      const { error } = await supabase.from('events').insert([{
        creator_id: user.id,
        title: newEvent.title.trim(),
        category: newEvent.category || 'Buluşma',
        event_date: new Date(newEvent.event_date).toISOString(),
        location: newEvent.location.trim(),
        description: newEvent.description.trim() || null
      }]);

      if (error) {
        toast.error('Etkinlik eklenemedi: ' + error.message);
      } else {
        toast.success('Etkinlik başarıyla oluşturuldu.');
        setNewEvent({ title: '', category: 'Buluşma', event_date: '', location: '', description: '' });
        loadData();
      }
    } catch (err: any) {
      toast.error('Hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setIsSubmittingEvent(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!confirm('Bu etkinliği silmek istediğinize emin misiniz?')) return;
    setActionLoadingId(id);
    
    const { error: rpcError } = await supabase.rpc('admin_delete_event', { target_event_id: id });
    if (rpcError) {
      const { error: directError } = await supabase.from('events').delete().eq('id', id);
      if (directError) {
        toast.error('Etkinlik silinemedi: ' + directError.message);
      } else {
        toast.success('Etkinlik silindi.');
        loadData();
      }
    } else {
      toast.success('Etkinlik silindi.');
      loadData();
    }
    setActionLoadingId(null);
  };

  // --- 4. Moderation Actions (Rol Hiyerarşisi: super_admin > admin > moderator > user) ---
  const handleUpdateRole = async (targetUserId: string, newRole: string) => {
    if (!isFullAdmin) {
      toast.error('Kullanıcı rollerini yalnızca yöneticiler değiştirebilir.');
      return null;
    }

    if (!targetUserId) {
      toast.error('Geçersiz kullanıcı kimliği.');
      return null;
    }

    const targetUser = users.find((u) => u.id === targetUserId);
    const normalizedTargetRole = normalizePlatformRole(targetUser?.platform_role);
    const normalizedNewRole = normalizePlatformRole(newRole);

    if (normalizedTargetRole && normalizedTargetRole === normalizedNewRole) {
      return null;
    }

    // Normal adminler super_admin olan birinin rolünü değiştiremez
    if (normalizedTargetRole === 'super_admin' && !isSuperAdmin) {
      toast.error('Normal yöneticiler, süper yöneticinin rolünü değiştiremez.');
      return null;
    }

    // Normal adminler başka bir kullanıcıyı super_admin yapamaz
    if (normalizedNewRole === 'super_admin' && !isSuperAdmin) {
      toast.error('Yalnızca süper yöneticiler başka bir kullanıcıya süper yönetici rolü atayabilir.');
      return null;
    }

    const shouldAutoVerify = ['moderator', 'admin', 'super_admin'].includes(normalizedNewRole);

    setActionLoadingId(targetUserId);
    try {
      const updatePayload: { platform_role: string; is_verified?: boolean } = {
        platform_role: normalizedNewRole,
      };
      if (shouldAutoVerify) {
        updatePayload.is_verified = true;
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', targetUserId)
        .select('id, platform_role, is_verified');

      if (error) {
        toast.error('Rol güncellenemedi: ' + error.message);
        return null;
      }

      if (!data || data.length === 0) {
        toast.error('Rol güncellenemedi: Yetki veya RLS engeli');
        return null;
      }

      const updated = data[0] as {
        id: string;
        platform_role: string | null;
        is_verified: boolean | null;
      };

      setUsers((prevUsers) =>
        prevUsers.map((u) =>
          u.id === updated.id
            ? {
                ...u,
                platform_role: updated.platform_role,
                is_verified: updated.is_verified,
              }
            : u
        )
      );
      toast.success(
        shouldAutoVerify
          ? 'Kullanıcı rolü güncellendi ve mavi tik otomatik aktif edildi.'
          : 'Kullanıcı rolü güncellendi.'
      );
      await fetchUsers();
      return updated;
    } catch (err: any) {
      toast.error('Rol güncellenemedi: ' + (err?.message || 'Bilinmeyen bir hata oluştu.'));
      return null;
    } finally {
      setActionLoadingId(null);
    }
  };

  // --- 4.1. Mavi Tik Ver / Kaldır (Yalnızca Admin / Super Admin) ---
  const handleToggleVerified = async (targetUserId: string, nextVerified: boolean) => {
    if (!isFullAdmin) {
      toast.error('Mavi tik yetkisi yalnızca yöneticilere aittir.');
      return null;
    }

    const targetUser = users.find((u) => u.id === targetUserId);
    if (normalizePlatformRole(targetUser?.platform_role) === 'super_admin' && !isSuperAdmin) {
      toast.error('Normal yöneticiler süper yöneticinin doğrulama durumunu değiştiremez.');
      return null;
    }

    setActionLoadingId(targetUserId);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ is_verified: nextVerified })
        .eq('id', targetUserId)
        .select('id, platform_role, is_verified');

      if (error) {
        toast.error('Doğrulama durumu güncellenemedi: ' + error.message);
        return null;
      }

      if (!data || data.length === 0) {
        toast.error('Rol güncellenemedi: Yetki veya RLS engeli');
        return null;
      }

      const updated = data[0] as {
        id: string;
        platform_role: string | null;
        is_verified: boolean | null;
      };

      setUsers((prevUsers) =>
        prevUsers.map((u) =>
          u.id === updated.id
            ? {
                ...u,
                platform_role: updated.platform_role,
                is_verified: updated.is_verified,
              }
            : u
        )
      );
      toast.success(
        updated.is_verified ? 'Kullanıcıya mavi tik verildi.' : 'Kullanıcının mavi tiki kaldırıldı.'
      );
      return updated;
    } catch (err: any) {
      toast.error('Doğrulama durumu güncellenemedi: ' + (err?.message || 'Bilinmeyen hata'));
      return null;
    } finally {
      setActionLoadingId(null);
    }
  };

  // --- 5.1. Delete User (Sadece Super Admin) ---
  const handleDeleteUser = async (userToDelete: any) => {
    if (!isSuperAdmin) {
      toast.error('Bu işlemi yalnızca Süper Yöneticiler yapabilir.');
      return;
    }

    if (userToDelete.id === profile?.id) {
      toast.error('Kendi hesabınızı silemezsiniz.');
      return;
    }

    const confirmed = window.confirm("Bu kullanıcıyı ve tüm verilerini kalıcı olarak silmek istediğinize emin misiniz?");
    if (!confirmed) return;

    setActionLoadingId(userToDelete.id);
    try {
      const { error } = await supabase.rpc('super_admin_delete_user', {
        target_user_id: userToDelete.id
      });

      if (error) {
        toast.error(error.message);
      } else {
        toast.success('Kullanıcı başarıyla silindi.');
        loadData();
      }
    } catch (err: any) {
      toast.error(err?.message || 'Bilinmeyen bir hata oluştu.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!confirm('Bu projeyi tamamen silmek istediğinize emin misiniz?')) return;
    
    const { error } = await supabase.rpc('admin_delete_project', { target_id: projectId });
    if (error) {
      toast.error('Proje silinemedi: ' + error.message);
    } else {
      toast.success('Proje silindi.');
      loadData();
    }
  };

  // --- 6. Groups / Communities Actions ---
  const handleUpdateGroupStatus = async (groupId: string, status: 'approved' | 'rejected') => {
    setActionLoadingId(groupId);
    const { error } = await supabase.from('groups').update({ status }).eq('id', groupId);
    if (error) {
      toast.error('Topluluk durumu güncellenemedi: ' + error.message);
    } else {
      toast.success(status === 'approved' ? 'Topluluk onaylandı.' : 'Topluluk reddedildi.');
      loadData();
    }
    setActionLoadingId(null);
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm('Bu topluluğu tamamen silmek istediğinize emin misiniz?')) return;
    setActionLoadingId(groupId);
    const { error } = await supabase.from('groups').delete().eq('id', groupId);
    if (error) {
      toast.error('Topluluk silinemedi: ' + error.message);
    } else {
      toast.success('Topluluk silindi.');
      loadData();
    }
    setActionLoadingId(null);
  };

  if (isLoadingProfile) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground animate-pulse">Yetki kontrol ediliyor...</p>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        <div className="bg-destructive/15 border-2 border-destructive text-destructive dark:text-red-400 p-6 rounded-xl shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-bold text-lg">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <span>Erişim Engellendi</span>
          </div>
          <p className="font-semibold text-base">
            {authError}
          </p>
          <p className="text-xs text-muted-foreground">
            Tarayıcı konsolunu (F12 -&gt; Console) açarak 'Admin Auth Check' loglarını inceleyebilirsiniz.
          </p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground animate-pulse">Profil yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight">
              {isModeratorOnly ? 'Moderasyon Paneli' : 'Yönetici Paneli'}
            </h1>
            {isSuperAdmin ? (
              <Badge className="bg-purple-600 text-white flex items-center gap-1 font-semibold">
                <Sparkles className="w-3 h-3" />
                Süper Yönetici
              </Badge>
            ) : isModeratorOnly ? (
              <Badge className="bg-teal-600 text-white flex items-center gap-1 font-semibold">
                <Shield className="w-3 h-3" />
                Moderatör
              </Badge>
            ) : (
              <Badge className="bg-blue-600 text-white flex items-center gap-1 font-semibold">
                <Shield className="w-3 h-3" />
                Yönetici
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            {isModeratorOnly
              ? 'Şikayetleri inceleyin, forum konularını ve topluluk içeriklerini modere edin.'
              : 'Platform içeriklerini yönetin, kullanıcı yetkilerini düzenleyin ve topluluk başvurularını değerlendirin.'}
          </p>
        </div>
      </div>

      <Tabs
        key={isModeratorOnly ? 'moderator-tabs' : 'admin-tabs'}
        defaultValue={isModeratorOnly ? 'reports' : 'content'}
        className="w-full"
      >
        <div className="w-full overflow-x-auto pb-1">
          {isModeratorOnly ? (
            <TabsList className="inline-flex sm:grid w-max sm:w-full h-11 sm:h-10 sm:max-w-lg sm:grid-cols-2">
              <TabsTrigger value="reports" className="flex items-center gap-1.5 px-4">
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Şikayetler</span>
                {pendingReportsCount > 0 && (
                  <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                    {pendingReportsCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="moderation-content" className="px-4">
                Forum &amp; İçerik Moderasyonu
              </TabsTrigger>
            </TabsList>
          ) : (
            <TabsList className={`inline-flex sm:grid w-max sm:w-full h-11 sm:h-10 ${isSuperAdmin ? 'sm:max-w-5xl sm:grid-cols-6' : 'sm:max-w-4xl sm:grid-cols-5'}`}>
              <TabsTrigger value="content" className="px-3">Vitrin &amp; İçerik</TabsTrigger>
              <TabsTrigger value="moderation" className="px-3">Üye &amp; Moderasyon</TabsTrigger>
              <TabsTrigger value="reports" className="flex items-center gap-1.5 px-3">
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Şikayetler</span>
                {pendingReportsCount > 0 && (
                  <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                    {pendingReportsCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="communities" className="px-3">Topluluklar ({groups.filter(g => g.status === 'pending').length})</TabsTrigger>
              <TabsTrigger value="qr" className="flex items-center gap-1.5 px-3">
                <QrCode className="w-3.5 h-3.5" />
                Junior Night QR
              </TabsTrigger>
              {isSuperAdmin && (
                <TabsTrigger value="about" className="px-3 data-[state=active]:bg-purple-600 data-[state=active]:text-white font-medium">
                  Hakkımızda
                </TabsTrigger>
              )}
            </TabsList>
          )}
        </div>
        
        {/* ======================================================== */}
        {/* 1. VİTRİN & İÇERİK YÖNETİMİ SEKMESİ (YALNIZCA ADMIN)    */}
        {/* ======================================================== */}
        {isFullAdmin && (
        <TabsContent value="content" className="mt-6 space-y-8">
          <Tabs defaultValue="showcase" className="w-full">
            <div className="w-full overflow-x-auto pb-1">
              <TabsList className="inline-flex sm:grid w-max sm:w-full sm:max-w-3xl sm:grid-cols-4 h-10 bg-muted/60">
                <TabsTrigger value="showcase" className="px-3">Neler Yaptık / Vitrin</TabsTrigger>
                <TabsTrigger value="announcements" className="px-3">Duyurular Panosu</TabsTrigger>
                <TabsTrigger value="events" className="px-3">Yaklaşan Etkinlikler</TabsTrigger>
                <TabsTrigger value="polls" className="px-3">Oylamalar &amp; Çekilişler</TabsTrigger>
              </TabsList>
            </div>

            {/* --- 1.1 NELER YAPTIK / VİTRİN --- */}
            <TabsContent value="showcase" className="mt-6 space-y-8">
              <Card>
                <CardHeader>
                  <CardTitle>Yeni Vitrin İçeriği Ekle</CardTitle>
                  <CardDescription>
                    Ana sayfa 'Neler Yaptık?' bölümünde listelenecek başarı ve proje kartı oluşturun.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateShowcase} className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Başlık *</label>
                        <Input 
                          placeholder="Örn: Hackathon & Ideathon" 
                          value={newShowcase.title}
                          onChange={(e) => setNewShowcase({...newShowcase, title: e.target.value})}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Metrik / Başarı Göstergesi</label>
                        <Input 
                          placeholder="Örn: 50+ Öğrenci veya 12+ Proje" 
                          value={newShowcase.metric}
                          onChange={(e) => setNewShowcase({...newShowcase, metric: e.target.value})}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Yönlendirme Linki (Opsiyonel)</label>
                      <Input 
                        placeholder="Örn: /projects veya /about" 
                        value={newShowcase.link}
                        onChange={(e) => setNewShowcase({...newShowcase, link: e.target.value})}
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Açıklama</label>
                      <Textarea 
                        placeholder="Öğrencilerin bir araya gelerek yenilikçi projeler ürettiği dönemsel fikir ve kodlama maratonları..."
                        value={newShowcase.description}
                        onChange={(e) => setNewShowcase({...newShowcase, description: e.target.value})}
                        rows={3}
                      />
                    </div>

                    <Button type="submit" disabled={isSubmittingShowcase}>
                      {isSubmittingShowcase ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          Kaydediliyor...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4 mr-2" />
                          Vitrine Ekle
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Vitrin Listesi */}
              <div className="space-y-4">
                <h3 className="text-lg font-bold">Mevcut Vitrin İçerikleri ({showcaseItems.length})</h3>
                {loading ? (
                  <p className="text-sm text-muted-foreground">Yükleniyor...</p>
                ) : showcaseItems.length === 0 ? (
                  <Card className="p-8 text-center border-dashed">
                    <p className="text-sm text-muted-foreground">Henüz vitrin içeriği eklenmedi.</p>
                  </Card>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {showcaseItems.map((item) => (
                      <Card key={item.id} className="flex flex-col justify-between p-4 hover:shadow-sm transition-shadow">
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h4 className="font-semibold text-base">{item.title}</h4>
                            {item.metric && (
                              <Badge variant="secondary" className="font-bold text-primary bg-primary/10 shrink-0">
                                {item.metric}
                              </Badge>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                              {item.description}
                            </p>
                          )}
                          {item.link && (
                            <div className="text-xs text-primary flex items-center gap-1 mb-2 font-medium">
                              <ExternalLink className="w-3 h-3" />
                              <span className="truncate">{item.link}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex justify-end pt-2 border-t mt-2">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 px-2.5 text-xs flex items-center gap-1"
                            disabled={actionLoadingId === item.id}
                            onClick={() => handleDeleteShowcase(item.id)}
                          >
                            {actionLoadingId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Vitrin Öğesini Sil
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* --- 1.2 DUYURULAR PANOSU --- */}
            <TabsContent value="announcements" className="mt-6 space-y-8">
              <Card>
                <CardHeader>
                  <CardTitle>Yeni Duyuru Ekle</CardTitle>
                  <CardDescription>
                    Ana sayfada ve bildirim alanlarında görüntülenecek yeni bir duyuru yayınlayın.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Duyuru Başlığı *</label>
                      <Input 
                        placeholder="Örn: 2026 Güz Dönemi Başvuruları Başladı" 
                        value={newAnnouncement.title}
                        onChange={(e) => setNewAnnouncement({...newAnnouncement, title: e.target.value})}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">İçerik *</label>
                      <Textarea 
                        placeholder="Duyuru detayları ve açıklama..."
                        value={newAnnouncement.content}
                        onChange={(e) => setNewAnnouncement({...newAnnouncement, content: e.target.value})}
                        rows={3}
                        required
                      />
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Tür (Öncelik)</label>
                        <Select 
                          value={newAnnouncement.type} 
                          onValueChange={(v) => setNewAnnouncement({...newAnnouncement, type: v || 'info'})}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="info">Bilgi (Mavi/Standart)</SelectItem>
                            <SelectItem value="warning">Uyarı (Kırmızı/Destructive)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-medium">Yayın Durumu</label>
                        <Select 
                          value={newAnnouncement.is_active ? 'active' : 'inactive'} 
                          onValueChange={(v) => setNewAnnouncement({...newAnnouncement, is_active: v === 'active'})}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Aktif (Ana Sayfada Göster)</SelectItem>
                            <SelectItem value="inactive">Pasif (Gizli Tut)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <Button type="submit" disabled={isSubmittingAnnouncement}>
                      {isSubmittingAnnouncement ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          Yayınlanıyor...
                        </>
                      ) : (
                        'Duyuruyu Yayınla'
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Duyurular Listesi */}
              <div className="space-y-4">
                <h3 className="text-lg font-bold">Mevcut Duyurular ({announcements.length})</h3>
                {loading ? (
                  <p className="text-sm text-muted-foreground">Yükleniyor...</p>
                ) : announcements.length === 0 ? (
                  <Card className="p-8 text-center border-dashed">
                    <p className="text-sm text-muted-foreground">Aktif duyuru bulunmuyor.</p>
                  </Card>
                ) : (
                  <div className="grid gap-4">
                    {announcements.map((ann) => (
                      <Card key={ann.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 gap-4">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <Badge variant={ann.type === 'warning' ? 'destructive' : 'secondary'}>
                              {ann.type === 'warning' ? 'Uyarı' : 'Bilgi'}
                            </Badge>
                            {ann.is_active === false ? (
                              <Badge variant="outline" className="text-muted-foreground">Pasif</Badge>
                            ) : (
                              <Badge className="bg-emerald-600 text-white">Yayında</Badge>
                            )}
                            <h4 className="font-semibold">{ann.title}</h4>
                          </div>
                          <p className="text-sm text-muted-foreground">{ann.content}</p>
                          <span className="text-xs text-muted-foreground block pt-1">
                            {new Date(ann.created_at).toLocaleDateString('tr-TR')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-8 text-xs flex items-center gap-1"
                            disabled={actionLoadingId === ann.id}
                            onClick={() => handleToggleAnnouncementActive(ann.id, ann.is_active !== false)}
                          >
                            {ann.is_active === false ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Aktifleştir
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Gizle
                              </>
                            )}
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                            disabled={actionLoadingId === ann.id}
                            onClick={() => handleDeleteAnnouncement(ann.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* --- 1.3 YAKLAŞAN ETKİNLİKLER --- */}
            <TabsContent value="events" className="mt-6 space-y-8">
              <Card>
                <CardHeader>
                  <CardTitle>Yeni Etkinlik Ekle</CardTitle>
                  <CardDescription>
                    Ana sayfada ve etkinlikler sayfasında görünecek resmi bir organizasyon planlayın.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateEvent} className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Etkinlik Başlığı *</label>
                        <Input 
                          placeholder="Örn: Açık Kaynak Geliştiricileri Zirvesi" 
                          value={newEvent.title}
                          onChange={(e) => setNewEvent({...newEvent, title: e.target.value})}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Kategori</label>
                        <Select 
                          value={newEvent.category} 
                          onValueChange={(v) => setNewEvent({...newEvent, category: v || 'Buluşma'})}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Buluşma">Buluşma</SelectItem>
                            <SelectItem value="Atölye">Atölye</SelectItem>
                            <SelectItem value="Seminer">Seminer</SelectItem>
                            <SelectItem value="Hackathon">Hackathon</SelectItem>
                            <SelectItem value="Spor">Spor</SelectItem>
                            <SelectItem value="Diğer">Diğer</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Tarih & Saat *</label>
                        <Input 
                          type="datetime-local" 
                          value={newEvent.event_date}
                          onChange={(e) => setNewEvent({...newEvent, event_date: e.target.value})}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Konum *</label>
                        <Input 
                          placeholder="Örn: ODTÜ Teknokent veya Online (Google Meet)" 
                          value={newEvent.location}
                          onChange={(e) => setNewEvent({...newEvent, location: e.target.value})}
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Açıklama</label>
                      <Textarea 
                        placeholder="Etkinliğin kapsamı, katılımcı beklentisi ve detaylar..."
                        value={newEvent.description}
                        onChange={(e) => setNewEvent({...newEvent, description: e.target.value})}
                        rows={3}
                      />
                    </div>

                    <Button type="submit" disabled={isSubmittingEvent}>
                      {isSubmittingEvent ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          Oluşturuluyor...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4 mr-2" />
                          Etkinliği Kaydet
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Etkinlikler Listesi */}
              <div className="space-y-4">
                <h3 className="text-lg font-bold">Mevcut Etkinlikler ({events.length})</h3>
                {loading ? (
                  <p className="text-sm text-muted-foreground">Yükleniyor...</p>
                ) : events.length === 0 ? (
                  <Card className="p-8 text-center border-dashed">
                    <p className="text-sm text-muted-foreground">Kayıtlı etkinlik bulunmuyor.</p>
                  </Card>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {events.map((ev) => (
                      <Card key={ev.id} className="flex flex-col justify-between p-4 hover:shadow-sm transition-shadow">
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h4 className="font-semibold text-base">{ev.title}</h4>
                            <Badge variant="outline">{ev.category || 'Genel'}</Badge>
                          </div>
                          <div className="flex flex-col gap-1 text-xs text-muted-foreground mb-3">
                            <span className="flex items-center gap-1">
                              <CalendarIcon className="w-3.5 h-3.5 text-primary" />
                              {new Date(ev.event_date || ev.date || ev.created_at).toLocaleString('tr-TR', { 
                                day: 'numeric', 
                                month: 'long', 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </span>
                            {ev.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-primary" />
                                {ev.location}
                              </span>
                            )}
                          </div>
                          {ev.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{ev.description}</p>
                          )}
                        </div>
                        <div className="flex justify-end pt-2 border-t mt-2">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 px-2.5 text-xs flex items-center gap-1"
                            disabled={actionLoadingId === ev.id}
                            onClick={() => handleDeleteEvent(ev.id)}
                          >
                            {actionLoadingId === ev.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Etkinliği Sil
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* --- 1.4 OYLAMALAR & ÇEKİLİŞLER --- */}
            <TabsContent value="polls" className="mt-6">
              <PollsGiveawaysTab />
            </TabsContent>
          </Tabs>
        </TabsContent>
        )}

        {/* ======================================================== */}
        {/* 2. ÜYE & MODERASYON SEKMESİ (ADMIN)                      */}
        {/* ======================================================== */}
        {isFullAdmin && (
        <TabsContent value="moderation" className="mt-6 space-y-8">
          <AdminUsersModerationSection
            users={users}
            totalUsersCount={totalUsersCount}
            adminUsersCount={adminUsersCount}
            recent7DaysCount={recent7DaysCount}
            loading={loading}
            canManageUsers={isFullAdmin}
            isSuperAdmin={isSuperAdmin}
            currentProfileId={profile?.id}
            actionLoadingId={actionLoadingId}
            onUpdateRole={handleUpdateRole}
            onToggleVerified={handleToggleVerified}
            onDeleteUser={handleDeleteUser}
          />

          <AdminForumModerationCard />

          <Card>
            <CardHeader>
              <CardTitle>Proje Moderasyonu</CardTitle>
              <CardDescription>Sistemdeki tüm projeleri inceleyebilir ve uygunsuz olanları silebilirsiniz.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? <p>Yükleniyor...</p> : projects.length === 0 ? <p>Proje bulunmuyor.</p> : (
                <div className="grid md:grid-cols-2 gap-4">
                  {projects.map(p => (
                    <Card key={p.id} className="border-red-100 dark:border-red-900/30">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-lg">{p.title}</CardTitle>
                        <CardDescription className="line-clamp-1">{p.summary}</CardDescription>
                      </CardHeader>
                      <CardFooter className="pt-2 justify-end">
                        <Button variant="destructive" size="sm" onClick={() => handleDeleteProject(p.id)}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Projeyi Sil
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        )}

        {/* ======================================================== */}
        {/* 2.2 MODERATÖR İÇİN FORUM & İÇERİK MODERASYONU            */}
        {/* ======================================================== */}
        {isModeratorOnly && (
          <TabsContent value="moderation-content" className="mt-6 space-y-8">
            <AdminForumModerationCard />

            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle>Proje Moderasyonu</CardTitle>
                <CardDescription>
                  Sistemdeki projeleri inceleyebilir ve topluluk kurallarına aykırı olanları kaldırabilirsiniz.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <p className="text-sm text-muted-foreground">Yükleniyor...</p>
                ) : projects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Proje bulunmuyor.</p>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {projects.map((p) => (
                      <Card key={p.id} className="rounded-2xl border-red-100 dark:border-red-900/30">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-lg">{p.title}</CardTitle>
                          <CardDescription className="line-clamp-1">{p.summary}</CardDescription>
                        </CardHeader>
                        <CardFooter className="pt-2 justify-end">
                          <Button variant="destructive" size="sm" onClick={() => handleDeleteProject(p.id)}>
                            <Trash2 className="w-4 h-4 mr-2" />
                            Projeyi Sil
                          </Button>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ======================================================== */}
        {/* 2.5 ŞİKAYETLER SEKMESİ                                   */}
        {/* ======================================================== */}
        <TabsContent value="reports" className="mt-6">
          <AdminReportsTab
            currentAdminId={profile?.id}
            onPendingCountChange={setPendingReportsCount}
          />
        </TabsContent>

        {/* ======================================================== */}
        {/* 3. TOPLULUKLAR SEKMESİ (YALNIZCA ADMIN)                  */}
        {/* ======================================================== */}
        {isFullAdmin && (
        <TabsContent value="communities" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Topluluk Onay & Moderasyon</CardTitle>
              <CardDescription>
                Kullanıcıların başvurduğu yeni toplulukları inceleyin, onaylayın (status: approved) veya reddedin (status: rejected).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p>Yükleniyor...</p>
              ) : groups.length === 0 ? (
                <p className="text-sm text-muted-foreground">Henüz kayıtlı topluluk bulunmuyor.</p>
              ) : (
                <div className="grid gap-4">
                  {groups.map((group) => {
                    const isPending = group.status === 'pending';
                    const isApproved = group.status === 'approved' || !group.status;
                    const isRejected = group.status === 'rejected';

                    return (
                      <Card key={group.id} className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-lg">{group.name}</h3>
                            <Badge variant="outline">{group.category}</Badge>
                            {isPending ? (
                              <Badge className="bg-amber-500 hover:bg-amber-600 text-white">Onay Bekliyor</Badge>
                            ) : isRejected ? (
                              <Badge variant="destructive">Reddedildi</Badge>
                            ) : (
                              <Badge className="bg-emerald-600 text-white">Onaylandı</Badge>
                            )}
                            <span className="text-xs text-muted-foreground">({group.members_count || 0} Üye)</span>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">{group.description}</p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap self-end md:self-center">
                          <Button
                            size="sm"
                            disabled={actionLoadingId === group.id || isApproved}
                            onClick={() => handleUpdateGroupStatus(group.id, 'approved')}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                          >
                            {actionLoadingId === group.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            ) : (
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />
                            )}
                            Onayla
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionLoadingId === group.id || isRejected}
                            onClick={() => handleUpdateGroupStatus(group.id, 'rejected')}
                            className="text-destructive border-destructive hover:bg-destructive/10 disabled:opacity-50"
                          >
                            {actionLoadingId === group.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                            )}
                            Reddet
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={actionLoadingId === group.id}
                            onClick={() => handleDeleteGroup(group.id)}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        )}

        {/* ======================================================== */}
        {/* 4. JUNIOR NIGHT QR & POSTER TAKİBİ SEKMESİ (ADMIN)       */}
        {/* ======================================================== */}
        {isFullAdmin && (
        <TabsContent value="qr" className="mt-6">
          <JuniorNightQrTab />
        </TabsContent>
        )}

        {/* ======================================================== */}
        {/* 5. HAKKIMIZDA YÖNETİMİ SEKMESİ (SADECE SUPER ADMIN)      */}
        {/* ======================================================== */}
        {isSuperAdmin && (
          <TabsContent value="about" className="mt-6 space-y-6">
            <AboutManagementTab
              initialData={aboutRecord}
              initialAboutId={aboutId}
              onSaved={(saved, savedId) => {
                setAboutId(savedId);
                setAboutRecord({ ...saved, id: savedId });
              }}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
