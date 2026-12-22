'use client';

import type { ServerAnswer, TicketTypeAnswer, TicketTypeSettings } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteTicketType, saveTicketType } from '@/app/dashboard/[serverId]/tickets/actions';
import { ButtonEmoji } from '@/components/editor/emoji-picker';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { placeholderWarnings } from '@/components/editor/unknown-placeholders';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { TargetList } from '@/components/settings/target-list';
import { CategorySelect } from '@/components/settings/category-select';
import { type Note, Notes } from '@/components/tickets/notes';
import { QuestionList } from '@/components/tickets/question-list';
import { staffOf, TicketAnswers, TicketButtons, TicketPlace } from '@/components/tickets/type-slots';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { withoutSlot } from '@/lib/discord/parts';
import { textsOf } from '@/lib/message';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';
import { escapeName, mentionsStaff, openingProblem, ticketExamples, ticketTextLength, ticketTypeProblem } from '@/lib/tickets';

/** The value of the option for never closing tickets, which is saved as null. */
const NEVER = 'never';
const HOURS_PER_DAY = 24;

type ToggleKey = 'pingStaff' | 'rating' | 'dmTranscript';
type WideKey = 'typeName' | 'typeDescription' | 'mode' | 'categoryId' | 'closedCategoryId' | 'nameFormat' | 'maxOpen' | 'logChannelId' | 'autoCloseHours';
type Control = ToggleKey | WideKey | 'staffRoleIds' | 'questions' | 'delete';

/** The sections around the message, which its editor puts in their places. */
type Sections = Pick<React.ComponentProps<typeof EditorLayout>, 'settings' | 'before' | 'more' | 'previewHint'>;

interface LayoutProps {
  /** The controls, which are skeletons while the type loads, so nothing moves when they come. */
  controls: Record<Control, React.ReactNode>;
  /** The message's editor, or a skeleton of it. */
  editor: (sections: Sections) => React.ReactNode;
  idOf: (control: Control) => string;
}

function Layout({ controls, editor, idOf }: LayoutProps) {
  const t = useTranslations('ticketsPage');
  const setting = (key: ToggleKey | WideKey, wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {controls[key]}
    </Setting>
  );
  return (
    <div className={PREVIEW_PAGE}>
      {editor({
        previewHint: t('preview.typeHint'),
        settings: (
          <Section title={t('sections.general')}>
            {setting('typeName', true)}
            {setting('typeDescription', true)}
            {setting('mode', true)}
            {setting('categoryId', true)}
            {setting('nameFormat', true)}
          </Section>
        ),
        before: (
          <>
            <Section title={t('sections.staff')}>
              {/* Its control takes the whole width, under its text */}
              <div className='grid grid-cols-1 gap-2'>
                <div>
                  <h3 className='text-sm font-medium'>{t('settings.staffRoleIds.label')}</h3>
                  <p className='text-sm text-muted-foreground'>{t('settings.staffRoleIds.hint')}</p>
                </div>
                {controls.staffRoleIds}
              </div>
              {setting('pingStaff')}
              {setting('maxOpen', true)}
              {setting('logChannelId', true)}
            </Section>
            <Section title={t('sections.questions')} hint={t('settings.questions.hint')}>
              {controls.questions}
            </Section>
          </>
        ),
        more: (
          <>
            <Section title={t('sections.closing')}>
              {setting('autoCloseHours', true)}
              {setting('closedCategoryId', true)}
              {setting('dmTranscript')}
              {setting('rating')}
            </Section>
            <Section title={t('sections.delete')}>
              <Setting id={idOf('delete')} label={t('delete.type.label')} hint={t('delete.type.hint')}>
                {controls.delete}
              </Setting>
            </Section>
          </>
        ),
      })}
    </div>
  );
}

interface TicketTypePageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  type: TicketTypeAnswer;
  descriptions: MessageData['descriptions'];
}

export function TicketTypePage({ server, bot, type, descriptions }: TicketTypePageProps) {
  const t = useTranslations();
  const tPage = useTranslations('ticketsPage');
  const tEditor = useTranslations('editor');
  const tWelcome = useTranslations('welcomePage');
  const problemText = useProblemText();
  const id = useId();
  const { limits, defaults, choices, example } = type;
  const { answer, settings, change, bar } = useDraft({
    loaded: type,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft) => {
      const problem = ticketTypeProblem(draft, limits);
      if (!problem) return null;
      return 'part' in problem ? problemText(problem.part, problem.maxText) : tPage(`problems.${problem.message}`);
    },
    save: (draft, { version }) => saveTicketType(server.id, type.id, { settings: draft, version }),
  });
  const set = (changes: Partial<TicketTypeSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (control: Control) => `${id}-${control}`;
  const panelPath = serverPath(server.id, `tickets/${type.panel.id}`);
  const staff = staffOf(server, settings);
  const questions = settings.questions.filter((question) => question.trim());
  const data: MessageData = {
    server,
    bot,
    // As the page has them, saved or not
    placeholders: {
      ...answer.placeholders,
      'ticket.type': { '': escapeName(settings.name.trim()) },
      'ticket.staff': { '': staff.map((role) => `<@&${role.id}>`).join(' ') },
    },
    customMessages: answer.customMessages,
    now: answer.now,
    descriptions: {
      ...descriptions,
      placeholders: {
        ...descriptions.placeholders,
        'ticket.number': tPage('placeholders.number'),
        'ticket.type': tPage('placeholders.type'),
        'ticket.staff': tPage('placeholders.staff'),
      },
    },
  };
  const placeholderNotes = placeholderWarnings(textsOf(settings.message), settings.message, data, tWelcome);

  const problem = openingProblem(settings, answer);
  const notes: Note[] = [
    ...placeholderNotes.map((text) => ({ text, isWarning: true })),
    ...(problem ? [{ text: tPage(`status.type.${problem === 'permissions' ? settings.mode : problem}`, { bot: bot.name }), isWarning: true }] : []),
    ...(settings.staffRoleIds.length === 0 ? [{ text: tPage('status.type.noStaff'), isWarning: true }] : []),
    ...(settings.pingStaff &&
    staff.length > 0 &&
    !mentionsStaff(
      settings.message,
      staff.map((role) => role.name),
    )
      ? [{ text: tPage('status.type.noPing'), isWarning: true }]
      : []),
  ];

  const toggle = (key: ToggleKey) => <Switch id={idOf(key)} checked={settings[key]} onCheckedChange={(checked) => set({ [key]: checked })} />;

  return (
    <>
      <PageHeader title={settings.name} back={{ href: panelPath, label: type.panel.name }} />
      <Layout
        idOf={idOf}
        editor={(sections) => (
          <MessageEditor
            {...sections}
            data={data}
            content={settings.message}
            // Without questions, the bot leaves the answers out, with the divider above them
            shown={questions.length > 0 ? settings.message : withoutSlot(settings.message, 'ticketAnswers')}
            defaultText={(textId) => defaults.texts[textId] ?? null}
            defaultColor={defaults.color}
            slots={{
              ticketAnswers: {
                view: <TicketAnswers data={data} questions={questions} />,
                summary: questions.length > 0 ? tPage('slots.answers', { count: questions.length }) : tPage('slots.noAnswers'),
              },
              ticketButtons: {
                view: <TicketButtons data={data} example={example} />,
                summary: `${example.close.label}, ${example.claim.label}`,
              },
            }}
            maxText={ticketTextLength(settings, limits)}
            examples={ticketExamples(defaults.content, tEditor)}
            above={<TicketPlace data={data} settings={settings} defaults={defaults} example={example} />}
            onChange={(message) => set({ message })}
          >
            {notes.length > 0 && <Notes notes={notes} />}
          </MessageEditor>
        )}
        controls={{
          typeName: (
            <InputGroup className={SELECT_WIDTH}>
              <InputGroupAddon>
                <ButtonEmoji value={settings.emoji} server={server} onChange={(emoji) => set({ emoji })} />
              </InputGroupAddon>
              <InputGroupInput
                id={idOf('typeName')}
                value={settings.name}
                maxLength={limits.name}
                autoComplete='off'
                aria-invalid={!settings.name.trim()}
                onChange={(event) => set({ name: event.target.value })}
              />
            </InputGroup>
          ),
          typeDescription: (
            <Input
              id={idOf('typeDescription')}
              value={settings.description ?? ''}
              maxLength={limits.description}
              autoComplete='off'
              className={SELECT_WIDTH}
              // Empty is none, like for the other texts
              onChange={(event) => set({ description: event.target.value || null })}
            />
          ),
          mode: (
            <Select value={settings.mode} onValueChange={(mode) => set({ mode: mode === 'thread' ? 'thread' : 'channel' })}>
              <SelectTrigger id={idOf('mode')} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='channel'>{tPage('types.modes.channel')}</SelectItem>
                <SelectItem value='thread'>{tPage('types.modes.thread')}</SelectItem>
              </SelectContent>
            </Select>
          ),
          categoryId: (
            <CategorySelect
              none={t('ticketsPage.settings.categoryId.panel')}
              id={idOf('categoryId')}
              server={server}
              value={settings.categoryId}
              blocked={answer.blockedCategories}
              // Threads open under the panel's channel
              disabled={settings.mode === 'thread'}
              className={SELECT_WIDTH}
              onChange={(categoryId) => set({ categoryId })}
            />
          ),
          nameFormat: (
            <Input
              id={idOf('nameFormat')}
              value={settings.nameFormat ?? ''}
              maxLength={limits.nameFormat}
              placeholder={defaults.nameFormat}
              autoComplete='off'
              className={SELECT_WIDTH}
              onChange={(event) => set({ nameFormat: event.target.value || null })}
            />
          ),
          staffRoleIds: (
            <TargetList kind='role' server={server} max={limits.staffRoles} ids={settings.staffRoleIds} onChange={(staffRoleIds) => set({ staffRoleIds })} />
          ),
          pingStaff: toggle('pingStaff'),
          maxOpen: (
            <Select value={String(settings.maxOpen)} onValueChange={(value) => set({ maxOpen: Number(value) })}>
              <SelectTrigger id={idOf('maxOpen')} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {choices.maxOpen.map((count) => (
                  <SelectItem key={count} value={String(count)}>
                    {tPage('settings.maxOpen.count', { count })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
          logChannelId: (
            <ChannelSelect
              id={idOf('logChannelId')}
              server={server}
              value={settings.logChannelId}
              none={tPage('settings.logChannelId.none')}
              kinds={POST_CHANNELS}
              blocked={answer.blockedLogChannels}
              className={SELECT_WIDTH}
              onChange={(logChannelId) => set({ logChannelId })}
            />
          ),
          questions: (
            <QuestionList questions={settings.questions} max={limits.questions} maxLength={limits.question} onChange={(questions) => set({ questions })} />
          ),
          autoCloseHours: (
            <Select value={String(settings.autoCloseHours ?? NEVER)} onValueChange={(value) => set({ autoCloseHours: value === NEVER ? null : Number(value) })}>
              <SelectTrigger id={idOf('autoCloseHours')} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NEVER}>{tPage('settings.autoCloseHours.never')}</SelectItem>
                {choices.autoCloseHours.map((hours) => (
                  <SelectItem key={hours} value={String(hours)}>
                    {hours < HOURS_PER_DAY
                      ? tPage('settings.autoCloseHours.hours', { count: hours })
                      : tPage('settings.autoCloseHours.days', { count: hours / HOURS_PER_DAY })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
          closedCategoryId: (
            <CategorySelect
              none={tPage('settings.closedCategoryId.none')}
              id={idOf('closedCategoryId')}
              server={server}
              value={settings.closedCategoryId}
              blocked={answer.blockedCategories}
              // Threads stay under the panel's channel
              disabled={settings.mode === 'thread'}
              className={SELECT_WIDTH}
              onChange={(closedCategoryId) => set({ closedCategoryId })}
            />
          ),
          dmTranscript: toggle('dmTranscript'),
          rating: toggle('rating'),
          delete: (
            <DeleteItem
              id={idOf('delete')}
              texts={{
                button: tPage('delete.button'),
                title: tPage('delete.title', { name: answer.settings.name }),
                hint: tPage('delete.type.hint'),
                confirm: tPage('delete.type.confirm'),
                cancel: tPage('cancel'),
                done: tPage('delete.type.done'),
              }}
              listPath={panelPath}
              onDelete={() => deleteTicketType(server.id, type.id)}
            />
          ),
        }}
      />
      <SaveBar {...bar} />
    </>
  );
}

export function TicketTypeSkeleton() {
  const toggle = <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />;
  const select = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  const picker = <Skeleton className='h-7 w-28 rounded-lg' />;
  return (
    <div aria-busy>
      {/* The panel it's from has its own name, which isn't known yet */}
      <PageHeader title='' />
      <Layout
        idOf={(control) => control}
        editor={(sections) => (
          <EditorLayout
            {...sections}
            preview={
              <>
                <div className='flex h-5 items-center'>
                  <Skeleton className='h-4 w-32' />
                </div>
                <Skeleton className='h-93 rounded-xl sm:h-75' />
              </>
            }
            action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
            message={<Skeleton className='h-134 rounded-lg sm:h-119' />}
          />
        )}
        controls={{
          typeName: select,
          typeDescription: select,
          mode: select,
          categoryId: select,
          nameFormat: select,
          staffRoleIds: picker,
          pingStaff: toggle,
          maxOpen: select,
          logChannelId: select,
          questions: picker,
          autoCloseHours: select,
          closedCategoryId: select,
          dmTranscript: toggle,
          rating: toggle,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
      />
    </div>
  );
}
