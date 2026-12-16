'use client';

import type { ServerAnswer, TicketPanelAnswer, TicketPanelSettings } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { createTicketType, deleteTicketPanel, saveTicketPanel } from '@/app/dashboard/[serverId]/tickets/actions';
import { TextEditor } from '@/components/editor/text-editor';
import { TitleField } from '@/components/editor/title-field';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { ItemListSkeleton } from '@/components/settings/item-list';
import { PREVIEW_PAGE, PreviewColumns } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { NewDialog } from '@/components/tickets/new-dialog';
import { PanelPreview } from '@/components/tickets/panel-preview';
import { PanelStatus } from '@/components/tickets/panel-status';
import { TypeList } from '@/components/tickets/type-list';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';
import { withoutCustomEmoji } from '@/lib/role-menus';
import { ticketPanelProblem } from '@/lib/tickets';

type SettingKey = 'enabled' | 'name' | 'channelId' | 'useSelect';
type Control = SettingKey | 'title' | 'description' | 'types' | 'newType' | 'delete';

interface LayoutProps {
  /** The controls, which are skeletons while the panel loads, so nothing moves when they come. */
  controls: Record<Control, React.ReactNode>;
  preview: React.ReactNode;
  idOf: (control: Control) => string;
}

function Layout({ controls, preview, idOf }: LayoutProps) {
  const t = useTranslations('ticketsPage');
  const setting = (key: SettingKey, wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {controls[key]}
    </Setting>
  );
  return (
    <div className={PREVIEW_PAGE}>
      <PreviewColumns
        settings={
          <Section title={t('sections.general')}>
            {setting('enabled')}
            {setting('name', true)}
            {setting('channelId', true)}
            {setting('useSelect', true)}
          </Section>
        }
        hint={t('preview.hint')}
        preview={preview}
      >
        <div className='grid grid-cols-1 gap-6'>
          <Section title={t('sections.types')} hint={t('types.hint')} action={controls.newType}>
            {controls.types}
          </Section>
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
          <Section title={t('sections.delete')}>
            <Setting id={idOf('delete')} label={t('delete.panel.label')} hint={t('delete.panel.hint')}>
              {controls.delete}
            </Setting>
          </Section>
        </div>
      </PreviewColumns>
    </div>
  );
}

interface TicketPanelPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  panel: TicketPanelAnswer;
}

export function TicketPanelPage({ server, bot, panel }: TicketPanelPageProps) {
  const tPage = useTranslations('ticketsPage');
  const id = useId();
  const { limits, defaults } = panel;
  const { answer, setAnswer, settings, change, save, bar } = useDraft({
    loaded: panel,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft) => {
      const problem = ticketPanelProblem(draft, limits);
      return problem && tPage(`problems.${problem}`, { max: limits[problem] });
    },
    save: (draft, { version }) => saveTicketPanel(server.id, panel.id, { settings: draft, version }),
  });
  const set = (changes: Partial<TicketPanelSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (control: Control) => `${id}-${control}`;
  const listPath = serverPath(server.id, 'tickets');
  const pathOf = (typeId: string) => `${listPath}/${panel.id}/${typeId}`;
  // A panel isn't about a member, so its texts take no placeholders
  const data: MessageData = { server, bot, placeholders: {}, customMessages: [], now: answer.now, descriptions: { placeholders: {}, styles: {} } };
  const types = settings.typeIds.flatMap((typeId) => answer.types.find((type) => type.id === typeId) ?? []);
  const description = settings.description ?? '';

  return (
    <>
      <PageHeader title={settings.name} back={{ href: listPath, label: tPage('back.panels') }} />
      <Layout
        idOf={idOf}
        preview={
          <>
            <PanelPreview data={data} settings={settings} defaults={defaults} types={types} isOn={settings.enabled && answer.isFeatureOn} />
            <PanelStatus server={server} botName={bot.name} panel={answer} isChanged={bar.isOpen} onAnswer={setAnswer} />
          </>
        }
        controls={{
          enabled: <Switch id={idOf('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />,
          name: (
            <Input
              id={idOf('name')}
              value={settings.name}
              maxLength={limits.name}
              autoComplete='off'
              aria-invalid={!settings.name.trim()}
              className={SELECT_WIDTH}
              onChange={(event) => set({ name: event.target.value })}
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
          useSelect: (
            <Select value={settings.useSelect ? 'select' : 'buttons'} onValueChange={(value) => set({ useSelect: value === 'select' })}>
              <SelectTrigger id={idOf('useSelect')} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='buttons'>{tPage('settings.useSelect.buttons')}</SelectItem>
                <SelectItem value='select'>{tPage('settings.useSelect.select')}</SelectItem>
              </SelectContent>
            </Select>
          ),
          types: <TypeList types={types} max={limits.types} pathOf={pathOf} onSort={(sorted) => set({ typeIds: sorted.map((type) => type.id) })} />,
          newType: (
            <NewDialog
              kind='type'
              maxName={limits.name}
              isDisabled={types.length >= limits.types || bar.problem !== null}
              // Its page opens next, so what's changed on this one is saved first
              create={async (name) => ((await save(true)) ? createTicketType(server.id, panel.id, { name }) : null)}
              pathOf={pathOf}
            />
          ),
          title: (
            <TitleField
              id={idOf('title')}
              value={settings.title ?? ''}
              max={limits.title}
              placeholder={withoutCustomEmoji(defaults.title)}
              emojis={server.emojis}
              // Empty is none, like for the description
              onChange={(title) => set({ title: title || null })}
            />
          ),
          description: (
            <TextEditor
              text={description}
              data={data}
              length={description.length}
              max={limits.description}
              lengthLabel={tPage('characters')}
              placeholder={withoutCustomEmoji(defaults.description)}
              onChange={(text) => set({ description: text || null })}
            />
          ),
          delete: (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: tPage('delete.button'),
                title: tPage('delete.title', { name: answer.settings.name }),
                hint: tPage('delete.panel.hint'),
                confirm: tPage('delete.panel.confirm'),
                cancel: tPage('cancel'),
                done: tPage('delete.panel.done'),
              }}
              listPath={listPath}
              onDelete={() => deleteTicketPanel(server.id, panel.id)}
            />
          ),
        }}
      />
      <SaveBar {...bar} />
    </>
  );
}

export function TicketPanelSkeleton() {
  const t = useTranslations('ticketsPage');
  const select = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back.panels') }} />
      <Layout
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
          enabled: <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />,
          name: select,
          channelId: select,
          useSelect: select,
          types: <ItemListSkeleton />,
          newType: <Skeleton className='h-8 w-28 shrink-0 rounded-lg' />,
          title: <Skeleton className='h-8 rounded-lg' />,
          description: <Skeleton className='h-29 rounded-lg sm:h-22' />,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
      />
    </div>
  );
}
