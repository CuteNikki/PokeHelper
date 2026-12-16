'use client';

import type { RoleMenuProblem, RoleMenusAnswer, RoleMenuSummary, ServerAnswer } from 'bot/api';
import { MousePointerClick, SmilePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveRoleMenus } from '@/app/dashboard/[serverId]/role-menus/actions';
import { PageHeader } from '@/components/page-header';
import { NewMenuDialog } from '@/components/role-menus/new-menu-dialog';
import { SaveBar } from '@/components/save-bar';
import { ItemList, ItemListSkeleton, ItemRow, type Tone } from '@/components/settings/item-list';
import { Section, Setting } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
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

/** Whether a menu works. One without roles isn't broken, only not done yet. */
function toneOf(state: RoleMenuProblem | 'on' | 'off'): Tone {
  if (state === 'on') return 'good';
  return state === 'off' || state === 'noRoles' ? 'idle' : 'bad';
}

function MenuRow({ server, menu, isFeatureOn }: { server: ServerAnswer; menu: RoleMenuSummary; isFeatureOn: boolean }) {
  const t = useTranslations('roleMenusPage.list');
  const channel = server.channels.find((entry) => entry.id === menu.channelId);
  const state = menu.problem ?? (isFeatureOn && menu.enabled ? 'on' : 'off');
  return (
    <ItemRow
      href={serverPath(server.id, `role-menus/${menu.id}`)}
      icon={menu.style === 'buttons' ? MousePointerClick : SmilePlus}
      iconLabel={t(menu.style)}
      name={menu.name}
      hint={t('place', { channel: channel?.name ?? t('deletedChannel'), roles: menu.roles })}
      state={{ tone: toneOf(state), label: t(`states.${state}`) }}
    />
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
          <ItemList count={menus.length} max={limits.menus} none={t('roleMenusPage.list.none')}>
            {menus.map((menu) => (
              <MenuRow key={menu.id} server={server} menu={menu} isFeatureOn={settings.enabled} />
            ))}
          </ItemList>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function RoleMenusSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.role-menus.title')} />
      <Layout
        toggle={<Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />}
        action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
        menus={<ItemListSkeleton />}
      />
    </div>
  );
}
