'use client';

import { cn } from 'cn';
import { Check, ImageIcon, Trash2 } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { MAX_LINK, type Picture, sourceOf } from '@/lib/message';
import { type MessageData, PICTURE_SOURCES, pictureSource, pictureUrl } from '@/lib/placeholders';

interface PictureButtonProps {
  picture: Picture;
  data: MessageData;
  onChange: (picture: Picture) => void;
  onRemove: () => void;
  className?: string;
}

/** A picture in the message. Clicking it asks which picture it should be. */
export function PictureButton({ picture, data, onChange, onRemove, className }: PictureButtonProps) {
  const linkId = useId();
  const source = sourceOf(picture);
  const url = pictureUrl(source, data);
  const chosen = pictureSource(source);
  const setSource = (url: string) => onChange({ ...picture, source: { url } });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type='button'
          aria-label={`Picture: ${chosen?.label ?? 'a link'}, change it`}
          className={cn('overflow-hidden rounded-lg outline-none hover:brightness-90 focus-visible:ring-2 focus-visible:ring-ring', className)}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- Any link someone gives, which Next can't resize
            <img src={url} alt='' referrerPolicy='no-referrer' className='size-full object-cover' />
          ) : (
            <span className='grid size-full min-h-20 place-content-center justify-items-center gap-1 rounded-lg border border-dashed border-discord-muted p-2 text-center text-xs text-discord-muted'>
              <ImageIcon className='size-5' />
              {chosen ? `${chosen.label}: none` : 'Click to pick a picture'}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className='w-64'>
        <div className='grid gap-1'>
          {PICTURE_SOURCES.map((entry) => {
            const preview = pictureUrl(entry.value, data);
            return (
              <Button key={entry.value} variant='ghost' className='justify-start px-2' aria-pressed={entry === chosen} onClick={() => setSource(entry.value)}>
                <span className='size-5 overflow-hidden rounded-sm bg-muted'>
                  {/* eslint-disable-next-line @next/next/no-img-element -- As above */}
                  {preview && <img src={preview} alt='' referrerPolicy='no-referrer' className='size-full object-cover' />}
                </span>
                {entry.label}
                <Check className={cn('ml-auto', entry !== chosen && 'invisible')} />
              </Button>
            );
          })}
        </div>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={linkId}>Or a link</FieldLabel>
          <Input
            id={linkId}
            type='url'
            value={chosen ? '' : source}
            maxLength={MAX_LINK}
            placeholder='https://example.com/picture.png'
            onChange={(event) => setSource(event.target.value)}
          />
        </Field>
        <Button variant='destructive' onClick={onRemove}>
          <Trash2 />
          Remove picture
        </Button>
      </PopoverContent>
    </Popover>
  );
}
