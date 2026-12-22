'use client';

import type { MeAnswer, MyBirthday } from 'bot/api';
import { useTranslations } from 'next-intl';
import { cn } from 'cn';
import { useId } from 'react';

import { deleteBirthday, saveBirthday } from '@/app/dashboard/me/actions';
import { useTimeZone } from '@/components/local-time';
import { DATE_WIDTH, DateField } from '@/components/me/reminder-fields';
import { DEFAULT_TIMEZONE, TimezoneSelect } from '@/components/me/timezone-select';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ServerIcon } from '@/components/server-icon';
import { DeleteItem } from '@/components/settings/delete-item';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { mePath } from '@/lib/pages';

/** How many servers are shown while it loads. */
const LOADING_SERVERS = 2;

interface LayoutProps {
  idOf: (key: string) => string;
  date: React.ReactNode;
  showAge: React.ReactNode;
  timezone: React.ReactNode;
  everywhere: React.ReactNode;
  servers: React.ReactNode;
  /** Only once there's a birthday to delete. */
  remove?: React.ReactNode;
}

function Layout({ idOf, date, showAge, timezone, everywhere, servers, remove }: LayoutProps) {
  const t = useTranslations('me.birthday');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.birthday')}>
        <Setting id={idOf('date')} label={t('date.label')} hint={t('date.hint')} wide>
          {date}
        </Setting>
        <Setting id={idOf('showAge')} label={t('showAge.label')} hint={t('showAge.hint')}>
          {showAge}
        </Setting>
        <Setting id={idOf('timezone')} label={t('timezone.label')} hint={t('timezone.hint')} wide>
          {timezone}
        </Setting>
      </Section>
      <Section title={t('sections.servers')} hint={t('serversHint')}>
        <Setting id={idOf('everywhere')} label={t('everywhere.label')} hint={t('everywhere.hint')}>
          {everywhere}
        </Setting>
        {servers}
      </Section>
      {remove && (
        <Section title={t('sections.delete')}>
          <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')}>
            {remove}
          </Setting>
        </Section>
      )}
    </div>
  );
}

export function BirthdayPage({ me }: { me: MeAnswer }) {
  const t = useTranslations('me');
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  // A new one starts in the browser's timezone, which is likelier theirs than UTC
  const browser = useTimeZone();
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: me,
    settingsOf: (loaded): MyBirthday => loaded.birthday ?? { date: '', timezone: browser, showAge: false, everywhere: true, serverIds: [] },
    problemOf: (draft) => (draft.date ? null : t('birthday.problem')),
    save: (draft) => saveBirthday(draft),
  });
  const set = (changes: Partial<MyBirthday>) => change((before) => ({ ...before, ...changes }));

  return (
    <>
      <PageHeader title={t('birthday.title')} />
      <Layout
        idOf={idOf}
        date={<DateField id={idOf('date')} value={settings.date} onChange={(date) => set({ date })} />}
        showAge={<Switch id={idOf('showAge')} checked={settings.showAge} onCheckedChange={(showAge) => set({ showAge })} />}
        timezone={
          <TimezoneSelect
            id={idOf('timezone')}
            value={settings.timezone ?? DEFAULT_TIMEZONE}
            className={SELECT_WIDTH}
            onChange={(timezone) => set({ timezone: timezone === DEFAULT_TIMEZONE ? null : timezone })}
          />
        }
        everywhere={<Switch id={idOf('everywhere')} checked={settings.everywhere} onCheckedChange={(everywhere) => set({ everywhere })} />}
        servers={
          answer.servers.length > 0 ? (
            // Always there, so turning every server on or off doesn't move anything. With every server, each one is on
            answer.servers.map((server) => (
              <Setting
                key={server.id}
                id={idOf(server.id)}
                label={
                  <span className='flex min-w-0 items-center gap-2'>
                    <ServerIcon name={server.name} icon={server.icon} className='size-5 rounded-md text-[0.5rem]' />
                    <span className='truncate'>{server.name}</span>
                  </span>
                }
              >
                <Switch
                  id={idOf(server.id)}
                  disabled={settings.everywhere}
                  checked={settings.everywhere || settings.serverIds.includes(server.id)}
                  onCheckedChange={(isOn) =>
                    set({ serverIds: isOn ? [...settings.serverIds, server.id] : settings.serverIds.filter((serverId) => serverId !== server.id) })
                  }
                />
              </Setting>
            ))
          ) : (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>{t('birthday.noServers')}</p>
          )
        }
        remove={
          answer.birthday && (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: t('birthday.delete.button'),
                title: t('birthday.delete.title'),
                hint: t('birthday.delete.confirmHint'),
                confirm: t('birthday.delete.confirm'),
                cancel: t('birthday.delete.cancel'),
                done: t('birthday.delete.done'),
              }}
              listPath={mePath('birthday')}
              onDelete={async () => {
                const result = await deleteBirthday();
                if ('error' in result) return result;
                setAnswer(result.answer);
                return { answer: null };
              }}
            />
          )
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function BirthdaySkeleton() {
  const t = useTranslations('me.birthday');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        date={<Skeleton className={cn('h-8 rounded-lg', DATE_WIDTH)} />}
        showAge={<SwitchSkeleton />}
        timezone={<SelectSkeleton />}
        everywhere={<SwitchSkeleton />}
        servers={Array.from({ length: LOADING_SERVERS }, (_, index) => (
          <div key={index} className='flex items-center justify-between gap-4'>
            <span className='flex h-5 items-center gap-2'>
              <Skeleton className='size-5 rounded-md' />
              <Skeleton className='h-4 w-32' />
            </span>
            <SwitchSkeleton />
          </div>
        ))}
      />
    </div>
  );
}
