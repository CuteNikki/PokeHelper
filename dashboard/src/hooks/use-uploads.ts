'use client';

import type { ApiErrorAnswer, UploadedPicture } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import type { Uploads } from '@/lib/placeholders';

interface UploadsOptions {
  serverId: string;
  /** How big one can be, in bytes. */
  maxSize: number;
  /** Puts an upload in a picture, by the picture's ID. */
  onUploaded: (pictureId: string, uploadId: string) => void;
}

async function send(serverId: string, file: File): Promise<UploadedPicture | ApiErrorAnswer> {
  const response = await fetch(`/api/pictures/${serverId}?${new URLSearchParams({ name: file.name })}`, { method: 'POST', body: file });
  return response.json();
}

/** Uploading pictures for a message. */
export function useUploads({ serverId, maxSize, onUploaded }: UploadsOptions) {
  const t = useTranslations('errors');
  const [added, setAdded] = useState<UploadedPicture[]>([]);
  const [uploading, setUploading] = useState<ReadonlySet<string>>(new Set());

  async function upload(pictureId: string, file: File) {
    if (file.size > maxSize) {
      toast.error(t('uploads'));
      return;
    }
    setUploading((current) => new Set(current).add(pictureId));
    const result = await send(serverId, file).catch(() => ({ error: 'unavailable' }) as const);
    setUploading((current) => new Set([...current].filter((id) => id !== pictureId)));
    if ('error' in result) {
      toast.error(t(result.error));
      return;
    }
    setAdded((current) => [...current, result]);
    onUploaded(pictureId, result.id);
  }

  /** The ones a message can have, which are new or were saved with it. */
  return (saved: UploadedPicture[]): Uploads => ({
    files: new Map([...saved, ...added].map((picture) => [picture.id, picture])),
    uploading,
    urlOf: (id) => `/api/pictures/${serverId}/${id}`,
    upload: (pictureId, file) => void upload(pictureId, file),
  });
}
