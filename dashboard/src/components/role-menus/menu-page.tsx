'use client';

import type { RoleMenuAnswer, RoleMenuSettings, RoleMenuStyle, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteRoleMenu, saveRoleMenu } from '@/app/dashboard/[serverId]/role-menus/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { PageHeader } from '@/components/page-header';
import { MenuButtons, MenuReactions, MenuRoles, OtherMessage } from '@/components/role-menus/menu-slots';
import { MenuStatus } from '@/components/role-menus/menu-status';
import { RoleList, RoleListSkeleton } from '@/components/role-menus/role-list';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { PREVIEW_PAGE, PreviewColumns } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { TargetList } from '@/components/settings/target-list';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { serverPath } from '@/lib/pages';
import { withShownEmojis } from '@/lib/locked-emojis';
import type { MessageData } from '@/lib/placeholders';
import { roleMenuExamples, roleMenuProblem, roleMenuTextLength } from '@/lib/role-menus';

type SettingKey = 'enabled' | 'name' | 'channelId' | 'singleChoice' | 'removeOnUnreact';
type Control = SettingKey | 'requiredRoleIds' | 'roles' | 'delete';

/** The sections around the message, which its editor puts in their places. */
type Sections = Pick<React.ComponentProps<typeof EditorLayout>, 'settings' | 'before' | 'more' | 'previewHint'>;

interface LayoutProps {
  style: RoleMenuStyle;
  /** Whether the bot posts the message, or reacts to one that's already there. */
  ownMessage: boolean;
  /** The controls, which are skeletons while the menu loads, so nothing moves when they come. */
  controls: Record<Control, React.ReactNode>;
  /** The message's editor, a skeleton of it, or only a preview for a message that isn't the bot's. */
  editor: (sections: Sections) => React.ReactNode;
  idOf: (control: Control) => string;
}

function Layout({ style, ownMessage, controls, editor, idOf }: LayoutProps) {
  const t = useTranslations('roleMenusPage');
  const setting = (key: SettingKey, wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {controls[key]}
    </Setting>
  );
  return (
    <div className={PREVIEW_PAGE}>
      {editor({
        previewHint: t(ownMessage ? 'preview.hint' : 'preview.hintReactions'),
        settings: (
          <Section title={t('sections.general')}>
            {setting('enabled')}
            {setting('name', true)}
            {ownMessage && setting('channelId', true)}
          </Section>
        ),
        before: (
          <Section title={t('sections.roles')} hint={t(`rolesHint.${style}`)}>
            {controls.roles}
          </Section>
        ),
        more: (
          <>
            <Section title={t('sections.rules')}>
              {setting('singleChoice', true)}
              {style === 'reactions' && setting('removeOnUnreact')}
              <div className='grid grid-cols-1 gap-2'>
                <div>
                  <h3 className='text-sm font-medium'>{t('settings.requiredRoleIds.label')}</h3>
                  <p className='text-sm text-muted-foreground'>{t('settings.requiredRoleIds.hint')}</p>
                </div>
                {controls.requiredRoleIds}
              </div>
            </Section>
            <Section title={t('sections.delete')}>
              <Setting id={idOf('delete')} label={t('delete.label')} hint={t(`delete.hint.${ownMessage ? 'own' : 'other'}`)}>
                {controls.delete}
              </Setting>
            </Section>
          </>
        ),
      })}
    </div>
  );
}

interface RoleMenuPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  menu: RoleMenuAnswer;
}

export function RoleMenuPage({ server, bot, menu }: RoleMenuPageProps) {
  const tPage = useTranslations('roleMenusPage');
  const tEditor = useTranslations('editor');
  const problemText = useProblemText();
  const id = useId();
  const { style, ownMessage, limits, defaults, words } = menu;
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: menu,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft) => {
      const problem = roleMenuProblem(draft, menu);
      return problem && problemText(problem.part, problem.maxText);
    },
    save: (draft, { version }) => saveRoleMenu(server.id, menu.id, { settings: draft, version }),
  });
  const set = (changes: Partial<RoleMenuSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (control: Control) => `${id}-${control}`;
  const name = settings.name ?? answer.shownName;
  // Nothing about a member is in a menu, so its texts take no placeholders
  const data: MessageData = {
    server,
    bot,
    placeholders: {},
    customMessages: answer.customMessages,
    now: answer.now,
    descriptions: { placeholders: {}, styles: {} },
  };
  // As the bot posts them, with a locked emoji as another one
  const roles = withShownEmojis(settings.roles, server);
  const isOn = settings.enabled && answer.isFeatureOn;
  const status = <MenuStatus server={server} botName={bot.name} menu={answer} isChanged={bar.isOpen} onAnswer={setAnswer} />;

  return (
    <>
      <PageHeader title={name} back={{ href: serverPath(server.id, 'role-menus'), label: tPage('back') }} />
      <Layout
        style={style}
        ownMessage={ownMessage}
        idOf={idOf}
        editor={(sections) =>
          !ownMessage ? (
            <PreviewColumns
              settings={sections.settings}
              hint={sections.previewHint}
              preview={
                <>
                  <OtherMessage data={data} roles={roles} />
                  {status}
                </>
              }
            >
              <div className='grid grid-cols-1 gap-6'>
                {sections.before}
                {sections.more}
              </div>
            </PreviewColumns>
          ) : (
            <MessageEditor
              {...sections}
              data={data}
              content={settings.message}
              defaultText={(textId) => defaults.texts[textId] ?? null}
              defaultColor={defaults.color}
              slots={{
                roleList: {
                  view: <MenuRoles data={data} roles={roles} note={style === 'reactions' ? { words, isOn } : undefined} />,
                  summary:
                    roles
                      .map(({ roleId }) => server.roles.find((role) => role.id === roleId)?.name ?? '')
                      .filter(Boolean)
                      .join(', ') || tPage('slots.count', { count: 0 }),
                },
                roleButtons: {
                  view: <MenuButtons data={data} roles={roles} words={words} isOn={isOn} />,
                  summary: tPage('slots.count', { count: roles.length }),
                },
              }}
              below={style === 'reactions' && <MenuReactions data={data} roles={roles} />}
              maxText={roleMenuTextLength(settings, limits)}
              examples={roleMenuExamples(defaults.content, style, tEditor)}
              onChange={(message) => set({ message })}
            >
              {status}
            </MessageEditor>
          )
        }
        controls={{
          enabled: <Switch id={idOf('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />,
          name: (
            <Input
              id={idOf('name')}
              value={settings.name ?? ''}
              maxLength={limits.name}
              placeholder={answer.shownName}
              autoComplete='off'
              className={SELECT_WIDTH}
              // Empty is none, like for the texts
              onChange={(event) => set({ name: event.target.value || null })}
            />
          ),
          channelId: (
            <ChannelSelect
              id={idOf('channelId')}
              server={server}
              value={settings.channelId}
              kinds={POST_CHANNELS}
              className={SELECT_WIDTH}
              onChange={(channelId) => channelId && set({ channelId })}
            />
          ),
          roles: <RoleList server={server} roles={settings.roles} max={limits.roles} onChange={(roles) => set({ roles })} />,
          singleChoice: (
            <Select value={settings.singleChoice ? 'one' : 'several'} onValueChange={(value) => set({ singleChoice: value === 'one' })}>
              <SelectTrigger id={idOf('singleChoice')} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='several'>{tPage('settings.singleChoice.several')}</SelectItem>
                <SelectItem value='one'>{tPage('settings.singleChoice.one')}</SelectItem>
              </SelectContent>
            </Select>
          ),
          removeOnUnreact: (
            <Switch id={idOf('removeOnUnreact')} checked={settings.removeOnUnreact} onCheckedChange={(removeOnUnreact) => set({ removeOnUnreact })} />
          ),
          requiredRoleIds: (
            <TargetList
              kind='role'
              server={server}
              max={limits.roles}
              ids={settings.requiredRoleIds}
              onChange={(requiredRoleIds) => set({ requiredRoleIds })}
            />
          ),
          delete: (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: tPage('delete.button'),
                title: tPage('delete.title', { name }),
                hint: tPage(`delete.hint.${ownMessage ? 'own' : 'other'}`),
                confirm: tPage('delete.confirm'),
                cancel: tPage('cancel'),
                done: tPage('delete.done'),
              }}
              listPath={serverPath(server.id, 'role-menus')}
              onDelete={() => deleteRoleMenu(server.id, menu.id)}
            />
          ),
        }}
      />
      <SaveBar {...bar} />
    </>
  );
}

/** A role menu while it loads, as one with buttons, which most are. */
export function RoleMenuSkeleton() {
  const t = useTranslations('roleMenusPage');
  const toggle = <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />;
  const select = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  const picker = <Skeleton className='h-7 w-28 rounded-lg' />;
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <Layout
        style='buttons'
        ownMessage
        idOf={(control) => control}
        editor={(sections) => (
          <EditorLayout
            {...sections}
            preview={
              <>
                <Skeleton className='h-90 rounded-xl sm:h-78' />
                <div className='flex flex-col gap-3'>
                  <div className='flex h-5 items-center'>
                    <Skeleton className='h-4 w-40' />
                  </div>
                  <div className='flex flex-wrap gap-2'>
                    <Skeleton className='h-8 w-36 rounded-lg' />
                    <Skeleton className='h-8 w-28 rounded-lg' />
                  </div>
                </div>
              </>
            }
            action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
            message={<Skeleton className='h-96.5 rounded-lg sm:h-81.5' />}
          />
        )}
        controls={{
          enabled: toggle,
          name: select,
          channelId: select,
          roles: <RoleListSkeleton />,
          singleChoice: select,
          removeOnUnreact: toggle,
          requiredRoleIds: picker,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
      />
    </div>
  );
}
