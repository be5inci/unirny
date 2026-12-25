"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { Loader2, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getInitials } from '@/lib/avatar';
import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { ProfileVerificationModal } from '@/components/common/ProfileVerificationModal';
import { hasApprovedProfile } from '@/lib/profile-verification';

import dynamic from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const DirectMessageModal = dynamic(
  () => import('@/components/common/DirectMessageModal').then((mod) => mod.DirectMessageModal),
  { ssr: false }
);
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { createClient } from '@/utils/supabase/client';

const meetupSchema = z.object({
  title: z.string().min(5, { message: 'Başlık en az 5 karakter olmalıdır.' }),
  description: z.string().min(10, { message: 'Açıklama en az 10 karakter olmalıdır.' }),
  city: z.string().min(2, { message: 'Şehir gereklidir.' }),
  date: z.string().min(10, { message: 'Geçerli bir tarih girin.' }),
  location: z.string().min(3, { message: 'Mekan gereklidir.' }),
});

type MeetupFormValues = z.infer<typeof meetupSchema>;

export default function MatchingPage() {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [meetups, setMeetups] = useState<any[]>([]);
  const [myRsvps, setMyRsvps] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [cityFilter, setCityFilter] = useState('');
  const [majorFilter, setMajorFilter] = useState('');
  const [uniFilter, setUniFilter] = useState('');

  const [openMeetupModal, setOpenMeetupModal] = useState(false);
  const [isSubmittingMeetup, setIsSubmittingMeetup] = useState(false);
  const [selectedDmUser, setSelectedDmUser] = useState<any>(null);
  const [isDmModalOpen, setIsDmModalOpen] = useState(false);
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  async function verifyProfileForMeetupCreation() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      toast.info('Buluşma oluşturmak için giriş yapmalısınız.');
      router.push('/login');
      return null;
    }

    const { data: myProfile } = await supabase
      .from('profiles')
      .select('platform_role, is_verified')
      .eq('id', user.id)
      .maybeSingle();

    if (myProfile?.platform_role === 'viewer') {
      toast.error('İzleyici hesabıyla işlem yapamazsınız, yalnızca görüntüleme yetkiniz var.');
      return null;
    }

    if (!hasApprovedProfile(myProfile)) {
      setVerificationModalOpen(true);
      return null;
    }

    return user;
  }

  const form = useForm<MeetupFormValues>({
    resolver: zodResolver(meetupSchema),
    defaultValues: {
      title: '',
      description: '',
      city: '',
      date: '',
      location: '',
    },
  });

  async function loadData() {
    setLoading(true);
    
    // Profiles
    let query = supabase.from('profiles').select('*');
    if (cityFilter && cityFilter !== 'All') {
      query = query.eq('city', cityFilter);
    }
    const { data: pData } = await query;
    if (pData) {
      let filteredData = pData;
      if (majorFilter) {
        filteredData = filteredData.filter((p: any) => 
          p.major?.toLowerCase().includes(majorFilter.toLowerCase())
        );
      }
      if (uniFilter) {
        filteredData = filteredData.filter((p: any) => 
          p.university?.toLowerCase().includes(uniFilter.toLowerCase())
        );
      }
      setProfiles(filteredData);
    }

    // Meetups
    const { data: mData, error: mError } = await supabase.from('meetups').select('*').order('date', { ascending: true });
    if (mError) console.error("Meetups fetch error:", mError);
    if (mData) {
      const creatorIds = Array.from(new Set(mData.map(m => m.creator_id).filter(Boolean)));
      const { data: profilesData } =
        creatorIds.length > 0
          ? await supabase
              .from('profiles')
              .select('id, name, avatar_url, avatar, platform_role, is_verified')
              .in('id', creatorIds)
          : { data: [] as any[] };
      
      const profileMap = new Map();
      if (profilesData) {
        profilesData.forEach(p => profileMap.set(p.id, p));
      }

      const meetupsWithCreators = mData.map(m => ({
        ...m,
        creator: profileMap.get(m.creator_id) || { name: 'Bilinmiyor' }
      }));
      setMeetups(meetupsWithCreators);
    }

    // RSVPs
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: rsvpData } = await supabase.from('meetup_attendees').select('meetup_id').eq('user_id', user.id);
      if (rsvpData) {
        setMyRsvps(rsvpData.map(r => r.meetup_id));
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, [cityFilter, majorFilter, uniFilter, supabase]);

  async function onSubmitMeetup(data: MeetupFormValues) {
    if (isSubmittingMeetup) return;
    setIsSubmittingMeetup(true);

    try {
      const user = await verifyProfileForMeetupCreation();
      if (!user) {
        setOpenMeetupModal(false);
        return;
      }

      const { data: newMeetup, error } = await supabase.from('meetups').insert({
        title: data.title,
        description: data.description,
        city: data.city,
        date: new Date(data.date).toISOString(),
        location: data.location,
        creator_id: user.id
      }).select().single();

      if (error || !newMeetup) {
        toast.error('Buluşma oluşturulamadı: ' + (error?.message || 'Bilinmeyen hata'));
      } else {
        // Kurucuyu da RSVP'ye ekle
        await supabase.from('meetup_attendees').insert({
          meetup_id: newMeetup.id,
          user_id: user.id
        });
        toast.success('Buluşma başarıyla oluşturuldu!');
        setOpenMeetupModal(false);
        form.reset();
        loadData();
      }
    } catch (err: any) {
      console.error('Buluşma oluşturma hatası:', err);
      toast.error('Bir hata oluştu: ' + (err?.message || 'Lütfen tekrar deneyin.'));
    } finally {
      setIsSubmittingMeetup(false);
    }
  }

  async function toggleRsvp(meetupId: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.info('Buluşmaya katılmak için giriş yapmalısınız.');
      router.push('/login');
      return;
    }

    const isAttending = myRsvps.includes(meetupId);
    if (isAttending) {
      const { error } = await supabase.from('meetup_attendees').delete().eq('meetup_id', meetupId).eq('user_id', user.id);
      if (!error) {
        setMyRsvps(prev => prev.filter(id => id !== meetupId));
        toast.info('Buluşmadan ayrıldınız.');
      }
    } else {
      const { error } = await supabase.from('meetup_attendees').insert({ meetup_id: meetupId, user_id: user.id });
      if (!error) {
        setMyRsvps(prev => [...prev, meetupId]);
        toast.success('Buluşmaya katıldınız!');
      }
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Keşfet & Ağ Oluştur</h1>
          <p className="text-muted-foreground mt-1">İlgi alanlarınıza uygun kişileri bulun veya şehrinizdeki buluşmalara katılın.</p>
        </div>
      </div>

      <Tabs defaultValue="profiles" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2 mb-8">
          <TabsTrigger value="profiles">Kişileri Keşfet</TabsTrigger>
          <TabsTrigger value="meetups">Buluşmalar (Meetups)</TabsTrigger>
        </TabsList>

        <TabsContent value="profiles">
          <div className="bg-card border rounded-lg p-4 mb-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input 
              placeholder="Üniversite ara..." 
              value={uniFilter}
              onChange={(e) => setUniFilter(e.target.value)}
            />
            <Input 
              placeholder="Bölüm ara..." 
              value={majorFilter}
              onChange={(e) => setMajorFilter(e.target.value)}
            />
            <Select onValueChange={(val) => setCityFilter(val || "")} value={cityFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Şehir Filtresi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">Tüm Şehirler</SelectItem>
                <SelectItem value="Ankara">Ankara</SelectItem>
                <SelectItem value="İstanbul">İstanbul</SelectItem>
                <SelectItem value="İzmir">İzmir</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <p>Yükleniyor...</p>
          ) : profiles.length === 0 ? (
            <p>Eşleşme bulunamadı.</p>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {profiles.map((profile) => {
                const isAnon = profile.is_anonymous === true || !profile.id;
                const displayName = isAnon ? 'Anonim' : profile.name || 'Unirny Üyesi';
                const avatarSrc = isAnon ? null : profile.avatar_url || profile.avatar || null;

                const cardBody = (
                  <>
                    <CardHeader className="flex flex-row items-center gap-4 pb-2">
                      {isAnon ? (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <UserRound className="h-7 w-7" aria-hidden="true" />
                        </div>
                      ) : (
                        <Avatar className="h-16 w-16 shrink-0 ring-1 ring-black/8 dark:ring-white/10 transition-transform group-hover:scale-105">
                          {avatarSrc && (
                            <AvatarImage src={avatarSrc} alt={displayName} className="object-cover" />
                          )}
                          <AvatarFallback className="bg-primary/12 text-lg font-bold text-primary">
                            {getInitials(profile.name, profile.email)}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div className="min-w-0">
                        <CardTitle
                          className={`flex items-center gap-1.5 text-xl ${
                            !isAnon ? 'group-hover:text-primary transition-colors' : ''
                          }`}
                        >
                          <span className="truncate">{displayName}</span>
                          <VerifiedBadge
                            isVerified={profile.is_verified}
                            platformRole={profile.platform_role}
                            isAnonymous={isAnon}
                            size="sm"
                          />
                        </CardTitle>
                        {!isAnon && profile.major && (
                          <CardDescription className="truncate">{profile.major}</CardDescription>
                        )}
                        {!isAnon && profile.university && (
                          <CardDescription className="text-xs truncate">{profile.university}</CardDescription>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 pt-4">
                      {!isAnon && (profile.city || profile.purpose) && (
                        <div className="flex flex-wrap items-center gap-2 mb-4">
                          {profile.city && <Badge variant="outline">{profile.city}</Badge>}
                          {profile.purpose && <Badge variant="secondary">{profile.purpose}</Badge>}
                        </div>
                      )}
                      {!isAnon && profile.interests && profile.interests.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-sm font-semibold">İlgi Alanları:</p>
                          <div className="flex flex-wrap gap-2">
                            {profile.interests.map((interest: string) => (
                              <Badge key={interest} variant="outline" className="bg-primary/5">
                                {interest}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </>
                );

                return (
                  <Card key={profile.id} className="flex flex-col rounded-2xl hover:shadow-md transition-shadow">
                    {isAnon ? (
                      <div className="flex flex-1 flex-col">{cardBody}</div>
                    ) : (
                      <Link
                        href={`/users/${profile.id}`}
                        className="group flex flex-1 flex-col rounded-t-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {cardBody}
                      </Link>
                    )}

                    {!isAnon && (
                      <CardFooter className="flex gap-2">
                        <Button
                          variant="outline"
                          render={<Link href={`/users/${profile.id}`} />}
                          className="flex-1"
                        >
                          Profili Gör
                        </Button>
                        <Button
                          className="flex-1"
                          variant="default"
                          onClick={() => {
                            setSelectedDmUser(profile);
                            setIsDmModalOpen(true);
                          }}
                        >
                          Mesaj Gönder
                        </Button>
                      </CardFooter>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="meetups">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Şehrinizdeki Buluşmalar</h2>
            <Button
              type="button"
              onClick={async () => {
                const user = await verifyProfileForMeetupCreation();
                if (user) {
                  setOpenMeetupModal(true);
                }
              }}
            >
              + Yeni Buluşma Organize Et
            </Button>
            <Dialog open={openMeetupModal} onOpenChange={(open) => { if (!isSubmittingMeetup) setOpenMeetupModal(open); }}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Yeni Buluşma</DialogTitle>
                  <DialogDescription>Birlikte çalışmak veya kahve içmek için bir etkinlik oluşturun.</DialogDescription>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmitMeetup)} className="space-y-4 py-4">
                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Başlık</FormLabel>
                          <FormControl><Input placeholder="Örn: Frontend Kahve Buluşması" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="city"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Şehir</FormLabel>
                            <FormControl><Input placeholder="İstanbul" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="date"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tarih & Saat</FormLabel>
                            <FormControl><Input type="datetime-local" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={form.control}
                      name="location"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mekan / Adres</FormLabel>
                          <FormControl><Input placeholder="Kadıköy Starbucks" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Açıklama</FormLabel>
                          <FormControl><Textarea placeholder="Detaylar..." {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end gap-2 pt-4">
                      <Button 
                        type="button" 
                        variant="outline" 
                        disabled={isSubmittingMeetup || form.formState.isSubmitting} 
                        onClick={() => setOpenMeetupModal(false)}
                      >
                        İptal
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={isSubmittingMeetup || form.formState.isSubmitting}
                      >
                        {(isSubmittingMeetup || form.formState.isSubmitting) && (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {(isSubmittingMeetup || form.formState.isSubmitting) ? 'Duyuruluyor...' : 'Buluşmayı Duyur'}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          {loading ? (
            <p>Yükleniyor...</p>
          ) : meetups.length === 0 ? (
            <p>Henüz planlanmış bir buluşma yok.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {meetups.map((meetup) => {
                const isAttending = myRsvps.includes(meetup.id);
                const isCreatorAnon = meetup.is_anonymous === true || !meetup.creator_id;
                const creatorName = isCreatorAnon ? 'Anonim' : meetup.creator?.name || 'Bilinmiyor';
                const creatorAvatar = isCreatorAnon
                  ? null
                  : meetup.creator?.avatar_url || meetup.creator?.avatar || null;

                return (
                  <Card key={meetup.id} className="rounded-2xl">
                    <CardHeader>
                      <div className="flex justify-between items-start mb-2">
                        <Badge variant="outline">{new Date(meetup.date).toLocaleString('tr-TR')}</Badge>
                        <Badge>{meetup.city}</Badge>
                      </div>
                      <CardTitle>{meetup.title}</CardTitle>
                      <CardDescription className="flex items-center gap-2 pt-1">
                        <span>Oluşturan:</span>
                        {isCreatorAnon ? (
                          <span className="font-medium text-foreground">Anonim</span>
                        ) : (
                          <Link
                            href={`/users/${meetup.creator_id}`}
                            className="group inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary transition-colors"
                          >
                            <Avatar className="h-5 w-5 ring-1 ring-black/8 dark:ring-white/10">
                              {creatorAvatar && (
                                <AvatarImage src={creatorAvatar} alt={creatorName} className="object-cover" />
                              )}
                              <AvatarFallback className="bg-primary/12 text-[10px] font-bold text-primary">
                                {getInitials(creatorName)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="group-hover:underline">{creatorName}</span>
                            <VerifiedBadge
                              isVerified={meetup.creator?.is_verified}
                              platformRole={meetup.creator?.platform_role}
                              isAnonymous={isCreatorAnon}
                              size="xs"
                            />
                          </Link>
                        )}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm mb-4">{meetup.description}</p>
                      <div className="text-sm font-medium">📍 {meetup.location}</div>
                    </CardContent>
                    <CardFooter>
                      <Button 
                        variant={isAttending ? "secondary" : "default"} 
                        className="w-full"
                        onClick={() => toggleRsvp(meetup.id)}
                      >
                        {isAttending ? "Katılıyorsun (İptal Et)" : "Katılacağım (RSVP)"}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {isDmModalOpen && (
        <DirectMessageModal
          isOpen={isDmModalOpen}
          onClose={() => {
            setIsDmModalOpen(false);
            setSelectedDmUser(null);
          }}
          targetUser={selectedDmUser}
        />
      )}

      <ProfileVerificationModal
        open={verificationModalOpen}
        onOpenChange={setVerificationModalOpen}
      />
    </div>
  );
}
