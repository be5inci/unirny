'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  EyeOff,
  FileText,
  ImagePlus,
  Loader2,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  DOCUMENT_INPUT_ACCEPT,
  IMAGE_INPUT_ACCEPT,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
  validateUploadMetadata,
} from '@/lib/upload-security';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface ReplyComposerSubmitPayload {
  content: string;
  isAnonymous: boolean;
  imageFile: File | null;
  attachmentFile: File | null;
}

interface ReplyComposerProps {
  idPrefix: string;
  placeholder: string;
  isLoggedIn: boolean;
  submitting: boolean;
  compact?: boolean;
  onCancel?: () => void;
  onSubmit: (payload: ReplyComposerSubmitPayload) => Promise<boolean>;
}

export function ReplyComposer({
  idPrefix,
  placeholder,
  isLoggedIn,
  submitting,
  compact = false,
  onCancel,
  onSubmit,
}: ReplyComposerProps) {
  const [content, setContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

    const check = validateUploadMetadata(file.name, file.type, file.size, 'image', MAX_IMAGE_BYTES);
    if (!check.ok) {
      toast.error(check.error || 'Lütfen geçerli bir JPEG, PNG veya WebP görseli seçin.');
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

    const check = validateUploadMetadata(
      file.name,
      file.type,
      file.size,
      'document',
      MAX_DOCUMENT_BYTES
    );
    if (!check.ok) {
      toast.error(check.error || 'Yalnızca PDF veya DOCX belgeleri yüklenebilir.');
      e.target.value = '';
      return;
    }

    setAttachmentFile(file);
  };

  const handleRemoveFile = () => {
    setAttachmentFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const hasContentOrAttachment =
    Boolean(content.trim()) || Boolean(imageFile) || Boolean(attachmentFile);

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSubmit({
      content,
      isAnonymous,
      imageFile,
      attachmentFile,
    });
    if (ok) {
      setContent('');
      setIsAnonymous(false);
      handleRemoveImage();
      handleRemoveFile();
    }
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className={`space-y-3 rounded-2xl border border-black/5 dark:border-white/10 ${
        compact ? 'mt-3 bg-muted/35 p-3.5' : 'bg-muted/25 p-4'
      }`}
    >
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={
          imageFile || attachmentFile
            ? 'İsteğe bağlı açıklama ekleyebilirsin...'
            : placeholder
        }
        rows={compact ? 2 : 3}
        disabled={submitting}
        className="rounded-xl bg-background text-base sm:text-sm"
      />

      {/* Seçilen Görsel ve Dosya Önizlemeleri */}
      {(imagePreviewUrl || attachmentFile) && (
        <div className="flex flex-wrap items-start gap-2.5">
          {imagePreviewUrl && (
            <div className="relative overflow-hidden rounded-xl border border-black/8 dark:border-white/10 bg-background">
              <img
                src={imagePreviewUrl}
                alt="Seçilen görsel önizlemesi"
                className="h-24 w-28 object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveImage}
                disabled={submitting}
                aria-label="Görseli kaldır"
                className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white transition-transform hover:bg-destructive active:scale-90"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {attachmentFile && (
            <div className="flex max-w-full items-center gap-2 rounded-xl border border-black/8 dark:border-white/10 bg-background px-3 py-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0 max-w-[180px] sm:max-w-[240px]">
                <p className="truncate text-xs font-medium text-foreground">
                  {attachmentFile.name}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {formatFileSize(attachmentFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRemoveFile}
                disabled={submitting}
                aria-label="Dosyayı kaldır"
                className="ml-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Gizli Dosya Seçiciler */}
      <input
        ref={imageInputRef}
        type="file"
        accept={IMAGE_INPUT_ACCEPT}
        onChange={handleImageChange}
        className="hidden"
        disabled={submitting}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept={DOCUMENT_INPUT_ACCEPT}
        onChange={handleFileChange}
        className="hidden"
        disabled={submitting}
      />

      {/* Alt Kontrol Çubuğu: Medya/Dosya Butonları + Anonim Switch + Gönder */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => imageInputRef.current?.click()}
            disabled={submitting}
            className="gap-1.5"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Görsel</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={submitting}
            className="gap-1.5"
          >
            <Paperclip className="h-3.5 w-3.5" />
            <span>Dosya</span>
          </Button>

          <div className="flex items-center gap-2 pl-1">
            <Switch
              id={`${idPrefix}-anonymous-switch`}
              checked={isAnonymous}
              onCheckedChange={setIsAnonymous}
              disabled={submitting}
              aria-label="Anonim olarak yanıtla"
            />
            <label
              htmlFor={`${idPrefix}-anonymous-switch`}
              className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm"
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>Anonim</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onCancel}
              disabled={submitting}
            >
              İptal
            </Button>
          )}
          <Button
            type="submit"
            size={compact ? 'sm' : 'default'}
            disabled={submitting || (isLoggedIn && !hasContentOrAttachment)}
            className={compact ? 'gap-1.5' : 'min-h-11 sm:min-h-10 gap-2'}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Gönderiliyor...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Yanıtla</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
