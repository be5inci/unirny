"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';

import { Card, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Trash2, UserPlus, Clock, CheckCircle2, GraduationCap, Building2, Target, Users } from 'lucide-react';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { createClient } from '@/utils/supabase/client';

const groupSchema = z.object({
  name: z.string().min(3, { message: 'Topluluk adı en az 3 karakter olmalıdır.' }),
  category: z.string().min(2, { message: 'Kategori belirtilmelidir.' }),
  university: z.string().min(2, { message: 'Üniversite adı belirtilmelidir.' }),
  faculty: z.string().min(2, { message: 'Fakülte adı belirtilmelidir.' }),
  purpose: z.string().min(10, { message: 'Topluluk amacı en az 10 karakter olmalıdır.' }),
  description: z.string().min(10, { message: 'Açıklama en az 10 karakter olmalıdır.' }),
});

type GroupFormValues = z.infer<typeof groupSchema>;
type MembershipStatus = 'Approved' | 'Pending';

export default function GroupsPage() {
  const [groups, setGroups] = useState<any[]>([]);
  const [memberships, setMemberships] = useState<Record<string, { status: MembershipStatus; role?: string }>>({});
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [profileDefaults, setProfileDefaults] = useState<{ university: string; faculty: string }>({
    university: '',
    faculty: '',
  });
  const supabase = createClient();

  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: '',
      category: '',
      university: '',
      faculty: '',
      purpose: '',
      description: '',
    },
  });

  async function loadGroups() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUser(user);

    const groupsPromise = supabase
      .from('groups')
      .select('id, name, category, university, faculty, purpose, description, owner_id, is_open, status, members_count, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    let userIsAdmin = false;
    let groupsRes: { data: any[] | null; error: any };

    if (user) {
      const [{ data: profile }, { data: myMemberships }, fetchedGroups] = await Promise.all([
        supabase
          .from('profiles')
          .select('platform_role, university, faculty')
          .eq('id', user.id)
          .single(),
        supabase
          .from('group_members')
          .select('group_id, status, role')
          .eq('user_id', user.id),
        groupsPromise,
      ]);

      groupsRes = fetchedGroups;
      const role = profile?.platform_role || 'user';
      setCurrentUserRole(role);
      setProfileDefaults({
        university: profile?.university || '',
        faculty: profile?.faculty || '',
      });
      if (role === 'admin' || role === 'super_admin') {
        userIsAdmin = true;
      }

      const membershipMap: Record<string, { status: MembershipStatus; role?: string }> = {};
      (myMemberships || []).forEach((m: any) => {
        if (m.status === 'Approved' || m.status === 'Pending') {
          membershipMap[m.group_id] = { status: m.status, role: m.role };
        }
      });
      setMemberships(membershipMap);
    } else {
      setCurrentUserRole(null);
      setProfileDefaults({ university: '', faculty: '' });
      setMemberships({});
      groupsRes = await groupsPromise;
    }

    const { data, error } = groupsRes;

    if (data && !error) {
      // Admin her şeyi görür.
      // Kurucu kendi pending veya rejected topluluklarını da sarı/kırmızı badge ile görür.
      // Diğer kullanıcılar yalnızca approved (veya status null olan eski kayıtları) görür.
      const visibleGroups = data.filter((g: any) => {
        if (userIsAdmin) return true;
        if (user && g.owner_id === user.id) return true;
        return g.status === 'approved' || !g.status;
      });
      setGroups(visibleGroups);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadGroups();
  }, []);

  async function onSubmit(data: GroupFormValues) {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      toast.error('Lütfen önce giriş yapın');
      return;
    }

    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }

    setIsSubmitting(true);
    const trimmedPayload = {
      name: data.name.trim(),
      category: data.category.trim(),
      university: data.university.trim(),
      faculty: data.faculty.trim(),
      purpose: data.purpose.trim(),
      description: data.description.trim(),
      owner_id: user.id,
      is_open: true,
      status: 'pending',
      members_count: 1,
    };

    // Optimistic UI: Yeni topluluğu yerel listeye anında ekle
    const tempId = `temp-${Date.now()}`;
    const optimisticGroup = {
      id: tempId,
      ...trimmedPayload,
      created_at: new Date().toISOString(),
    };
    const prevMemberships = { ...memberships };

    setGroups((prev) => [optimisticGroup, ...prev]);
    setMemberships((prev) => ({
      ...prev,
      [tempId]: { status: 'Approved', role: 'Kurucu' },
    }));
    setOpen(false);
    form.reset({
      name: '',
      category: '',
      university: profileDefaults.university,
      faculty: profileDefaults.faculty,
      purpose: '',
      description: '',
    });

    try {
      const { data: newGroup, error: groupError } = await supabase
        .from('groups')
        .insert(trimmedPayload)
        .select()
        .single();

      if (groupError || !newGroup) {
        setGroups((prev) => prev.filter((g) => g.id !== tempId));
        setMemberships(prevMemberships);
        toast.error('Topluluk oluşturulurken bir hata oluştu: ' + (groupError?.message || ''));
        return;
      }

      // Geçici kaydı veritabanından dönen gerçek kayıtla değiştir
      setGroups((prev) => prev.map((g) => (g.id === tempId ? newGroup : g)));
      setMemberships((prev) => {
        const next = { ...prev };
        delete next[tempId];
        next[newGroup.id] = { status: 'Approved', role: 'Kurucu' };
        return next;
      });

      // Kurucuyu otomatik olarak group_members tablosuna da üye olarak kaydet
      const { error: memberError } = await supabase.from('group_members').insert({
        group_id: newGroup.id,
        user_id: user.id,
        role: 'Kurucu',
        status: 'Approved'
      });

      if (memberError) {
        toast.error('Topluluk oluşturuldu fakat kurucu üye kaydı yapılamadı: ' + memberError.message);
      } else {
        toast.success('Topluluk başvurunuz alındı! Yöneticilerimiz inceledikten sonra onaylanacaktır.');
      }
    } catch (err: any) {
      setGroups((prev) => prev.filter((g) => g.id !== tempId));
      setMemberships(prevMemberships);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleJoinGroup(group: any) {
    if (!currentUser) {
      toast.error('Topluluğa katılmak için giriş yapmalısınız.');
      return;
    }
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }
    if (joiningGroupId === group.id) return;

    const isOpen = group.is_open !== false;
    const targetStatus: MembershipStatus = isOpen ? 'Approved' : 'Pending';
    const prevMemberships = { ...memberships };
    const prevGroups = [...groups];
    const nextCount = (group.members_count || 0) + 1;

    setJoiningGroupId(group.id);

    // Optimistic UI: üyelik durumunu (ve açık topluluksa üye sayacını) anında güncelle
    setMemberships((prev) => ({
      ...prev,
      [group.id]: { status: targetStatus, role: 'Üye' },
    }));

    if (isOpen) {
      setGroups((prev) =>
        prev.map((g) => (g.id === group.id ? { ...g, members_count: nextCount } : g))
      );
    }

    try {
      const { error: memberError } = await supabase.from('group_members').insert({
        group_id: group.id,
        user_id: currentUser.id,
        role: 'Üye',
        status: targetStatus,
      });

      if (memberError) {
        setMemberships(prevMemberships);
        setGroups(prevGroups);
        toast.error('Katılım işlemi başarısız: ' + memberError.message);
        return;
      }

      if (isOpen) {
        const { error: countError } = await supabase
          .from('groups')
          .update({ members_count: nextCount })
          .eq('id', group.id);

        if (countError) {
          console.error('Üye sayacı güncelleme hatası:', countError);
        }
        toast.success('Topluluğa başarıyla katıldınız!');
      } else {
        const targetOwnerId = group.owner_id || group.creator_id;
        if (targetOwnerId && targetOwnerId !== currentUser.id) {
          await supabase.from('notifications').insert({
            user_id: targetOwnerId,
            type: 'group_request',
            message: `${currentUser.email} "${group.name}" topluluğuna katılmak istiyor.`,
            related_entity_id: group.id,
          });
        }
        toast.success('Katılım isteğiniz gönderildi! Yönetici onayı bekleniyor.');
      }
    } catch (err: any) {
      setMemberships(prevMemberships);
      setGroups(prevGroups);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setJoiningGroupId(null);
    }
  }

  async function handleDeleteGroup(groupId: string) {
    if (!currentUser) return;
    if (currentUserRole === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return;
    }

    const confirmed = window.confirm('Bu topluluğu silmek istediğinize emin misiniz?');
    if (!confirmed) return;

    const deletedIndex = groups.findIndex((g) => g.id === groupId);
    const deletedGroup = deletedIndex !== -1 ? groups[deletedIndex] : null;

    // Optimistic UI: Yerel state'ten anında kaldır
    setGroups((prev) => prev.filter((g) => g.id !== groupId));

    const rollback = (message: string) => {
      if (deletedGroup) {
        setGroups((prev) => {
          if (prev.some((g) => g.id === groupId)) return prev;
          const next = [...prev];
          const insertAt = Math.min(Math.max(deletedIndex, 0), next.length);
          next.splice(insertAt, 0, deletedGroup);
          return next;
        });
      }
      toast.error(message);
    };

    try {
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);

      if (error) {
        rollback('Topluluk silinemedi: ' + error.message);
        return;
      }

      toast.success('Topluluk başarıyla silindi.');
    } catch (err: any) {
      rollback('Topluluk silinirken bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Topluluklar</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">İlgi alanlarınıza uygun topluluklara katılın ve tartışmalara dahil olun.</p>
        </div>

        <Dialog open={open} onOpenChange={(val) => {
          if (val && currentUserRole === 'viewer') {
            toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
            return;
          }
          if (val) {
            form.reset({
              name: '',
              category: '',
              university: profileDefaults.university,
              faculty: profileDefaults.faculty,
              purpose: '',
              description: '',
            });
          }
          setOpen(val);
        }}>
          <DialogTrigger render={<Button className="w-full sm:w-auto shrink-0" onClick={(e) => {
            if (currentUserRole === 'viewer') {
              e.preventDefault();
              toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
            }
          }}>+ Topluluk Oluştur</Button>} />
          <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Yeni Topluluk Oluştur</DialogTitle>
              <DialogDescription>Ortak ilgi alanlarına sahip insanları bir araya getirin.</DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Topluluk Adı *</FormLabel>
                      <FormControl>
                        <Input placeholder="Örn: Yapay Zeka Araştırmaları" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Kategori *</FormLabel>
                      <FormControl>
                        <Input placeholder="Örn: Teknoloji" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="university"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Üniversite Adı *</FormLabel>
                        <FormControl>
                          <Input placeholder="Örn: Ankara Yıldırım Beyazıt Üniversitesi" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="faculty"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Fakülte Adı *</FormLabel>
                        <FormControl>
                          <Input placeholder="Örn: Siyasal Bilgiler Fakültesi / Tıp Fakültesi" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="purpose"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Topluluk Amacı *</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Topluluğun kuruluş amacı ve hedeflerini yazın..."
                          rows={2}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Açıklama *</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Bu topluluk neler yapar? Kimler katılmalı?" rows={3} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>İptal</Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Topluluk Oluşturuluyor...
                      </>
                    ) : (
                      'Topluluk Oluştur'
                    )}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-8 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          Yükleniyor...
        </div>
      ) : groups.length === 0 ? (
        <p className="text-muted-foreground">Henüz topluluk oluşturulmamış.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map((group) => {
            const isOpen = group.is_open !== false;
            const isPendingApproval = group.status === 'pending';
            const isRejected = group.status === 'rejected';
            const isFounderOwner = Boolean(currentUser?.id && group.owner_id === currentUser.id);
            const isOwner = Boolean(currentUser?.id && (group.owner_id === currentUser.id || group.creator_id === currentUser.id));
            const membership = memberships[group.id];
            const isApprovedMember = isOwner || membership?.status === 'Approved';
            const isPendingMember = !isApprovedMember && membership?.status === 'Pending';

            const canDeleteGroup =
              currentUserRole !== 'viewer' &&
              Boolean(
                isOwner ||
                  currentUserRole === 'super_admin' ||
                  currentUserRole === 'admin'
              );

            return (
              <Card key={group.id} className="flex flex-col">
                <CardHeader className="space-y-3">
                  <div className="flex justify-between items-start gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge>{group.category}</Badge>
                      {isPendingApproval && (
                        <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-medium">
                          Onay Bekliyor
                        </Badge>
                      )}
                      {isRejected && (
                        <Badge variant="destructive">
                          Reddedildi
                        </Badge>
                      )}
                      <Badge variant={isOpen ? 'outline' : 'secondary'}>
                        {isOpen ? 'Açık Topluluk' : 'Onaylı Katılım'}
                      </Badge>
                      {isApprovedMember && (
                        <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Üyesin
                        </Badge>
                      )}
                      {isPendingMember && (
                        <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400">
                          <Clock className="w-3 h-3 mr-1" />
                          İstek Beklemede
                        </Badge>
                      )}
                    </div>
                    {isFounderOwner && (
                      <Badge variant="outline" className="text-xs font-medium shrink-0 gap-1">
                        <Users className="w-3 h-3" />
                        {group.members_count || 0} Üye
                      </Badge>
                    )}
                  </div>

                  <div className="min-w-0">
                    <CardTitle className="text-xl break-words">{group.name}</CardTitle>
                    {(group.university || group.faculty) && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {group.university && (
                          <Badge variant="secondary" className="text-[11px] font-normal gap-1 max-w-full">
                            <GraduationCap className="w-3 h-3 shrink-0" />
                            <span className="truncate">{group.university}</span>
                          </Badge>
                        )}
                        {group.faculty && (
                          <Badge variant="outline" className="text-[11px] font-normal gap-1 max-w-full">
                            <Building2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">{group.faculty}</span>
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>

                  {group.purpose && (
                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground flex items-start gap-2 min-w-0">
                      <Target className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <p className="line-clamp-2 break-words min-w-0">
                        <span className="font-medium text-foreground">Amaç: </span>
                        {group.purpose}
                      </p>
                    </div>
                  )}

                  <CardDescription className="line-clamp-2 break-words">
                    {group.description}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto pt-6 flex gap-2">
                  <Button render={<Link href={`/groups/${group.id}`} />} className="flex-1" variant="outline">
                    İncele
                  </Button>
                  {currentUser && currentUserRole !== 'viewer' && !isApprovedMember && !isPendingMember && !isRejected && (
                    <Button
                      type="button"
                      className="flex-1"
                      disabled={joiningGroupId === group.id}
                      onClick={() => handleJoinGroup(group)}
                    >
                      {joiningGroupId === group.id ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                      ) : (
                        <UserPlus className="w-4 h-4 mr-1.5" />
                      )}
                      {isOpen ? 'Katıl' : 'İstek Gönder'}
                    </Button>
                  )}
                  {canDeleteGroup && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                      onClick={() => handleDeleteGroup(group.id)}
                      title="Topluluğu Sil"
                      aria-label="Topluluğu Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
