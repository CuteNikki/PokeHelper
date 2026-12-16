'use client';

import type { RoleMenuAnswer, RoleMenuSettings, RoleMenuStyle, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteRoleMenu, saveRoleMenu } from '@/app/dashboard/[serverId]/role-menus/actions';
import { TextEditor } from '@/components/editor/text-editor';
import { PageHeader } from '@/components/page-header';
import { MenuPreview } from '@/components/role-menus/menu-preview';
import { MenuStatus } from '@/components/role-menus/menu-status';
import { RoleList } from '@/components/role-menus/role-list';
import { TitleField } from '@/components/role-menus/title-field';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { PREVIEW_PAGE, PreviewColumns } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { TargetList } from '@/components/settings/target-list';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';
import { roleMenuProblem, withoutCustomEmoji } from '@/lib/role-menus';

type Control = 'enabled' | 'name' | 'channelId' | 'singleChoice' | 'removeOnUnreact' | 'requiredRoleIds' | 'title' | 'description' | 'roles' | 'delete';

interface LayoutProps {
  style: RoleMenuStyle;
  /** The controls, which are skeletons while the menu loads, so nothing moves when they come. */
  controls: Record<Control, React.ReactNode>;
  preview: React.ReactNode;
  idOf: (control: Control) => string;
}

function Layout({ style, controls, preview, idOf }: LayoutProps) {
  const t = useTranslations('roleMenusPage');
  const setting = (key: 'enabled' | 'name' | 'channelId' | 'singleChoice' | 'removeOnUnreact', wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {controls[key]}
    </Setting>
  );
  const isPosted = style === 'buttons';
  return (
    <div className={PREVIEW_PAGE}>
      <PreviewColumns
        settings={
          <Section title={t('sections.general')}>
            {setting('enabled')}
            {setting('name', true)}
            {isPosted && setting('channelId', true)}
          </Section>
        }
        hint={t(isPosted ? 'preview.hint' : 'preview.hintReactions')}
        preview={preview}
      >
        <div className='grid grid-cols-1 gap-6'>
          <Section title={t('sections.roles')} hint={t(`rolesHint.${style}`)}>
            {controls.roles}
          </Section>
          {/* The message of a reaction menu isn't the bot's, so there's no text to change */}
          {isPosted && (
            <Section title={t('sections.text')} hint={t('textHint')}>
              <Field className='gap-1.5'>
                <FieldLabel htmlFor={idOf('title')}>{t('settings.title.label')}</FieldLabel>
                {controls.title}
              </Field>
              <div className='grid grid-cols-1 gap-1.5'>
                <h3 className='text-sm leading-snug font-medium'>{t('settings.description.label')}</h3>
                {controls.description}
              </div>
            </Section>
          )}
          <Section title={t('sections.rules')}>
            {setting('singleChoice', true)}
            {!isPosted && setting('removeOnUnreact')}
            <div className='grid grid-cols-1 gap-2'>
              <div>
                <h3 className='text-sm font-medium'>{t('settings.requiredRoleIds.label')}</h3>
                <p className='text-sm text-muted-foreground'>{t('settings.requiredRoleIds.hint')}</p>
              </div>
              {controls.requiredRoleIds}
            </div>
          </Section>
          <Section title={t('sections.delete')}>
            <Setting id={idOf('delete')} label={t('delete.label')} hint={t(`delete.hint.${style}`)}>
              {controls.delete}
            </Setting>
          </Section>
        </div>
      </PreviewColumns>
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
  const id = useId();
  const { style, limits, defaults } = menu;
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: menu,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft) => {
      const problem = roleMenuProblem(draft, limits);
      return problem && tPage(`problems.${problem}`, { max: limits[problem] });
    },
    save: (draft, { version }) => saveRoleMenu(server.id, menu.id, { settings: draft, version }),
  });
  const set = (changes: Partial<RoleMenuSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (control: Control) => `${id}-${control}`;
  const name = settings.name ?? answer.shownName;
  // Nothing about a member is in a menu, so its texts take no placeholders
  const data: MessageData = { server, bot, placeholders: {}, customMessages: [], now: answer.now, descriptions: { placeholders: {}, styles: {} } };
  const description = settings.description ?? '';

  return (
    <>
      <PageHeader title={name} back={{ href: serverPath(server.id, 'role-menus'), label: tPage('back') }} />
      <Layout
        style={style}
        idOf={idOf}
        preview={
          <>
            <MenuPreview data={data} menu={answer} settings={settings} isOn={settings.enabled && answer.isFeatureOn} />
            <MenuStatus server={server} botName={bot.name} menu={answer} isChanged={bar.isOpen} onAnswer={setAnswer} />
          </>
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
          title: (
            <TitleField
              id={idOf('title')}
              value={settings.title ?? ''}
              max={limits.title}
              placeholder={withoutCustomEmoji(defaults.title)}
              emojis={server.emojis}
              onChange={(title) => set({ title: title || null })}
            />
          ),
          description: (
            <TextEditor
              text={description}
              data={data}
              length={description.length}
              max={limits.description}
              lengthLabel={tPage('settings.description.length')}
              placeholder={withoutCustomEmoji(defaults.description)}
              onChange={(text) => set({ description: text || null })}
            />
          ),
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
                hint: tPage(`delete.hint.${style}`),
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
        idOf={(control) => control}
        preview={
          <>
            <Skeleton className='h-60 rounded-xl' />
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
        controls={{
          enabled: toggle,
          name: select,
          channelId: select,
          roles: picker,
          title: <Skeleton className='h-8 rounded-lg' />,
          description: <Skeleton className='h-29 rounded-lg sm:h-22' />,
          singleChoice: select,
          removeOnUnreact: toggle,
          requiredRoleIds: picker,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
      />
    </div>
  );
}
