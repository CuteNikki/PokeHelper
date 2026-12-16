'use client';

import { EyeOff, ImageIcon, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { MAX_LINK, MAX_PICTURE_DESCRIPTION, type Picture, urlOf } from '@/lib/message';
import { hasPlaceholders, type MessageData, PICTURE_SOURCES, pictureSource, type Uploads } from '@/lib/placeholders';

/** The choices for a picture from a file or a link, which aren't one of the placeholders. */
const UPLOAD = 'upload';
const LINK = 'link';

interface PictureFieldProps {
  picture: Picture;
  data: MessageData;
  /** What the picture is for, like "Picture 2", for screen readers. */
  label: string;
  onChange: (picture: Picture) => void;
  /** Shown after the fields, like a button to remove it. */
  children?: React.ReactNode;
}

/**
 * Which picture it is: the member's avatar, the server's icon or banner, one from a file or one from a link, as far as the message takes them,
 * with a small look at it. Under it what it says to screen readers, and whether it's a spoiler.
 */
export function PictureField({ picture, data, label, onChange, children }: PictureFieldProps) {
  const t = useTranslations('editor.pictures');
  const id = useId();
  const { source } = picture;
  const isUpload = 'upload' in source;
  const placeholders = hasPlaceholders(data) ? PICTURE_SOURCES : [];
  const chosen = isUpload || placeholders.length === 0 ? undefined : pictureSource(source.url);
  const url = urlOf(picture, data);

  function pick(value: string) {
    if (value === UPLOAD) onChange({ ...picture, source: { upload: '' } });
    else onChange({ ...picture, source: { url: value === LINK ? '' : value } });
  }

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex flex-wrap items-center gap-2'>
        <span className='grid size-8 shrink-0 place-content-center overflow-hidden rounded-md bg-muted text-muted-foreground'>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- Any link someone gives, which Next can't resize
            <img src={url} alt='' referrerPolicy='no-referrer' className='size-8 object-cover' />
          ) : (
            <ImageIcon className='size-4' />
          )}
        </span>
        <Select value={isUpload ? UPLOAD : (chosen?.value ?? LINK)} onValueChange={pick}>
          <SelectTrigger aria-label={label} className='w-40'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {placeholders.map((entry) => (
              <SelectItem key={entry.value} value={entry.value}>
                {t(entry.label)}
              </SelectItem>
            ))}
            {data.uploads && <SelectItem value={UPLOAD}>{t('upload')}</SelectItem>}
            <SelectItem value={LINK}>{t('link')}</SelectItem>
          </SelectContent>
        </Select>
        {isUpload && data.uploads && <FilePicker picture={picture} id={source.upload} uploads={data.uploads} label={label} />}
        {!isUpload && !chosen && (
          <Input
            id={id}
            type='url'
            aria-label={t('linkLabel', { picture: label })}
            value={source.url}
            maxLength={MAX_LINK}
            placeholder='https://example.com/picture.png'
            className='min-w-0 flex-1 basis-48'
            onChange={(event) => onChange({ ...picture, source: { url: event.target.value } })}
          />
        )}
        {children}
      </div>
      {/* Under the picture's choice, as if it was beside the small look at it */}
      <div className='flex items-center gap-2 pl-10'>
        <Input
          aria-label={t('description')}
          value={picture.description ?? ''}
          maxLength={MAX_PICTURE_DESCRIPTION}
          placeholder={`${t('description')}: ${t('descriptionHint')}`}
          className='min-w-0 flex-1'
          // Empty is none, which Discord gets as no description
          onChange={(event) => onChange({ ...picture, description: event.target.value || null })}
        />
        <Toggle variant='outline' pressed={picture.spoiler} aria-label={t('spoilerLabel')} onPressedChange={(spoiler) => onChange({ ...picture, spoiler })}>
          <EyeOff />
          <span className='max-sm:hidden'>{t('spoiler')}</span>
        </Toggle>
      </div>
    </div>
  );
}

/** The kinds of pictures Discord shows. */
const PICTURE_TYPES = 'image/png,image/jpeg,image/gif,image/webp';

/** Picks the file of a picture, with the name of the one it has. */
function FilePicker({ picture, id, uploads, label }: { picture: Picture; id: string; uploads: Uploads; label: string }) {
  const t = useTranslations('editor.pictures');
  const input = useRef<HTMLInputElement>(null);
  const isUploading = uploads.uploading.has(picture.id);
  const name = isUploading ? t('uploading') : (uploads.files.get(id)?.name ?? t('pickFile'));
  return (
    <>
      <Button
        variant='outline'
        aria-label={t('fileLabel', { picture: label, name })}
        className='min-w-0 flex-1 basis-48 justify-start font-normal'
        disabled={isUploading}
        onClick={() => input.current?.click()}
      >
        <Upload />
        <span className='truncate'>{name}</span>
      </Button>
      <input
        ref={input}
        type='file'
        accept={PICTURE_TYPES}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So the same file can be picked again
          event.target.value = '';
          if (file) uploads.upload(picture.id, file);
        }}
      />
    </>
  );
}
