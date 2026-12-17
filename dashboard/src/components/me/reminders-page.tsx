'use client';

import type { MeAnswer, MyReminder, ReminderRepeatName } from 'bot/api';
import { AlarmClock, Plus } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { createReminder, saveTimezone } from '@/app/dashboard/me/actions';
import { useTimeZone } from '@/components/local-time';
import { DateField, RepeatSelect, TimeField } from '@/components/me/reminder-fields';
import { TimezoneSelect } from '@/components/me/timezone-select';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton } from '@/components/settings/skeletons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';
import { clockAt, isClock } from '@/lib/me-format';
import { mePath } from '@/lib/pages';

/** When a new reminder is set for: tomorrow at nine, like the bot's dates without a time. */
const NEW_HOUR = '09:00';

interface LayoutProps {
  idOf: (key: string) => string;
  timezone: React.ReactNode;
  action: React.ReactNode;
  list: React.ReactNode;
}

function Layout({ idOf, timezone, action, list }: LayoutProps) {
  const t = useTranslations('me.reminders');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.time')}>
        <Setting id={idOf('timezone')} label={t('timezone.label')} hint={t('timezone.hint')} wide>
          {timezone}
        </Setting>
      </Section>
      <Section title={t('sections.reminders')} hint={t('hint')} action={action}>
        {list}
      </Section>
    </div>
  );
}

/** When it goes off next and how often, in the timezone it keeps. */
function useHint() {
  const t = useTranslations('me.reminders');
  const format = useFormatter();
  return (reminder: MyReminder) =>
    [format.dateTime(reminder.dueAt, { dateStyle: 'medium', timeStyle: 'short', timeZone: reminder.timezone }), t(`repeats.${reminder.repeat ?? 'once'}`)].join(
      ', ',
    );
}

function NewReminderDialog({ me, onCreated }: { me: MeAnswer; onCreated: (answer: MeAnswer) => void }) {
  const t = useTranslations();
  const tNew = useTranslations('me.reminders.new');
  const tReminder = useTranslations('me.reminder');
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, startCreating] = useTransition();
  // Until they pick one, the browser's, which their first reminder makes theirs
  const browser = useTimeZone();
  const timezone = me.timezone ?? browser;
  const tomorrow = () => clockAt(Date.now() + 24 * 60 * 60 * 1000, timezone).date;
  const [text, setText] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(NEW_HOUR);
  const [repeat, setRepeat] = useState<ReminderRepeatName | null>(null);
  const isReady = text.trim() !== '' && isClock(date, time);

  function open(next: boolean) {
    if (isCreating) return;
    // A new one starts fresh, on the day after the day it's opened
    if (next) {
      setText('');
      setDate(tomorrow());
      setTime(NEW_HOUR);
      setRepeat(null);
    }
    setIsOpen(next);
  }

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (!isReady) return;
    startCreating(async () => {
      const result = await createReminder({ text: text.trim(), date, time, repeat, delivery: 'dm', ...(!me.timezone && { timezone }) }).catch(
        () => ({ error: 'unavailable' }) as const,
      );
      if ('error' in result) {
        toast.error(t(result.error === 'outdated' ? 'me.reminder.past' : `errors.${result.error}`));
        return;
      }
      setIsOpen(false);
      onCreated(result.answer);
      toast.success(tNew('done'));
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={open}>
      <DialogTrigger asChild>
        <Button variant='outline' className='shrink-0' disabled={me.reminders.length >= me.limits.reminders}>
          <Plus />
          {tNew('button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form className='contents' onSubmit={create}>
          <DialogHeader>
            <DialogTitle>{tNew('title')}</DialogTitle>
            <DialogDescription>{tNew('text', { timezone: timezone.replaceAll('_', ' ') })}</DialogDescription>
          </DialogHeader>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-text`}>{tReminder('text.label')}</FieldLabel>
            <Textarea
              id={`${id}-text`}
              value={text}
              maxLength={me.limits.reminderText}
              placeholder={tReminder('text.placeholder')}
              onChange={(event) => setText(event.target.value)}
            />
          </Field>
          <div className='flex flex-wrap gap-4'>
            <Field className='w-auto gap-1.5'>
              <FieldLabel htmlFor={`${id}-date`}>{tReminder('date.label')}</FieldLabel>
              <DateField id={`${id}-date`} value={date} onChange={setDate} />
            </Field>
            <Field className='w-auto gap-1.5'>
              <FieldLabel htmlFor={`${id}-time`}>{tReminder('time.label')}</FieldLabel>
              <TimeField id={`${id}-time`} value={time} onChange={setTime} />
            </Field>
          </div>
          <Field className='gap-1.5'>
            <FieldLabel htmlFor={`${id}-repeat`}>{tReminder('repeat.label')}</FieldLabel>
            <RepeatSelect id={`${id}-repeat`} value={repeat} className={SELECT_WIDTH} onChange={setRepeat} />
          </Field>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant='outline' disabled={isCreating}>
                {tNew('cancel')}
              </Button>
            </DialogClose>
            <Button type='submit' disabled={isCreating || !isReady}>
              {tNew('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RemindersPage({ me }: { me: MeAnswer }) {
  const t = useTranslations('me');
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const hintOf = useHint();
  const browser = useTimeZone();
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: me,
    // Until they pick one, the browser's, which their first reminder takes
    settingsOf: (loaded) => ({ timezone: loaded.timezone ?? browser }),
    problemOf: () => null,
    save: ({ timezone }) => saveTimezone(timezone),
  });

  return (
    <>
      <PageHeader title={t('reminders.title')} />
      <Layout
        idOf={idOf}
        timezone={
          <TimezoneSelect id={idOf('timezone')} value={settings.timezone} className={SELECT_WIDTH} onChange={(timezone) => change(() => ({ timezone }))} />
        }
        action={<NewReminderDialog me={answer} onCreated={setAnswer} />}
        list={
          <ItemList count={answer.reminders.length} max={answer.limits.reminders} none={t('reminders.none')}>
            {answer.reminders.map((reminder) => (
              <ItemRow
                key={reminder.id}
                href={mePath(`reminders/${reminder.id}`)}
                icon={AlarmClock}
                name={reminder.text}
                hint={hintOf(reminder)}
                state={{
                  tone: 'good',
                  label: reminder.place ? t('reminders.delivery.channel', { channel: reminder.place.channel }) : t('reminders.delivery.dm'),
                }}
              />
            ))}
          </ItemList>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function RemindersSkeleton() {
  const t = useTranslations('me');
  return (
    <div aria-busy>
      <PageHeader title={t('reminders.title')} />
      <Layout
        idOf={(key) => key}
        timezone={<SelectSkeleton />}
        // As wide as the button in this language
        action={
          <Skeleton className='shrink-0 rounded-lg'>
            <Button variant='outline' tabIndex={-1} aria-hidden className='invisible'>
              <Plus />
              {t('reminders.new.button')}
            </Button>
          </Skeleton>
        }
        list={<ItemListSkeleton />}
      />
    </div>
  );
}
