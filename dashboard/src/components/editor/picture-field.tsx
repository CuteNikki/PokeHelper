'use client';

import { ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MAX_LINK, type Picture, sourceOf } from '@/lib/message';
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

/** Which picture it is: the member's avatar, the server's icon or banner, or one from a link, with a small look at it. */
export function PictureField({ picture, data, label, onChange, children }: PictureFieldProps) {
  const t = useTranslations('editor.pictures');
  const id = useId();
  const source = sourceOf(picture);
  const chosen = pictureSource(source);
  const url = pictureUrl(source, data);
  const setSource = (next: string) => onChange({ ...picture, source: { url: next } });

  return (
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
  );
}
