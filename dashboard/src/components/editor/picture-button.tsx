'use client';

import { cn } from 'cn';
import { Check, ImageIcon, Trash2 } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Picture } from '@/lib/message';
import { fillPlaceholders, PICTURE_SOURCES } from '@/lib/placeholders';
import type { Server } from '@/lib/sample';

interface PictureButtonProps {
  picture: Picture;
  server: Server;
  onChange: (picture: Picture) => void;
  onRemove: () => void;
  className?: string;
}

/** A picture's link, or null when it gives none, like the banner of a server without one. */
function pictureUrl(source: string, server: Server) {
  const url = fillPlaceholders(source, server).trim();
  return /^(https:|data:image\/)/.test(url) ? url : null;
}

/** A picture in the message. Clicking it asks which picture it should be. */
export function PictureButton({ picture, server, onChange, onRemove, className }: PictureButtonProps) {
  const linkId = useId();
  const url = pictureUrl(picture.source, server);
  const chosen = PICTURE_SOURCES.find((entry) => entry.value === picture.source);
  const setSource = (source: string) => onChange({ ...picture, source });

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
            <img src={url} alt='' className='size-full object-cover' />
          ) : (
            <span className='grid size-full min-h-20 place-content-center justify-items-center gap-1 rounded-lg border border-dashed border-discord-muted p-2 text-center text-xs text-discord-muted'>
              <ImageIcon className='size-5' />
              {chosen ? `${chosen.label}: this server has none, so it's left out` : 'Click to pick a picture'}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className='w-64'>
        <div className='grid gap-1'>
          {PICTURE_SOURCES.map((entry) => {
            const preview = pictureUrl(entry.value, server);
            return (
              <Button
                key={entry.value}
                variant='ghost'
                className='justify-start px-2'
                aria-pressed={entry.value === picture.source}
                onClick={() => setSource(entry.value)}
              >
                <span className='size-5 overflow-hidden rounded-sm bg-muted'>
                  {/* eslint-disable-next-line @next/next/no-img-element -- As above */}
                  {preview && <img src={preview} alt='' className='size-full object-cover' />}
                </span>
                {entry.label}
                <Check className={cn('ml-auto', entry.value !== picture.source && 'invisible')} />
              </Button>
            );
          })}
        </div>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={linkId}>Or a link</FieldLabel>
          <Input
            id={linkId}
            type='url'
            value={chosen ? '' : picture.source}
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
