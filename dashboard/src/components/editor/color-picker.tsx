'use client';

import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const SWATCHES = [
  { name: 'Green', color: '#57f287' },
  { name: 'Red', color: '#ed4245' },
  { name: 'Orange', color: '#f0883e' },
  { name: 'Yellow', color: '#fee75c' },
  { name: 'Blue', color: '#3b4cca' },
  { name: 'Light blue', color: '#4fb3f6' },
  { name: 'Purple', color: '#9b59b6' },
  { name: 'Pink', color: '#eb6fbd' },
];
const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** The color of the bar at the message's side. */
export function ColorPicker({ color, defaultColor, onChange }: { color: string | null; defaultColor: string; onChange: (color: string | null) => void }) {
  const id = useId();
  const shown = color ?? defaultColor;
  // What's typed, which is only a color once it's complete
  const [typed, setTyped] = useState<string | null>(null);

  function pick(next: string | null) {
    setTyped(null);
    onChange(next);
  }

  return (
    <Popover onOpenChange={() => setTyped(null)}>
      <PopoverTrigger asChild>
        <Button variant='outline'>
          <span className='size-4 rounded-full' style={{ backgroundColor: shown }} />
          Color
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
              style={{ backgroundColor: swatch.color }}
              onClick={() => pick(swatch.color)}
            />
          ))}
        </div>
        <Field className='gap-1.5'>
          <FieldLabel htmlFor={id}>Hex code</FieldLabel>
          <Input
            id={id}
            value={typed ?? shown}
            maxLength={7}
            spellCheck={false}
            className='font-mono'
            onChange={(event) => {
              setTyped(event.target.value);
              const hex = HEX_COLOR.exec(event.target.value.trim())?.[1];
              if (hex) onChange(`#${hex.toLowerCase()}`);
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
