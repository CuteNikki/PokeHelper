'use client';

import { type Messages, useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useId, useState } from 'react';

import { useTimeZone } from '@/components/local-time';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFocusAfterPick } from '@/hooks/use-focus-after-pick';
import { formatTimestamp } from '@/lib/discord/markdown';

type Style = keyof Messages['editor']['time']['styles'];

/** Discord's timestamp styles, how far away first, then the time, the date, and both. */
const STYLES: Style[] = ['R', 't', 'T', 'd', 'D', 'f', 'F', 's', 'S'];

const pad = (number: number) => String(number).padStart(2, '0');
/** A time as the date and time fields take it, in the browser's own time zone, which they're typed in. */
const dateValue = (time: Date) => `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
const timeValue = (time: Date) => `${pad(time.getHours())}:${pad(time.getMinutes())}`;

/** A popup to put in a date and time, which Discord shows in each reader's own time zone and language. */
export function TimePicker({ children, onPick }: { children: ReactNode; onPick: (timestamp: string) => void }) {
  const t = useTranslations('editor.time');
  const tText = useTranslations('editor.text');
  const locale = useLocale();
  const timeZone = useTimeZone();
  const id = useId();
  const { onPicked, onCloseAutoFocus } = useFocusAfterPick();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const picked = new Date(`${date}T${time || '00:00'}`);
  const seconds = Number.isNaN(picked.getTime()) ? null : Math.floor(picked.getTime() / 1000);

  function onOpenChange(opened: boolean) {
    if (opened) {
      // The next full hour, which is a time people tend to mean
      // In the time zone shown, as hours there don't start at the same time as in UTC everywhere, like in India
      const next = new Date();
      if (next.getMinutes() || next.getSeconds() || next.getMilliseconds()) next.setHours(next.getHours() + 1, 0, 0, 0);
      setDate(dateValue(next));
      setTime(timeValue(next));
    }
    setOpen(opened);
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      {/* As wide as the date and time fit next to each other, or as the screen is */}
      <PopoverContent
        aria-label={tText('time')}
        align='start'
        className='@container w-80 max-w-(--radix-popover-content-available-width) gap-3'
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className='grid gap-2 @min-[18rem]:grid-cols-[5fr_4fr]'>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-date`}>{t('date')}</FieldLabel>
            <Input id={`${id}-date`} type='date' value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-time`}>{t('time')}</FieldLabel>
            <Input id={`${id}-time`} type='time' value={time} onChange={(event) => setTime(event.target.value)} />
          </Field>
        </div>
        <div role='group' aria-label={t('style')} className='-mx-1 flex flex-col'>
          {STYLES.map((style) => (
            <button
              key={style}
              type='button'
              disabled={seconds === null}
              className='rounded-md px-2 py-1.5 text-left hover:bg-muted disabled:pointer-events-none disabled:opacity-50'
              onClick={() => {
                onPicked();
                setOpen(false);
                onPick(`<t:${seconds}:${style}>`);
              }}
            >
              <span className='block'>{seconds === null ? '-' : formatTimestamp(seconds, style, { locale, timeZone })}</span>
              <span className='block text-xs text-muted-foreground'>{t(`styles.${style}`)}</span>
            </button>
          ))}
        </div>
        <p className='text-xs text-muted-foreground'>{t('hint')}</p>
      </PopoverContent>
    </Popover>
  );
}
