'use client';

import { EyeOff, ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { MAX_LINK, MAX_PICTURE_DESCRIPTION, type Picture, sourceOf } from '@/lib/message';
import { type MessageData, PICTURE_SOURCES, pictureSource, pictureUrl } from '@/lib/placeholders';

/** The choice for a picture from a link, which isn't one of the placeholders. */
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
 * Which picture it is: the member's avatar, the server's icon or banner, or one from a link, with a small look at it. Under it what it
 * says to screen readers, and whether it's a spoiler.
 */
export function PictureField({ picture, data, label, onChange, children }: PictureFieldProps) {
  const t = useTranslations('editor.pictures');
  const id = useId();
  const source = sourceOf(picture);
  const chosen = pictureSource(source);
  const url = pictureUrl(source, data);
  const setSource = (next: string) => onChange({ ...picture, source: { url: next } });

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
        <Select value={chosen?.value ?? LINK} onValueChange={(value) => setSource(value === LINK ? '' : value)}>
          <SelectTrigger aria-label={label} className='w-40'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PICTURE_SOURCES.map((entry) => (
              <SelectItem key={entry.value} value={entry.value}>
                {t(entry.label)}
              </SelectItem>
            ))}
            <SelectItem value={LINK}>{t('link')}</SelectItem>
          </SelectContent>
        </Select>
        {!chosen && (
          <Input
            id={id}
            type='url'
            aria-label={t('linkLabel', { picture: label })}
            value={source}
            maxLength={MAX_LINK}
            placeholder='https://example.com/picture.png'
            className='min-w-0 flex-1 basis-48'
            onChange={(event) => setSource(event.target.value)}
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
