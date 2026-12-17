'use client';

import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  EyeOff,
  FileText,
  ImagePlus,
  Loader2,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/utils/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { sanitizeStorageFileName, type Forum } from '@/lib/forum';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function NewThreadPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const preselectedForumId = searchParams.get('forum') || '';

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [forums, setForums] = useState<Forum[]>([]);

  const [forumId, setForumId] = useState(preselectedForumId);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    async function init() {
      const [{ data: sessionData }, { data: forumsData, error: forumsError }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.from('forums').select('*').order('created_at', { ascending: true }),
      ]);

      if (!active) return;

      const uid = sessionData.session?.user?.id ?? null;
      if (!uid) {
        toast.info('Yeni konu açmak için giriş yapmalısınız.');
        router.replace('/login');
        return;
      }

      setUserId(uid);

      if (forumsError) {
        console.error('Forums fetch error:', forumsError);
        toast.error('Forum listesi yüklenemedi.');
      }

      const list = (forumsData || []) as Forum[];
      setForums(list);

      if (preselectedForumId && list.some((f) => f.id === preselectedForumId)) {
        setForumId(preselectedForumId);
      } else if (list.length > 0) {
        setForumId((prev) => (prev && list.some((f) => f.id === prev) ? prev : list[0].id));
      }

      setCheckingAuth(false);
    }

    void init();

    return () => {
      active = false;
    };
  }, [supabase, router, preselectedForumId]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Lütfen geçerli bir görsel dosyası seçin.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      toast.error('Görsel boyutu en fazla 10 MB olabilir.');
      e.target.value = '';
      return;
    }

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(null);
    setImagePreviewUrl(null);
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      toast.error('Dosya boyutu en fazla 20 MB olabilir.');
      e.target.value = '';
      return;
    }

    setAttachmentFile(file);
  };

  const handleRemoveAttachment = () => {
    setAttachmentFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadToForumBucket = async (file: File, folder: 'images' | 'files') => {
    if (!userId) throw new Error('Oturum bulunamadı.');
    const safeName = sanitizeStorageFileName(file.name);
    const storagePath = `${userId}/${folder}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from('forum-uploads')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data: publicUrlData } = supabase.storage
      .from('forum-uploads')
      .getPublicUrl(storagePath);

    return publicUrlData.publicUrl;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!userId) {
      router.push('/login');
      return;
    }

    if (!forumId) {
      toast.error('Lütfen bir forum seçin.');
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (trimmedTitle.length < 3) {
      toast.error('Konu başlığı en az 3 karakter olmalıdır.');
      return;
    }

    if (trimmedContent.length < 5) {
      toast.error('Konu içeriği en az 5 karakter olmalıdır.');
      return;
    }

    setSubmitting(true);
    try {
      const [uploadedImageUrl, uploadedFileUrl] = await Promise.all([
        imageFile ? uploadToForumBucket(imageFile, 'images') : Promise.resolve(null),
        attachmentFile ? uploadToForumBucket(attachmentFile, 'files') : Promise.resolve(null),
      ]);

      const payload: Record<string, unknown> = {
        forum_id: forumId,
        author_id: userId,
        title: trimmedTitle,
        content: trimmedContent,
        image_url: uploadedImageUrl,
        file_url: uploadedFileUrl,
        file_name: attachmentFile ? attachmentFile.name : null,
        is_anonymous: isAnonymous,
      };

      let { data, error } = await supabase
        .from('forum_threads')
        .insert(payload)
        .select('id')
        .single();

      // Mevcut veritabanında file_name sütunu yoksa otomatik olarak onsuz tekrar dene
      if (error && error.code === '42703' && (error.message || '').toLowerCase().includes('file_name')) {
        delete payload.file_name;
        const retry = await supabase
          .from('forum_threads')
          .insert(payload)
          .select('id')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        toast.error(error?.message || 'Konu paylaşılırken bir hata oluştu.');
        return;
      }

      toast.success('Konunuz başarıyla paylaşıldı!');
      router.push(`/forum/${data.id}`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Dosya yüklenirken veya konu oluşturulurken hata oluştu.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedForumName = forums.find((f) => f.id === forumId)?.name;

  if (checkingAuth) {
    return (
      <div className="container mx-auto flex max-w-3xl flex-col items-center justify-center px-4 py-20 text-sm text-muted-foreground">
        <Loader2 className="mb-3 h-7 w-7 animate-spin text-primary" />
        <span>Hazırlanıyor...</span>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <div className="mb-4">
        <Link
          href="/forum"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Foruma Dön
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl sm:text-2xl">Yeni Konu Aç</CardTitle>
          <CardDescription>
            Bir soru sor, deneyim paylaş veya toplulukla tartışmak istediğin konuyu başlat.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {forums.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center">
              <p className="font-medium">Henüz açılmış bir forum bulunmuyor.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Konu paylaşabilmek için önce forum sayfasından yeni bir konuşma alanı oluşturun.
              </p>
              <Button className="mt-4" render={<Link href="/forum" />}>
                Foruma Git ve Alan Oluştur
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Forum Seçimi */}
              <div className="space-y-2">
                <Label htmlFor="forum-select">Forum</Label>
                <Select value={forumId} onValueChange={(v) => setForumId(v ?? '')}>
                  <SelectTrigger id="forum-select" className="w-full">
                    <SelectValue>{selectedForumName || 'Bir forum seçin...'}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {forums.map((forum) => (
                      <SelectItem key={forum.id} value={forum.id}>
                        {forum.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Konu Başlığı */}
              <div className="space-y-2">
                <Label htmlFor="thread-title">Başlık</Label>
                <Input
                  id="thread-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Konunuz için açıklayıcı ve net bir başlık yazın"
                  maxLength={160}
                  disabled={submitting}
                  className="text-base sm:text-sm"
                  required
                />
              </div>

              {/* İçerik */}
              <div className="space-y-2">
                <Label htmlFor="thread-content">İçerik</Label>
                <Textarea
                  id="thread-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Detayları, sorularınızı veya fikirlerinizi buraya yazın..."
                  rows={7}
                  disabled={submitting}
                  className="min-h-[160px] text-base sm:text-sm"
                  required
                />
              </div>

              {/* Görsel ve Dosya Yükleme */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Görsel Yükleme */}
                <div className="space-y-2 rounded-xl border bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-1.5 text-sm font-medium">
                      <ImagePlus className="h-4 w-4 text-primary" />
                      Görsel Ekle (İsteğe bağlı)
                    </Label>
                    <span className="text-[11px] text-muted-foreground">Maks. 10 MB</span>
                  </div>

                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                    disabled={submitting}
                  />

                  {imagePreviewUrl ? (
                    <div className="relative overflow-hidden rounded-lg border bg-background">
                      <img
                        src={imagePreviewUrl}
                        alt="Seçilen görsel önizlemesi"
                        className="max-h-44 w-full object-contain"
                      />
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="destructive"
                        onClick={handleRemoveImage}
                        disabled={submitting}
                        className="absolute top-2 right-2 bg-background/90 hover:bg-destructive hover:text-white"
                        aria-label="Görseli kaldır"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={submitting}
                      className="w-full min-h-11 gap-2 border-dashed"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Görsel Seç
                    </Button>
                  )}
                </div>

                {/* Dosya Yükleme */}
                <div className="space-y-2 rounded-xl border bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-1.5 text-sm font-medium">
                      <Paperclip className="h-4 w-4 text-primary" />
                      Dosya Ekle (İsteğe bağlı)
                    </Label>
                    <span className="text-[11px] text-muted-foreground">Maks. 20 MB</span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.rar"
                    onChange={handleFileChange}
                    className="hidden"
                    disabled={submitting}
                  />

                  {attachmentFile ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg border bg-background p-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-5 w-5 shrink-0 text-primary" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">{attachmentFile.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatFileSize(attachmentFile.size)}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={handleRemoveAttachment}
                        disabled={submitting}
                        aria-label="Dosyayı kaldır"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={submitting}
                      className="w-full min-h-11 gap-2 border-dashed"
                    >
                      <Paperclip className="h-4 w-4" />
                      PDF / DOCX / Dosya Seç
                    </Button>
                  )}
                </div>
              </div>

              {/* Anonim Paylaşım Seçeneği */}
              <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-3.5">
                <Checkbox
                  id="is-anonymous"
                  checked={isAnonymous}
                  onCheckedChange={(checked) => setIsAnonymous(checked === true)}
                  disabled={submitting}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <label
                    htmlFor="is-anonymous"
                    className="flex cursor-pointer items-center gap-1.5 text-sm font-medium leading-none"
                  >
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                    Anonim olarak paylaş
                  </label>
                  <p className="text-xs text-muted-foreground">
                    İşaretlediğinizde konu kartında adınız ve profil fotoğrafınız yerine &quot;Anonim&quot; görünür.
                  </p>
                </div>
              </div>

              {/* Gönderim Butonları */}
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push('/forum')}
                  disabled={submitting}
                  className="min-h-11 sm:min-h-10"
                >
                  İptal
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || !forumId || !title.trim() || !content.trim()}
                  className="min-h-11 sm:min-h-10 gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Paylaşılıyor...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Konuyu Paylaş
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function NewForumThreadPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-3xl px-4 py-16 text-center text-sm text-muted-foreground">
          Yükleniyor...
        </div>
      }
    >
      <NewThreadPageContent />
    </Suspense>
  );
}
