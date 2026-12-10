"use client";

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  Loader2,
  Lock,
  Unlock,
  SendIcon,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  UserPlus,
  Clock,
  Users,
  GraduationCap,
  Building2,
  Target
} from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

const joinSchema = z.object({
  roleOrNote: z.string().min(5, { message: 'Lütfen topluluğa katılım amacınızı/rolünüzü kısaca açıklayın.' }),
});

type JoinFormValues = z.infer<typeof joinSchema>;
type MembershipStatus = 'Approved' | 'Pending';

type GroupMemberItem = {
  id?: string;
  group_id: string;
  user_id: string;
  role?: string | null;
  status: MembershipStatus;
  created_at?: string;
  profile?: {
    id: string;
    name?: string | null;
    email?: string | null;
    avatar?: string | null;
    major?: string | null;
    university?: string | null;
  } | null;
};

export default function GroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const groupId = unwrappedParams.id;
  const router = useRouter();

  const [group, setGroup] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<GroupMemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isSubmittingJoin, setIsSubmittingJoin] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingApproval, setIsUpdatingApproval] = useState(false);
  const [processingRequestKey, setProcessingRequestKey] = useState<string | null>(null);

  const supabase = createClient();

  const form = useForm<JoinFormValues>({
    resolver: zodResolver(joinSchema),
    defaultValues: { roleOrNote: '' },
  });

  async function loadGroup() {
    setLoading(true);
    // 1. Fetch current user & role
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUser(user);

    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('id, name, email, avatar, major, university, platform_role')
        .eq('id', user.id)
        .single();
      setCurrentUserProfile(profile || null);
      setCurrentUserRole(profile?.platform_role || 'user');
    } else {
      setCurrentUserProfile(null);
      setCurrentUserRole(null);
    }

    // 2. Fetch Group & Group Members in parallel
    const [{ data: groupData }, { data: membersData }] = await Promise.all([
      supabase.from('groups').select('*').eq('id', groupId).single(),
      supabase.from('group_members').select('*').eq('group_id', groupId),
    ]);

    if (groupData) setGroup(groupData);

    const rawMembers = (membersData || []) as GroupMemberItem[];
    if (rawMembers.length > 0) {
      const memberUserIds = Array.from(new Set(rawMembers.map((m) => m.user_id).filter(Boolean)));
      let profilesById: Record<string, any> = {};

      if (memberUserIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, name, email, avatar, major, university')
          .in('id', memberUserIds);

        (profilesData || []).forEach((p: any) => {
          profilesById[p.id] = p;
        });
      }

      const enriched: GroupMemberItem[] = rawMembers.map((m) => ({
        ...m,
        profile: profilesById[m.user_id] || null,
      }));
      setGroupMembers(enriched);
    } else {
      setGroupMembers([]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadGroup();
  }, [groupId, supabase]);

  const isAdminRole = currentUserRole === 'super_admin' || currentUserRole === 'admin';
  const isFounderOwner = Boolean(currentUser?.id && group?.owner_id === currentUser.id);
  const isOwner = Boolean(
    currentUser?.id &&
      (currentUser.id === group?.owner_id || currentUser.id === group?.creator_id)
  );
  const myMembership = currentUser?.id
    ? groupMembers.find((m) => m.user_id === currentUser.id) || null
    : null;
  const membershipStatus: MembershipStatus | null =
    myMembership?.status === 'Approved' || myMembership?.status === 'Pending'
      ? myMembership.status
      : null;
  const isFounderMember = Boolean(
    myMembership && myMembership.role === 'Kurucu' && myMembership.status === 'Approved'
  );

  const canManageRequests = Boolean(
    currentUser &&
      currentUserRole !== 'viewer' &&
      (isOwner || isFounderMember || isAdminRole)
  );
  const canDeleteGroup = Boolean(
    currentUser &&
      currentUserRole !== 'viewer' &&
      (isOwner || isAdminRole)
  );
  const isOpen = group?.is_open !== false;

  const approvedMembers = groupMembers.filter((m) => m.status === 'Approved');
  const pendingRequests = groupMembers.filter((m) => m.status === 'Pending');

  async function toggleGroupStatus() {
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }
    if (!currentUser || (!isOwner && !isFounderMember && !isAdminRole) || isTogglingStatus) return;
    setIsTogglingStatus(true);

    const nextIsOpen = !isOpen;
    const previousGroup = group;

    // Optimistic UI
    setGroup((prev: any) => (prev ? { ...prev, is_open: nextIsOpen } : prev));

    try {
      const { error } = await supabase
        .from('groups')
        .update({ is_open: nextIsOpen })
        .eq('id', groupId);

      if (error) {
        setGroup(previousGroup);
        toast.error('Katılım modu güncellenemedi: ' + error.message);
      } else {
        toast.success(
          nextIsOpen
            ? 'Topluluk açık katılıma geçirildi (doğrudan katılınabilir).'
            : 'Topluluk onaylı katılıma geçirildi (yönetici onayı gerekir).'
        );
        router.refresh();
      }
    } catch (err: any) {
      setGroup(previousGroup);
      console.error('Katılım modu değiştirme hatası:', err);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsTogglingStatus(false);
    }
  }

  async function handleDeleteGroup() {
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }
    if (!canDeleteGroup || isDeleting) return;
    const confirmed = window.confirm('Bu topluluğu silmek istediğinize emin misiniz?');
    if (!confirmed) return;

    const previousGroup = group;
    setIsDeleting(true);
    // Optimistic UI: Yerel state'ten anında kaldır
    setGroup(null);

    try {
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);

      if (error) {
        setGroup(previousGroup);
        toast.error('Topluluk silinemedi: ' + error.message);
        return;
      }

      toast.success('Topluluk başarıyla silindi.');
      router.push('/groups');
    } catch (err: any) {
      setGroup(previousGroup);
      console.error('Topluluk silme hatası:', err);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleUpdateGroupApproval(newStatus: 'approved' | 'rejected') {
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }
    if (!isAdminRole || isUpdatingApproval) return;
    setIsUpdatingApproval(true);
    try {
      const { error } = await supabase
        .from('groups')
        .update({ status: newStatus })
        .eq('id', groupId);

      if (error) {
        toast.error('Durum güncellenemedi: ' + error.message);
      } else {
        toast.success(newStatus === 'approved' ? 'Topluluk onaylandı.' : 'Topluluk reddedildi.');
        setGroup((prev: any) => (prev ? { ...prev, status: newStatus } : prev));
        router.refresh();
      }
    } catch (err: any) {
      console.error('Onay güncelleme hatası:', err);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsUpdatingApproval(false);
    }
  }

  // Açık toplulukta (is_open === true) doğrudan 'Approved' olarak katılma
  async function handleDirectJoin() {
    if (!currentUser) {
      toast.error('Topluluğa katılmak için giriş yapmalısınız.');
      return;
    }
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }
    if (isSubmittingJoin) return;

    const previousMembers = groupMembers;
    const previousGroup = group;
    const nextMembersCount = (group?.members_count || 0) + 1;
    const optimisticMember: GroupMemberItem = {
      group_id: groupId,
      user_id: currentUser.id,
      role: 'Üye',
      status: 'Approved',
      profile: currentUserProfile,
    };

    setIsSubmittingJoin(true);
    // Optimistic UI
    setGroupMembers((prev) => [...prev.filter((m) => m.user_id !== currentUser.id), optimisticMember]);
    setGroup((prev: any) => (prev ? { ...prev, members_count: nextMembersCount } : prev));

    try {
      const { data: inserted, error: insertError } = await supabase
        .from('group_members')
        .insert({
          group_id: groupId,
          user_id: currentUser.id,
          role: 'Üye',
          status: 'Approved',
        })
        .select()
        .single();

      if (insertError) {
        setGroupMembers(previousMembers);
        setGroup(previousGroup);
        toast.error('Topluluğa katılınamadı: ' + insertError.message);
        return;
      }

      if (inserted) {
        setGroupMembers((prev) =>
          prev.map((m) =>
            m.user_id === currentUser.id ? { ...inserted, profile: currentUserProfile } : m
          )
        );
      }

      const { error: countError } = await supabase
        .from('groups')
        .update({ members_count: nextMembersCount })
        .eq('id', groupId);

      if (countError) {
        console.error('Üye sayacı güncelleme hatası:', countError);
      }

      toast.success('Topluluğa başarıyla katıldınız!');
    } catch (err: any) {
      setGroupMembers(previousMembers);
      setGroup(previousGroup);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsSubmittingJoin(false);
    }
  }

  // Onaylı toplulukta (is_open === false) 'Pending' katılım isteği gönderme
  async function onJoinSubmit(data: JoinFormValues) {
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Lütfen giriş yapın.');
      return;
    }

    const targetStatus: MembershipStatus = isOpen ? 'Approved' : 'Pending';
    const previousMembers = groupMembers;
    const previousGroup = group;
    const nextMembersCount = (group?.members_count || 0) + 1;

    setIsSubmittingJoin(true);
    // Optimistic UI
    const optimisticMember: GroupMemberItem = {
      group_id: groupId,
      user_id: user.id,
      role: data.roleOrNote,
      status: targetStatus,
      profile: currentUserProfile,
    };
    setGroupMembers((prev) => [...prev.filter((m) => m.user_id !== user.id), optimisticMember]);
    if (targetStatus === 'Approved') {
      setGroup((prev: any) => (prev ? { ...prev, members_count: nextMembersCount } : prev));
    }

    try {
      const { data: inserted, error } = await supabase
        .from('group_members')
        .insert({
          group_id: groupId,
          user_id: user.id,
          role: data.roleOrNote,
          status: targetStatus,
        })
        .select()
        .single();

      if (error) {
        setGroupMembers(previousMembers);
        setGroup(previousGroup);
        toast.error('Katılım isteği gönderilirken hata oluştu: ' + error.message);
        return;
      }

      if (inserted) {
        setGroupMembers((prev) =>
          prev.map((m) => (m.user_id === user.id ? { ...inserted, profile: currentUserProfile } : m))
        );
      }

      if (targetStatus === 'Approved') {
        await supabase.from('groups').update({ members_count: nextMembersCount }).eq('id', groupId);
        toast.success('Topluluğa başarıyla katıldınız!');
      } else {
        const targetOwnerId = group?.owner_id || group?.creator_id;
        if (targetOwnerId && targetOwnerId !== user.id) {
          await supabase.from('notifications').insert({
            user_id: targetOwnerId,
            type: 'group_request',
            message: `${user.email} "${group.name}" topluluğuna katılmak istiyor.`,
            related_entity_id: group.id,
          });
        }
        toast.success('Katılım isteği gönderildi! Yönetici onayı bekleniyor.');
      }

      form.reset();
      setOpen(false);
    } catch (err: any) {
      setGroupMembers(previousMembers);
      setGroup(previousGroup);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsSubmittingJoin(false);
    }
  }

  async function handleLeaveGroup() {
    if (!currentUser || !myMembership || isLeaving) return;
    if (isOwner) {
      toast.error('Topluluk kurucusu topluluktan ayrılamaz; dilerseniz topluluğu silebilirsiniz.');
      return;
    }
    const confirmed = window.confirm('Bu topluluktan ayrılmak istediğinize emin misiniz?');
    if (!confirmed) return;

    const previousMembers = groupMembers;
    const previousGroup = group;
    const nextMembersCount = Math.max(0, (group?.members_count || 1) - 1);

    setIsLeaving(true);
    setGroupMembers((prev) => prev.filter((m) => m.user_id !== currentUser.id));
    if (myMembership.status === 'Approved') {
      setGroup((prev: any) => (prev ? { ...prev, members_count: nextMembersCount } : prev));
    }

    try {
      const deleteQuery = myMembership.id
        ? supabase.from('group_members').delete().eq('id', myMembership.id)
        : supabase
            .from('group_members')
            .delete()
            .eq('group_id', groupId)
            .eq('user_id', currentUser.id);

      const { error } = await deleteQuery;
      if (error) {
        setGroupMembers(previousMembers);
        setGroup(previousGroup);
        toast.error('Topluluktan ayrılınamadı: ' + error.message);
        return;
      }

      if (myMembership.status === 'Approved') {
        await supabase.from('groups').update({ members_count: nextMembersCount }).eq('id', groupId);
      }

      toast.success('Topluluktan ayrıldınız.');
    } catch (err: any) {
      setGroupMembers(previousMembers);
      setGroup(previousGroup);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsLeaving(false);
    }
  }

  // Bekleyen katılım isteğini onaylama (Optimistic UI: status -> 'Approved', members_count +1)
  async function handleApproveRequest(request: GroupMemberItem) {
    if (!canManageRequests) return;
    const reqKey = request.id || request.user_id;
    if (processingRequestKey === reqKey) return;

    const previousMembers = groupMembers;
    const previousGroup = group;
    const nextMembersCount = (group?.members_count || 0) + 1;

    setProcessingRequestKey(reqKey);

    // Optimistic UI: İsteği anında 'Approved' yap ve üye sayacını artır
    setGroupMembers((prev) =>
      prev.map((m) =>
        (request.id ? m.id === request.id : m.user_id === request.user_id)
          ? { ...m, status: 'Approved' }
          : m
      )
    );
    setGroup((prev: any) => (prev ? { ...prev, members_count: nextMembersCount } : prev));

    try {
      const updateQuery = request.id
        ? supabase.from('group_members').update({ status: 'Approved' }).eq('id', request.id)
        : supabase
            .from('group_members')
            .update({ status: 'Approved' })
            .eq('group_id', groupId)
            .eq('user_id', request.user_id);

      const { data: updatedRows, error: updateError } = await updateQuery.select();

      if (updateError || !updatedRows || updatedRows.length === 0) {
        setGroupMembers(previousMembers);
        setGroup(previousGroup);
        toast.error(
          'Katılım isteği onaylanamadı: ' +
            (updateError?.message || 'Güncelleme yetkiniz yok veya kayıt bulunamadı.')
        );
        return;
      }

      const { error: countError } = await supabase
        .from('groups')
        .update({ members_count: nextMembersCount })
        .eq('id', groupId);

      if (countError) {
        setGroup(previousGroup);
        toast.error('Üyelik onaylandı ancak üye sayacı güncellenemedi: ' + countError.message);
        return;
      }

      // Onaylanan kullanıcıya bildirim gönder (best-effort)
      await supabase.from('notifications').insert({
        user_id: request.user_id,
        type: 'group_approved',
        message: `"${group?.name}" topluluğuna katılım isteğiniz onaylandı.`,
        related_entity_id: groupId,
      });

      toast.success('Katılım isteği onaylandı.');
    } catch (err: any) {
      setGroupMembers(previousMembers);
      setGroup(previousGroup);
      toast.error('Onaylama sırasında hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setProcessingRequestKey(null);
    }
  }

  // Bekleyen katılım isteğini reddetme (Optimistic UI: group_members'tan delete)
  async function handleRejectRequest(request: GroupMemberItem) {
    if (!canManageRequests) return;
    const reqKey = request.id || request.user_id;
    if (processingRequestKey === reqKey) return;

    const previousMembers = groupMembers;
    setProcessingRequestKey(reqKey);

    // Optimistic UI: İsteği yerel listeden anında kaldır
    setGroupMembers((prev) =>
      prev.filter((m) => (request.id ? m.id !== request.id : m.user_id !== request.user_id))
    );

    try {
      const deleteQuery = request.id
        ? supabase.from('group_members').delete().eq('id', request.id)
        : supabase
            .from('group_members')
            .delete()
            .eq('group_id', groupId)
            .eq('user_id', request.user_id);

      const { error } = await deleteQuery;

      if (error) {
        setGroupMembers(previousMembers);
        toast.error('Katılım isteği reddedilemedi: ' + error.message);
        return;
      }

      toast.success('Katılım isteği reddedildi.');
    } catch (err: any) {
      setGroupMembers(previousMembers);
      toast.error('Reddetme sırasında hata oluştu: ' + (err?.message || 'Bilinmeyen hata'));
    } finally {
      setProcessingRequestKey(null);
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center flex items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin" />
        Yükleniyor...
      </div>
    );
  }

  if (!group) {
    if (isDeleting) {
      return (
        <div className="p-8 text-center flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          Topluluk siliniyor...
        </div>
      );
    }
    return <div className="p-8 text-center">Topluluk bulunamadı.</div>;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl min-h-[calc(100vh-4rem)] flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="min-w-0 w-full md:w-auto">
          <div className="flex items-center gap-2 sm:gap-3 mb-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">{group.name}</h1>
            {group.status === 'pending' && (
              <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-medium">
                Onay Bekliyor
              </Badge>
            )}
            {group.status === 'rejected' && (
              <Badge variant="destructive">
                Reddedildi
              </Badge>
            )}
            <Badge variant={isOpen ? 'default' : 'secondary'}>
              {isOpen ? 'Açık Topluluk' : 'Onaylı Katılım'}
            </Badge>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-muted-foreground text-sm">
            <span className="break-words">{group.category}</span>
            {isFounderOwner && (
              <>
                <span>•</span>
                <Badge variant="outline" className="text-xs font-medium gap-1">
                  <Users className="w-3 h-3" />
                  {group.members_count ?? approvedMembers.length} Üye
                </Badge>
              </>
            )}
          </div>
          {(group.university || group.faculty) && (
            <div className="flex items-center gap-2 flex-wrap mt-2.5">
              {group.university && (
                <Badge variant="secondary" className="text-xs font-normal gap-1.5 py-1 max-w-full">
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{group.university}</span>
                </Badge>
              )}
              {group.faculty && (
                <Badge variant="outline" className="text-xs font-normal gap-1.5 py-1 max-w-full">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{group.faculty}</span>
                </Badge>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto flex-wrap">
          {(isOwner || isFounderMember || isAdminRole) && currentUserRole !== 'viewer' && (
            <Button
              variant={isOpen ? 'outline' : 'default'}
              size="lg"
              disabled={isTogglingStatus || isDeleting}
              onClick={toggleGroupStatus}
              className="font-medium flex items-center gap-2"
            >
              {isTogglingStatus ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isOpen ? (
                <Lock className="w-4 h-4 text-muted-foreground" />
              ) : (
                <Unlock className="w-4 h-4" />
              )}
              {isOpen ? 'Onaylı Katılıma Geç' : 'Açık Katılıma Geç'}
            </Button>
          )}

          {!isOwner && (
            membershipStatus === 'Approved' ? (
              <Button
                variant="outline"
                size="lg"
                disabled={isLeaving}
                onClick={handleLeaveGroup}
              >
                {isLeaving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Topluluktan Ayrıl
              </Button>
            ) : membershipStatus === 'Pending' ? (
              <Button variant="secondary" size="lg" disabled className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                İstek Beklemede
              </Button>
            ) : isOpen ? (
              <Button
                size="lg"
                disabled={isSubmittingJoin}
                onClick={handleDirectJoin}
                className="flex items-center gap-2"
              >
                {isSubmittingJoin ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                Topluluğa Katıl
              </Button>
            ) : (
              <Dialog
                open={open}
                onOpenChange={(val) => {
                  if (val && currentUserRole === 'viewer') {
                    toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
                    return;
                  }
                  setOpen(val);
                }}
              >
                <DialogTrigger
                  render={
                    <Button
                      size="lg"
                      onClick={(e) => {
                        if (currentUserRole === 'viewer') {
                          e.preventDefault();
                          toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
                        }
                      }}
                    >
                      Katılım İsteği Gönder
                    </Button>
                  }
                />
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Topluluğa Katılım İsteği</DialogTitle>
                    <DialogDescription>
                      Bu topluluk onaylı katılım ile üye kabul etmektedir. Topluluk yöneticisine katılım amacınızı veya rolünüzü belirtin.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onJoinSubmit)} className="space-y-4 py-4">
                      <FormField
                        control={form.control}
                        name="roleOrNote"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Rol / Not</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Örn: Node.js tarafında tecrübeliyim, tartışmalara katkı sağlayabilirim..."
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="flex justify-end gap-2 pt-4">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setOpen(false)}
                          disabled={isSubmittingJoin}
                        >
                          İptal
                        </Button>
                        <Button type="submit" disabled={isSubmittingJoin}>
                          {isSubmittingJoin ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin mr-2" />
                              Gönderiliyor...
                            </>
                          ) : (
                            'İstek Gönder'
                          )}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )
          )}

          {canDeleteGroup && (
            <Button
              variant="destructive"
              size="lg"
              disabled={isDeleting || isTogglingStatus}
              onClick={handleDeleteGroup}
              className="font-medium flex items-center gap-2"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Topluluğu Sil
            </Button>
          )}
        </div>
      </div>

      {(group.purpose || group.description) && (
        <Card className="mb-6">
          <CardContent className="p-5 space-y-4">
            {group.purpose && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Target className="w-4 h-4 text-primary shrink-0" />
                  <span>Topluluk Amacı</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                  {group.purpose}
                </p>
              </div>
            )}
            {group.description && (
              <div className={group.purpose ? 'pt-3 border-t space-y-1' : 'space-y-1'}>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Hakkında
                </span>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                  {group.description}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Admin Topluluk Yayın Onay / Red Paneli */}
      {isAdminRole && (
        <div className="mb-6 p-4 rounded-lg border bg-muted/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold">Admin Moderasyonu:</span>
            <span className="text-xs text-muted-foreground">Mevcut Durum:</span>
            {group.status === 'pending' ? (
              <Badge className="bg-amber-500 text-white">Onay Bekliyor</Badge>
            ) : group.status === 'rejected' ? (
              <Badge variant="destructive">Reddedildi</Badge>
            ) : (
              <Badge className="bg-emerald-600 text-white">Onaylandı</Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={isUpdatingApproval || group.status === 'approved'}
              onClick={() => handleUpdateGroupApproval('approved')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
            >
              {isUpdatingApproval ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <CheckCircle className="w-3.5 h-3.5 mr-1" />}
              Onayla
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isUpdatingApproval || group.status === 'rejected'}
              onClick={() => handleUpdateGroupApproval('rejected')}
              className="text-destructive border-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              {isUpdatingApproval ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <XCircle className="w-3.5 h-3.5 mr-1" />}
              Reddet
            </Button>
          </div>
        </div>
      )}

      {!isAdminRole && group.status === 'pending' && (
        <div className="mb-6 p-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Bu topluluk henüz yönetici incelemesindedir ve onay beklemektedir.</span>
        </div>
      )}

      {/* Bekleyen Katılım İstekleri Paneli (Kurucu / 'Kurucu' Rolü / Admin / Super Admin) */}
      {canManageRequests && (pendingRequests.length > 0 || !isOpen) && (
        <Card className="mb-6 border-amber-500/30 bg-amber-500/5">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <CardTitle className="text-base">
                  Bekleyen Katılım İstekleri ({pendingRequests.length})
                </CardTitle>
              </div>
              {pendingRequests.length > 0 && (
                <Badge className="bg-amber-500 text-white">
                  {pendingRequests.length} Onay Bekliyor
                </Badge>
              )}
            </div>
            <CardDescription>
              Topluluğa katılmak isteyen kullanıcıların isteklerini tek tıkla onaylayabilir veya reddedebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Şu anda bekleyen katılım isteği bulunmuyor.
              </p>
            ) : (
              <div className="space-y-3">
                {pendingRequests.map((req) => {
                  const reqKey = req.id || req.user_id;
                  const displayName = req.profile?.name || req.profile?.email || 'Kullanıcı';
                  const subInfo = [req.profile?.university, req.profile?.major].filter(Boolean).join(' • ');
                  const isBusy = processingRequestKey === reqKey;

                  return (
                    <div
                      key={reqKey}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-background p-3.5"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Avatar className="w-9 h-9 shrink-0 border">
                          <AvatarImage
                            src={
                              req.profile?.avatar ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random`
                            }
                          />
                          <AvatarFallback>{displayName[0]?.toUpperCase() || 'U'}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold truncate">{displayName}</p>
                          {subInfo && (
                            <p className="text-xs text-muted-foreground truncate">{subInfo}</p>
                          )}
                          {req.role && (
                            <p className="text-xs text-foreground/80 mt-1">
                              <span className="font-medium text-muted-foreground">Not / Rol: </span>
                              {req.role}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <Button
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleApproveRequest(req)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                          ) : (
                            <CheckCircle className="w-3.5 h-3.5 mr-1" />
                          )}
                          Onayla
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleRejectRequest(req)}
                          className="text-destructive border-destructive/40 hover:bg-destructive/10"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                          )}
                          Reddet
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="flex-1 flex flex-col overflow-hidden min-h-[360px]">
        <CardHeader className="border-b bg-muted/20 pb-4">
          <CardTitle className="text-lg">Sohbet & Forum Kanalı</CardTitle>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-4 flex flex-col justify-end">
          {isOwner || isAdminRole || membershipStatus === 'Approved' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Avatar className="w-8 h-8">
                  <AvatarFallback>T</AvatarFallback>
                </Avatar>
                <div className="bg-muted p-3 rounded-2xl rounded-tl-none">
                  <p className="text-sm font-semibold mb-1">Topluluk Yöneticisi</p>
                  <p className="text-sm">Topluluğa hoş geldiniz! Gerçek mesajlaşma altyapısı bir sonraki sprintte eklenecektir.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground my-auto">
              Sohbeti görebilmek için topluluğun onaylı bir üyesi olmalısınız.
            </div>
          )}
        </CardContent>

        <div className="p-4 border-t bg-background flex items-center gap-2">
          <Input
            placeholder="Mesajınızı yazın..."
            className="flex-1"
            disabled={!isOwner && !isAdminRole && membershipStatus !== 'Approved'}
          />
          <Button size="icon" disabled={!isOwner && !isAdminRole && membershipStatus !== 'Approved'}>
            <SendIcon className="w-4 h-4" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
