'use client';

import type { MeAnswer, MyReminder, MyReminderInput } from 'bot/api';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { useId } from 'react';

import { deleteReminder, saveReminder } from '@/app/dashboard/me/actions';
import { DATE_WIDTH, DateField, RepeatSelect, TIME_WIDTH, TimeField } from '@/components/me/reminder-fields';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton } from '@/components/settings/skeletons';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';
import { clockAt, isClock } from '@/lib/me-format';
import { mePath } from '@/lib/pages';

type Control = 'text' | 'date' | 'time' | 'repeat' | 'delivery' | 'delete';

interface LayoutProps {
  idOf: (key: Control) => string;
  controls: Partial<Record<Control, React.ReactNode>>;
}

function Layout({ idOf, controls }: LayoutProps) {
  const t = useTranslations('me.reminder');
  const setting = (key: Exclude<Control, 'delete'>, wide = false) =>
    controls[key] !== undefined && (
      <Setting id={idOf(key)} label={t(`${key}.label`)} hint={t(`${key}.hint`)} wide={wide}>
        {controls[key]}
      </Setting>
    );
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.reminder')}>
        {setting('text', true)}
        {setting('date', true)}
        {setting('time', true)}
        {setting('repeat', true)}
        {setting('delivery', true)}
      </Section>
      <Section title={t('sections.delete')}>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')}>
          {controls.delete}
        </Setting>
      </Section>
    </div>
  );
}

const inputOf = (reminder: MyReminder): MyReminderInput => ({
  text: reminder.text,
  ...clockAt(reminder.dueAt, reminder.timezone),
  repeat: reminder.repeat,
  delivery: reminder.delivery,
});

export function ReminderPage({ me, reminderId }: { me: MeAnswer; reminderId: string }) {
  const t = useTranslations('me');
  const id = useId();
  const idOf = (key: Control) => `${id}-${key}`;
  const loaded = me.reminders.find((reminder) => reminder.id === reminderId)!;
  const { answer, settings, change, bar } = useDraft({
    loaded: me,
    // Once it went off and is gone, what's on the page stays, and saving says it's gone
    settingsOf: (current) => inputOf(current.reminders.find((reminder) => reminder.id === reminderId) ?? loaded),
    problemOf: (draft) => {
      if (!draft.text.trim()) return t('reminder.problems.text');
      return isClock(draft.date, draft.time) ? null : t('reminder.problems.when');
    },
    save: (draft) => saveReminder(reminderId, { ...draft, text: draft.text.trim() }),
  });
  const reminder = answer.reminders.find((entry) => entry.id === reminderId) ?? loaded;
  const set = (changes: Partial<MyReminderInput>) => change((before) => ({ ...before, ...changes }));

  return (
    <>
      <PageHeader title={reminder.text} back={{ href: mePath('reminders'), label: t('reminder.back') }} />
      <Layout
        idOf={idOf}
        controls={{
          text: (
            <Textarea
              id={idOf('text')}
              value={settings.text}
              maxLength={answer.limits.reminderText}
              placeholder={t('reminder.text.placeholder')}
              onChange={(event) => set({ text: event.target.value })}
            />
          ),
          date: <DateField id={idOf('date')} value={settings.date} onChange={(date) => set({ date })} />,
          time: <TimeField id={idOf('time')} value={settings.time} onChange={(time) => set({ time })} />,
          repeat: <RepeatSelect id={idOf('repeat')} value={settings.repeat} className={SELECT_WIDTH} onChange={(repeat) => set({ repeat })} />,
          // Only one set in a channel can go there, as the website has no channel to pick. Once it's by DM, it stays so
          ...(loaded.delivery === 'channel' && {
            delivery: (
              <Select value={settings.delivery} onValueChange={(delivery) => set({ delivery: delivery as MyReminderInput['delivery'] })}>
                <SelectTrigger id={idOf('delivery')} className={SELECT_WIDTH}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='channel'>
                    <span className='truncate'>
                      {reminder.place ? t('reminders.delivery.channel', { channel: reminder.place.channel }) : t('reminder.delivery.gone')}
                    </span>
                  </SelectItem>
                  <SelectItem value='dm'>{t('reminders.delivery.dm')}</SelectItem>
                </SelectContent>
              </Select>
            ),
          }),
          delete: (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: t('reminder.delete.button'),
                title: t('reminder.delete.title'),
                hint: t('reminder.delete.confirmHint'),
                confirm: t('reminder.delete.confirm'),
                cancel: t('reminder.delete.cancel'),
                done: t('reminder.delete.done'),
              }}
              listPath={mePath('reminders')}
              onDelete={async () => {
                const result = await deleteReminder(reminderId);
                return 'error' in result ? result : { answer: null };
              }}
            />
          ),
        }}
      />
      <SaveBar {...bar} />
    </>
  );
}

export function ReminderSkeleton() {
  const t = useTranslations('me.reminder');
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <Layout
        idOf={(key) => key}
        controls={{
          text: <Skeleton className='h-16 rounded-lg' />,
          date: <Skeleton className={cn('h-8 rounded-lg', DATE_WIDTH)} />,
          time: <Skeleton className={cn('h-8 rounded-lg', TIME_WIDTH)} />,
          repeat: <SelectSkeleton />,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
      />
    </div>
  );
}
