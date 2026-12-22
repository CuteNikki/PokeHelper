'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const SWATCHES = [
  { name: 'green', color: 0x57f287 },
  { name: 'red', color: 0xed4245 },
  { name: 'orange', color: 0xf0883e },
  { name: 'yellow', color: 0xfee75c },
  { name: 'blue', color: 0x3b4cca },
  { name: 'lightBlue', color: 0x4fb3f6 },
  { name: 'purple', color: 0x9b59b6 },
  { name: 'pink', color: 0xeb6fbd },
] as const;
const HEX_DIGITS = 6;
/** A color as Discord has it, as a hex code. */
export const toHex = (color: number) => `#${color.toString(16).padStart(HEX_DIGITS, '0')}`;
const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** A small look at a color, or an empty one for none. */
export const ColorDot = ({ color, className }: { color: number | null; className?: string }) => (
  <span
    className={cn('size-4 rounded-full', color === null && 'border border-muted-foreground', className)}
    style={color === null ? undefined : { backgroundColor: toHex(color) }}
  />
);

interface ColorPickerProps {
  color: number | null;
  /** What a box without a color gets, or null if it just has none. */
  defaultColor: number | null;
  /** Shows only the color on narrow screens, where the name doesn't fit. */
  isCompact?: boolean;
  onChange: (color: number | null) => void;
}

/** The color of the bar at a box's side. */
export function ColorPicker({ color, defaultColor, isCompact = false, onChange }: ColorPickerProps) {
  const t = useTranslations('editor.color');
  const id = useId();
  const shown = color ?? defaultColor;
  // What's typed, which is only a color once it's complete
  const [typed, setTyped] = useState<string | null>(null);

  function pick(next: number | null) {
    setTyped(null);
    onChange(next);
  }

  return (
    <Popover onOpenChange={() => setTyped(null)}>
      <PopoverTrigger asChild>
        <Button variant='outline' size={isCompact ? 'sm' : 'default'}>
          <ColorDot color={shown} />
          <span className={cn(isCompact && 'max-sm:sr-only')}>{t('label')}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('label')} align='end' className='w-56'>
        <div className='grid grid-cols-4 justify-items-center gap-2'>
          {SWATCHES.map((swatch) => (
            <button
              key={swatch.color}
              type='button'
              aria-label={t(`swatches.${swatch.name}`)}
              aria-pressed={swatch.color === shown}
              className='size-8 rounded-full ring-offset-2 ring-offset-popover outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground'
              style={{ backgroundColor: toHex(swatch.color) }}
              onClick={() => pick(swatch.color)}
            />
          ))}
        </div>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={id}>{t('hex')}</FieldLabel>
          <Input
            id={id}
            value={typed ?? (shown === null ? '' : toHex(shown))}
            maxLength={7}
            spellCheck={false}
            className='font-mono'
            onChange={(event) => {
              setTyped(event.target.value);
              const hex = HEX_COLOR.exec(event.target.value.trim())?.[1];
              if (hex) onChange(parseInt(hex, 16));
            }}
          />
        </Field>
        <Button variant='ghost' disabled={color === null} onClick={() => pick(null)}>
          {t(defaultColor === null ? 'none' : 'default')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
