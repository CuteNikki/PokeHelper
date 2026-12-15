'use client';

import { cn } from 'cn';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const SWATCHES = [
  { name: 'Green', color: 0x57f287 },
  { name: 'Red', color: 0xed4245 },
  { name: 'Orange', color: 0xf0883e },
  { name: 'Yellow', color: 0xfee75c },
  { name: 'Blue', color: 0x3b4cca },
  { name: 'Light blue', color: 0x4fb3f6 },
  { name: 'Purple', color: 0x9b59b6 },
  { name: 'Pink', color: 0xeb6fbd },
];
const HEX_DIGITS = 6;
/** A color as Discord has it, as a hex code. */
export const toHex = (color: number) => `#${color.toString(16).padStart(HEX_DIGITS, '0')}`;
const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

interface ColorPickerProps {
  color: number | null;
  /** What a box without a color gets. */
  defaultColor: number;
  /** Shows only the color on narrow screens, where the name doesn't fit. */
  isCompact?: boolean;
  onChange: (color: number | null) => void;
}

/** The color of the bar at a box's side. */
export function ColorPicker({ color, defaultColor, isCompact = false, onChange }: ColorPickerProps) {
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
          <span className='size-4 rounded-full' style={{ backgroundColor: toHex(shown) }} />
          <span className={cn(isCompact && 'max-sm:sr-only')}>Color</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-56'>
        <div className='grid grid-cols-4 justify-items-center gap-2'>
          {SWATCHES.map((swatch) => (
            <button
              key={swatch.color}
              type='button'
              aria-label={swatch.name}
              aria-pressed={swatch.color === shown}
              className='size-8 rounded-full ring-offset-2 ring-offset-popover outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground'
              style={{ backgroundColor: toHex(swatch.color) }}
              onClick={() => pick(swatch.color)}
            />
          ))}
        </div>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={id}>Hex code</FieldLabel>
          <Input
            id={id}
            value={typed ?? toHex(shown)}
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
          Use the default
        </Button>
      </PopoverContent>
    </Popover>
  );
}
