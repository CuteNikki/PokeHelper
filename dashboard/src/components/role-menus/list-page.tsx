'use client';

import type { RoleMenusAnswer, RoleMenuSummary, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { ChevronRight, MousePointerClick, SmilePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveRoleMenus } from '@/app/dashboard/[serverId]/role-menus/actions';
import { PageHeader } from '@/components/page-header';
import { NewMenuDialog } from '@/components/role-menus/new-menu-dialog';
import { SaveBar } from '@/components/save-bar';
import { Section, Setting } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useLeaving } from '@/components/unsaved-provider';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';

interface LayoutProps {
  id?: string;
  toggle: React.ReactNode;
  action: React.ReactNode;
  menus: React.ReactNode;
}

function Layout({ id, toggle, action, menus }: LayoutProps) {
  const t = useTranslations('roleMenusPage');
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('sections.general')}>
        <Setting id={id} label={t('list.enabled.label')} hint={t('list.enabled.hint')}>
          {toggle}
        </Setting>
      </Section>
      <Section title={t('sections.menus')} hint={t('list.hint')} action={action}>
        {menus}
      </Section>
    </div>
  );
}

const LIST = 'grid grid-cols-1 divide-y overflow-hidden rounded-xl border';
const ROW = 'flex items-center gap-3 p-3';
const TEXT = 'flex min-w-0 flex-1 gap-x-3 gap-y-1 max-sm:flex-col sm:items-center';

/** Whether a menu works, as a dot and in words. */
function State({ menu, isOn }: { menu: RoleMenuSummary; isOn: boolean }) {
  const t = useTranslations('roleMenusPage.list.states');
  const state = menu.problem ?? (isOn ? 'on' : 'off');
  // One without roles isn't broken, only not done yet
  const color = state === 'on' ? 'bg-discord-green' : state === 'off' || state === 'noRoles' ? 'bg-muted-foreground/40' : 'bg-destructive';
  return (
    <span className='flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground'>
      <span className={cn('size-2 rounded-full', color)} />
      {t(state)}
    </span>
  );
}

function MenuRow({ server, menu, isFeatureOn }: { server: ServerAnswer; menu: RoleMenuSummary; isFeatureOn: boolean }) {
  const t = useTranslations('roleMenusPage.list');
  const { leaveLink } = useLeaving();
  const Icon = menu.style === 'buttons' ? MousePointerClick : SmilePlus;
  const channel = server.channels.find((entry) => entry.id === menu.channelId);
  return (
    <li>
      <a
        href={serverPath(server.id, `role-menus/${menu.id}`)}
        onClick={leaveLink}
        className={cn(ROW, 'transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60')}
      >
        <Icon role='img' aria-label={t(menu.style)} className='size-5 shrink-0 text-muted-foreground' />
        {/* On phones the state has a line of its own, as a long one would leave no room for the name */}
        <span className={TEXT}>
          <span className='grid min-w-0 flex-1'>
            <span className='truncate text-sm font-medium'>{menu.name}</span>
            <span className='truncate text-xs text-muted-foreground'>{t('place', { channel: channel?.name ?? t('deletedChannel'), roles: menu.roles })}</span>
          </span>
          <State menu={menu} isOn={isFeatureOn && menu.enabled} />
        </span>
        <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
      </a>
    </li>
  );
}

export function RoleMenusPage({ server, roleMenus }: { server: ServerAnswer; roleMenus: RoleMenusAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: roleMenus,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft) => saveRoleMenus(server.id, draft),
  });
  const { menus, limits } = answer;

  return (
    <>
      <PageHeader title={t('guides.role-menus.title')} />
      <Layout
        id={id}
        toggle={<Switch id={id} checked={settings.enabled} onCheckedChange={(enabled) => change(() => ({ enabled }))} />}
        action={<NewMenuDialog server={server} maxName={limits.name} isFull={menus.length >= limits.menus} />}
        menus={
          <div className='grid grid-cols-1 gap-2'>
            {menus.length > 0 ? (
              <ul className={LIST}>
                {menus.map((menu) => (
                  <MenuRow key={menu.id} server={server} menu={menu} isFeatureOn={settings.enabled} />
                ))}
              </ul>
            ) : (
              <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>{t('roleMenusPage.list.none')}</p>
            )}
            <p className='text-right text-xs text-muted-foreground tabular-nums'>{t('pickers.count', { count: menus.length, max: limits.menus })}</p>
          </div>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** How many menus the list shows while it loads. */
const LOADING_MENUS = 2;

export function RoleMenusSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.role-menus.title')} />
      <Layout
        toggle={<Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />}
        action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
        menus={
          <div className='grid grid-cols-1 gap-2'>
            <ul className={LIST}>
              {Array.from({ length: LOADING_MENUS }, (_, index) => (
                <li key={index} className={ROW}>
                  <Skeleton className='size-5 shrink-0' />
                  <span className={TEXT}>
                    <span className='grid flex-1'>
                      <span className='flex h-5 items-center'>
                        <Skeleton className='h-4 w-28' />
                      </span>
                      <span className='flex h-4 items-center'>
                        <Skeleton className='h-3 w-36' />
                      </span>
                    </span>
                    <span className='flex h-4 items-center'>
                      <Skeleton className='h-3 w-10' />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <Skeleton className='ml-auto h-4 w-12' />
          </div>
        }
      />
    </div>
  );
}
