'use client';

import type { GiveawayAnswer, GiveawayPlacePrize, GiveawaySettings, ServerAnswer } from 'bot/api';
import { Plus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { deleteGiveaway, saveGiveaway } from '@/app/dashboard/[serverId]/giveaways/actions';
import { EmojiPicker, PickedEmoji, written } from '@/components/editor/emoji-picker';
import { IconButton } from '@/components/editor/icon-button';
import { MessagePreview } from '@/components/editor/message-preview';
import { EndInput, type EndMode } from '@/components/giveaways/end-input';
import { ReactionMessage } from '@/components/giveaways/reaction-message';
import { GiveawayStatus } from '@/components/giveaways/giveaway-status';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { DurationInput, isDuration } from '@/components/settings/duration-input';
import { ListSetting } from '@/components/settings/list-setting';
import { PREVIEW_PAGE, PreviewColumns } from '@/components/settings/preview-columns';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Count, EntryList, NumberInput, TargetList } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';
import { namesOf } from '@/lib/discord/names';
import { endsAtIn, GIVEAWAY_CHANNELS, giveawayProblem, isEndValid, isWinnerCount, minutesLeft, NEW_DURATION, wholeMinute } from '@/lib/giveaways';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';

type Control =
  | 'prize'
  | 'description'
  | 'host'
  | 'winnerCount'
  | 'durationMinutes'
  | 'endsAt'
  | 'channelId'
  | 'reactionEmoji'
  | 'pingRoleId'
  | 'requiredRoleIds'
  | 'requireAllRoles'
  | 'blockedRoleIds'
  | 'minLevel'
  | 'minMemberMinutes'
  | 'minAccountMinutes'
  | 'bonusRoles'
  | 'placePrizes'
  | 'claimMinutes'
  | 'winnerRoleId'
  | 'dmWinners'
  | 'delete';

/** The controls a giveaway can have, which depend on where it is: a draft has its channel and duration, a running one its end. */
type Controls = Partial<Record<Control, React.ReactNode>>;

interface LayoutProps {
  controls: Controls;
  /** Who won, for one that's over, which can't be changed anymore. */
  results?: React.ReactNode;
  preview: React.ReactNode;
  previewHint: string;
  idOf: (control: Control) => string;
  limits: { winners: number; bonus: number; roles: number };
  /** Whether it's on a message that's already there, which has no post of its own to name or delete. */
  isReaction?: boolean;
}

function Layout({ controls, results, preview, previewHint, idOf, limits, isReaction = false }: LayoutProps) {
  const t = useTranslations('giveawaysPage');
  const setting = (key: Exclude<Control, 'delete'>, wide = true) =>
    controls[key] !== undefined && (
      <Setting
        key={key}
        id={idOf(key)}
        label={t(`settings.${key}.label`)}
        hint={isReaction && key === 'prize' ? t('settings.prize.hintReaction') : t(`settings.${key}.hint`, limits)}
        wide={wide}
      >
        {controls[key]}
      </Setting>
    );
  const list = (key: Exclude<Control, 'delete'>) =>
    controls[key] !== undefined && (
      <ListSetting key={key} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`, limits)}>
        {controls[key]}
      </ListSetting>
    );
  const hasSettings = controls.prize !== undefined;

  return (
    <div className={PREVIEW_PAGE}>
      <PreviewColumns
        settings={
          hasSettings ? (
            <Section title={t('sections.basics')}>
              {setting('prize')}
              {list('description')}
              {setting('host')}
              {setting('winnerCount')}
              {setting('channelId')}
              {setting('reactionEmoji', false)}
              {setting('durationMinutes')}
              {setting('endsAt')}
              {setting('pingRoleId')}
            </Section>
          ) : (
            <Section title={t('sections.results')}>{results}</Section>
          )
        }
        hint={previewHint}
        preview={preview}
      >
        <div className='grid grid-cols-1 gap-6'>
          {hasSettings && (
            <>
              <Section title={t('sections.rules')} hint={t('rulesHint')}>
                {list('requiredRoleIds')}
                {setting('requireAllRoles')}
                {list('blockedRoleIds')}
                {setting('minLevel')}
                {setting('minMemberMinutes')}
                {setting('minAccountMinutes')}
              </Section>
              <Section title={t('sections.bonus')} hint={t('bonusHint', limits)}>
                {controls.bonusRoles}
              </Section>
              <Section title={t('sections.winners')}>
                {list('placePrizes')}
                {setting('claimMinutes')}
                {setting('winnerRoleId')}
                {setting('dmWinners', false)}
              </Section>
            </>
          )}
          {controls.delete !== undefined && (
            <Section title={t('sections.delete')}>
              <Setting id={idOf('delete')} label={t('delete.label')} hint={t(isReaction ? 'delete.hintReaction' : 'delete.hint')}>
                {controls.delete}
              </Setting>
            </Section>
          )}
        </div>
      </PreviewColumns>
    </div>
  );
}

/** The prizes of the first places, in order, each with how many winners get it. */
function PlacePrizes({
  prizes,
  limits,
  onChange,
}: {
  prizes: GiveawayPlacePrize[];
  limits: GiveawayAnswer['limits'];
  onChange: (prizes: GiveawayPlacePrize[]) => void;
}) {
  const t = useTranslations('giveawaysPage.settings.placePrizes');
  const tPickers = useTranslations('pickers');
  const setAt = (index: number, change: Partial<GiveawayPlacePrize>) => onChange(prizes.map((prize, at) => (at === index ? { ...prize, ...change } : prize)));
  return (
    <div className='grid grid-cols-1 gap-2'>
      {prizes.length > 0 && (
        <ol className='grid grid-cols-1 divide-y rounded-xl border'>
          {prizes.map((prize, index) => (
            // By place, as they have no ID, and a changed name is the same prize
            <li key={index} className='flex items-center gap-2 py-2 pr-2 pl-3 text-sm'>
              <NumberInput
                label={t('count')}
                value={prize.count}
                isValid={isWinnerCount(prize.count, limits.winners)}
                suffix='x'
                onChange={(count) => setAt(index, { count })}
              />
              <Input
                aria-label={t('name')}
                value={prize.name}
                maxLength={limits.placePrize}
                placeholder={t('placeholder')}
                aria-invalid={!prize.name.trim()}
                className='min-w-0 flex-1'
                onChange={(event) => setAt(index, { name: event.target.value })}
              />
              <IconButton
                icon={X}
                label={tPickers('removeNamed', { name: prize.name.trim() || t('name') })}
                onClick={() => onChange(prizes.filter((_, at) => at !== index))}
              />
            </li>
          ))}
        </ol>
      )}
      <div className='flex items-center gap-2'>
        <Button variant='outline' size='sm' disabled={prizes.length >= limits.placePrizes} onClick={() => onChange([...prizes, { name: '', count: 1 }])}>
          <Plus />
          {t('add')}
        </Button>
        <Count count={prizes.length} max={limits.placePrizes} />
      </div>
    </div>
  );
}

/** Who won what, and whether they claimed it. */
function Results({ giveaway, data }: { giveaway: GiveawayAnswer; data: MessageData }) {
  const t = useTranslations('giveawaysPage.results');
  const nameOf = (userId: string | null) => (userId ? (data.people?.find((person) => person.id === userId)?.name ?? t('unknown')) : t('deleted'));
  if (giveaway.status === 'cancelled') return <p className='text-sm text-muted-foreground'>{t('cancelled')}</p>;
  if (giveaway.winners.length === 0) return <p className='text-sm text-muted-foreground'>{t('none')}</p>;
  return (
    <ul className='grid grid-cols-1 divide-y rounded-xl border'>
      {giveaway.winners.map((winner, index) => (
        <li key={`${winner.userId}-${index}`} className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 p-3 text-sm'>
          <span className='min-w-0 font-medium wrap-break-word'>{nameOf(winner.userId)}</span>
          <span className='text-muted-foreground'>
            {winner.prize}
            {winner.claimed !== null && ` · ${t(winner.claimed ? 'claimed' : 'notClaimed')}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

interface GiveawayPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  giveaway: GiveawayAnswer;
}

export function GiveawayPage({ server, bot, giveaway }: GiveawayPageProps) {
  const t = useTranslations('giveawaysPage');
  const id = useId();
  const locale = useLocale();
  const timeZone = useTimeZone();
  // What the time left counts from: when the page was loaded, or a new one was typed
  const [now, setNow] = useState(giveaway.now);
  const { answer, setAnswer, settings, change, bar } = useDraft({
    loaded: giveaway,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft, loaded) => {
      const problem = giveawayProblem(draft, { ...loaded, now });
      const { winners, level, bonus } = loaded.limits;
      return problem && t(`problems.${problem}`, { winners, level, bonus });
    },
    save: (draft, { version }) => saveGiveaway(server.id, giveaway.id, { settings: draft, version }),
  });
  // How a running one's end is changed, which isn't saved, as both change the same end
  const [endMode, setEndMode] = useState<EndMode>('duration');
  const set = (changes: Partial<GiveawaySettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (control: Control) => `${id}-${control}`;
  const { limits, status } = answer;
  const isOpen = status === 'draft' || status === 'active';
  // One on a message that's already there has no post of its own to set up, only the emoji people react with
  const isReaction = answer.settings.reactionEmoji !== null;
  const name = answer.number ? t('name', { prize: answer.settings.prize, number: answer.number }) : answer.settings.prize;
  const data: MessageData = {
    server,
    bot,
    placeholders: {},
    people: answer.people,
    customMessages: [],
    now: answer.now,
    descriptions: { placeholders: {}, styles: {} },
  };
  const age = { min: 1, max: limits.age };
  const roleIds = (key: 'requiredRoleIds' | 'blockedRoleIds') => (
    <TargetList kind='role' server={server} max={limits.roles} ids={settings[key]} onChange={(ids) => set({ [key]: ids })} />
  );
  const optionalDuration = (key: 'minMemberMinutes' | 'minAccountMinutes' | 'claimMinutes', range: { min: number; max: number }) => (
    <DurationInput
      id={idOf(key)}
      label={t(`settings.${key}.label`)}
      value={settings[key]}
      isValid={isDuration(settings[key], range, true)}
      isOptional
      onChange={(minutes) => set({ [key]: minutes })}
    />
  );

  const controls: Controls = isOpen
    ? {
        prize: (
          <Input
            id={idOf('prize')}
            value={settings.prize}
            maxLength={limits.prize}
            autoComplete='off'
            aria-invalid={!settings.prize.trim()}
            className={SELECT_WIDTH}
            onChange={(event) => set({ prize: event.target.value })}
          />
        ),
        description: isReaction ? undefined : (
          <Textarea
            id={idOf('description')}
            aria-label={t('settings.description.label')}
            value={settings.description ?? ''}
            maxLength={limits.description}
            placeholder={t('settings.description.placeholder')}
            onChange={(event) => set({ description: event.target.value || null })}
          />
        ),
        host: (
          <Input
            id={idOf('host')}
            value={settings.host ?? ''}
            maxLength={limits.host}
            placeholder={answer.people.find((person) => person.id === server.member.id)?.name ?? t('settings.host.placeholder')}
            autoComplete='off'
            className={SELECT_WIDTH}
            onChange={(event) => set({ host: event.target.value || null })}
          />
        ),
        winnerCount: (
          <NumberInput
            id={idOf('winnerCount')}
            label={t('settings.winnerCount.label')}
            value={settings.winnerCount}
            isValid={isWinnerCount(settings.winnerCount, limits.winners)}
            onChange={(winnerCount) => set({ winnerCount })}
          />
        ),
        ...(status === 'draft'
          ? {
              channelId: isReaction ? undefined : (
                <ChannelSelect
                  id={idOf('channelId')}
                  server={server}
                  value={settings.channelId}
                  kinds={GIVEAWAY_CHANNELS}
                  blocked={answer.blockedChannels}
                  className={SELECT_WIDTH}
                  onChange={(channelId) => channelId && set({ channelId })}
                />
              ),
              reactionEmoji: isReaction ? (
                <EmojiPicker server={server} bot={false} onPick={(picked) => set({ reactionEmoji: typeof picked === 'string' ? picked : written(picked) })}>
                  <Button id={idOf('reactionEmoji')} type='button' variant='outline' size='icon' aria-label={t('settings.reactionEmoji.label')}>
                    <PickedEmoji emoji={settings.reactionEmoji ?? ''} server={server} />
                  </Button>
                </EmojiPicker>
              ) : undefined,
              // A planned end is kept when it starts, and without one it ends its duration after the start
              durationMinutes: (
                <EndInput
                  id={idOf('durationMinutes')}
                  label={t('settings.durationMinutes.label')}
                  from='start'
                  mode={settings.endsAt === null ? 'duration' : 'date'}
                  onMode={(mode) =>
                    set({
                      endsAt:
                        mode === 'duration'
                          ? null
                          : wholeMinute(endsAtIn(isDuration(settings.durationMinutes, limits.duration) ? settings.durationMinutes : NEW_DURATION, Date.now())),
                    })
                  }
                  duration={settings.durationMinutes}
                  endsAt={settings.endsAt ?? Number.NaN}
                  isValid={
                    settings.endsAt === null
                      ? isDuration(settings.durationMinutes, limits.duration)
                      : isEndValid(settings.endsAt, answer.settings.endsAt, now, limits.duration)
                  }
                  onDuration={(durationMinutes) => set({ durationMinutes })}
                  onEndsAt={(endsAt) => set({ endsAt })}
                />
              ),
              pingRoleId: isReaction ? undefined : (
                <RoleSelect
                  id={idOf('pingRoleId')}
                  server={server}
                  value={settings.pingRoleId}
                  givable={false}
                  className={SELECT_WIDTH}
                  onChange={(pingRoleId) => set({ pingRoleId })}
                />
              ),
            }
          : {
              endsAt: (
                <EndInput
                  id={idOf('endsAt')}
                  label={t('settings.endsAt.label')}
                  from='now'
                  mode={endMode}
                  onMode={setEndMode}
                  duration={settings.endsAt === null ? Number.NaN : minutesLeft(settings.endsAt, now)}
                  endsAt={settings.endsAt ?? Number.NaN}
                  isValid={isEndValid(settings.endsAt, answer.settings.endsAt, now, limits.duration)}
                  onDuration={(minutes) => {
                    const typedAt = Date.now();
                    setNow(typedAt);
                    set({ endsAt: endsAtIn(minutes, typedAt) });
                  }}
                  onEndsAt={(endsAt) => set({ endsAt })}
                />
              ),
            }),
        requiredRoleIds: roleIds('requiredRoleIds'),
        ...(settings.requiredRoleIds.length > 1 && {
          requireAllRoles: (
            <Select value={settings.requireAllRoles ? 'all' : 'any'} onValueChange={(value) => set({ requireAllRoles: value === 'all' })}>
              <SelectTrigger id={idOf('requireAllRoles')} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='any'>{t('settings.requireAllRoles.any')}</SelectItem>
                <SelectItem value='all'>{t('settings.requireAllRoles.all')}</SelectItem>
              </SelectContent>
            </Select>
          ),
        }),
        blockedRoleIds: roleIds('blockedRoleIds'),
        // There are no levels to go by with leveling off, but one that's set can still be taken away
        minLevel: (
          <NumberInput
            id={idOf('minLevel')}
            label={t('settings.minLevel.label')}
            value={settings.minLevel ?? Number.NaN}
            isValid={settings.minLevel === null || (Number.isInteger(settings.minLevel) && settings.minLevel >= 1 && settings.minLevel <= limits.level)}
            disabled={!answer.isLevelingOn && settings.minLevel === null}
            onChange={(level) => set({ minLevel: Number.isNaN(level) ? null : level })}
          />
        ),
        minMemberMinutes: optionalDuration('minMemberMinutes', age),
        minAccountMinutes: optionalDuration('minAccountMinutes', age),
        bonusRoles: (
          <EntryList
            kind='role'
            server={server}
            max={limits.roles}
            entries={settings.bonusRoles.map(({ roleId, bonus }) => ({ id: roleId, value: bonus }))}
            initial={1}
            isValid={(bonus) => Number.isInteger(bonus) && bonus >= 1 && bonus <= limits.bonus}
            valueLabel={t('settings.bonusRoles.value')}
            prefix='+'
            onChange={(entries) => set({ bonusRoles: entries.map(({ id: roleId, value }) => ({ roleId, bonus: value })) })}
          />
        ),
        placePrizes: <PlacePrizes prizes={settings.placePrizes} limits={limits} onChange={(placePrizes) => set({ placePrizes })} />,
        claimMinutes: optionalDuration('claimMinutes', limits.claim),
        winnerRoleId: (
          <RoleSelect
            id={idOf('winnerRoleId')}
            server={server}
            value={settings.winnerRoleId}
            className={SELECT_WIDTH}
            onChange={(winnerRoleId) => set({ winnerRoleId })}
          />
        ),
        dmWinners: <Switch id={idOf('dmWinners')} checked={settings.dmWinners} onCheckedChange={(dmWinners) => set({ dmWinners })} />,
      }
    : {};
  // A running one has to be ended or cancelled first, so nobody's entry disappears without a word
  if (status !== 'active') {
    controls.delete = (
      <DeleteItem
        id={idOf('delete')}
        texts={{
          button: t('delete.button'),
          title: t('delete.title', { name }),
          hint: t(isReaction ? 'delete.hintReaction' : 'delete.hint'),
          confirm: t('delete.confirm'),
          cancel: t('delete.cancel'),
          done: t('delete.done'),
        }}
        listPath={serverPath(server.id, 'giveaways')}
        onDelete={() => deleteGiveaway(server.id, giveaway.id)}
      />
    );
  }

  return (
    <>
      <PageHeader title={name} back={{ href: serverPath(server.id, 'giveaways'), label: t('back') }} />
      <Layout
        controls={controls}
        idOf={idOf}
        limits={limits}
        isReaction={isReaction}
        results={<Results giveaway={answer} data={data} />}
        previewHint={t(isReaction ? 'preview.hintReaction' : 'preview.hint')}
        preview={
          <>
            {isReaction ? (
              <ReactionMessage
                data={data}
                emoji={settings.reactionEmoji ?? ''}
                count={answer.participants + (status === 'draft' || status === 'active' ? 1 : 0)}
              />
            ) : (
              <MessagePreview
                content={answer.post}
                data={data}
                names={namesOf(data, locale, timeZone)}
                defaultText={() => null}
                defaultColor={null}
                slots={{}}
                onOpen={() => undefined}
              />
            )}
            <GiveawayStatus server={server} botName={bot.name} giveaway={answer} isChanged={bar.isOpen} onAnswer={setAnswer} />
          </>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** A giveaway while it loads, as a draft, which is what's opened most. */
export function GiveawaySkeleton() {
  const t = useTranslations('giveawaysPage');
  const select = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  const duration = <Skeleton className='h-8 w-58 rounded-lg' />;
  const number = <Skeleton className='h-8 w-28 rounded-lg' />;
  const end = (
    <div className='flex flex-col items-start gap-2'>
      <Skeleton className='h-7.25 w-37 rounded-lg' />
      {duration}
    </div>
  );
  const picker = <Skeleton className='h-7 w-28 rounded-lg' />;
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <Layout
        idOf={(control) => control}
        limits={{ winners: 25, bonus: 10, roles: 5 }}
        previewHint={t('preview.hint')}
        controls={{
          prize: select,
          description: <Skeleton className='h-16 rounded-lg' />,
          host: select,
          winnerCount: number,
          channelId: select,
          durationMinutes: end,
          pingRoleId: select,
          requiredRoleIds: picker,
          blockedRoleIds: picker,
          minLevel: number,
          minMemberMinutes: duration,
          minAccountMinutes: duration,
          bonusRoles: picker,
          placePrizes: picker,
          claimMinutes: duration,
          winnerRoleId: select,
          dmWinners: <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />,
          delete: <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />,
        }}
        preview={
          <>
            <Skeleton className='h-82 rounded-xl' />
            <div className='flex flex-col gap-3'>
              <div className='flex h-5 items-center'>
                <Skeleton className='h-4 w-56' />
              </div>
              <Skeleton className='h-8 w-24 rounded-lg' />
            </div>
          </>
        }
      />
    </div>
  );
}
