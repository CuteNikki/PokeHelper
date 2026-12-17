'use client';

import type { CustomMessageAnswer, CustomMessageSettings, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteCustomMessage, saveCustomMessage } from '@/app/dashboard/[serverId]/custom-messages/actions';
import { MessageStatus } from '@/components/custom-messages/message-status';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { DeleteItem } from '@/components/settings/delete-item';
import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCardTools } from '@/hooks/use-card-tools';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { useUploads } from '@/hooks/use-uploads';
import { customMessageExamples, customMessageProblem } from '@/lib/custom-messages';
import { setPictureSource } from '@/lib/message';
import { serverPath } from '@/lib/pages';
import { withoutSlots } from '@/lib/discord/parts';
import type { MessageData } from '@/lib/placeholders';

function GeneralSection({ id, name, channel }: { id?: string; name: React.ReactNode; channel: React.ReactNode }) {
  const t = useTranslations('customMessagesPage');
  return (
    <Section title={t('general')}>
      <Setting id={id && `${id}-name`} label={t('name.label')} hint={t('name.hint')} wide>
        {name}
      </Setting>
      <Setting id={id && `${id}-channel`} label={t('channel.label')} hint={t('channel.hint')} wide>
        {channel}
      </Setting>
    </Section>
  );
}

function DeleteSection({ id, children }: { id?: string; children: React.ReactNode }) {
  const t = useTranslations('customMessagesPage.delete');
  return (
    <Section title={t('section')}>
      <Setting id={id && `${id}-delete`} label={t('label')} hint={t('hint')}>
        {children}
      </Setting>
    </Section>
  );
}

interface CustomMessagePageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  message: CustomMessageAnswer;
}

export function CustomMessagePage({ server, bot, message }: CustomMessagePageProps) {
  const t = useTranslations('customMessagesPage');
  const problemText = useProblemText();
  const id = useId();
  const { limits } = message;
  const uploadsWith = useUploads({
    serverId: server.id,
    maxSize: limits.uploadSize,
    onUploaded: (pictureId, upload) => change((before) => ({ ...before, content: withoutSlots(setPictureSource(before.content, pictureId, { upload })) })),
  });
  const { answer, setAnswer, settings, change, save, bar } = useDraft({
    loaded: message,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft, { uploads }) => {
      const problem = customMessageProblem(draft, uploadsWith(uploads).files, limits);
      if (!problem) return null;
      return 'part' in problem ? problemText(problem.part) : t(`problems.${problem.message}`, { max: problem.max ?? 0 });
    },
    save: (draft, { version }) => saveCustomMessage(server.id, message.id, { settings: draft, version }),
  });
  const set = (changes: Partial<CustomMessageSettings>) => change((before) => ({ ...before, ...changes }));
  const cards = useCardTools(server.id, answer.cards);
  // Nothing about a member is in a custom message, so its texts take no placeholders
  const data: MessageData = {
    server,
    bot,
    uploads: uploadsWith(answer.uploads),
    placeholders: {},
    customMessages: answer.customMessages,
    now: answer.now,
    cards: cards.custom,
    descriptions: { placeholders: {}, styles: {} },
  };
  // While it's being written anew, the saved name stays in the title
  const name = settings.name.trim() || answer.settings.name;
  const isPosted = answer.status.url !== null;

  return (
    <>
      <PageHeader title={name} back={{ href: serverPath(server.id, 'custom-messages'), label: t('back') }} />
      <div className={PREVIEW_PAGE}>
        <MessageEditor
          data={data}
          content={settings.content}
          defaultText={() => null}
          defaultColor={null}
          examples={customMessageExamples(answer, t)}
          previewHint={t('previewHint')}
          settings={
            <GeneralSection
              id={id}
              name={
                <Input
                  id={`${id}-name`}
                  value={settings.name}
                  maxLength={limits.name}
                  autoComplete='off'
                  className={SELECT_WIDTH}
                  onChange={(event) => set({ name: event.target.value })}
                />
              }
              channel={
                <ChannelSelect
                  id={`${id}-channel`}
                  server={server}
                  value={settings.channelId}
                  none={t('channel.none')}
                  kinds={POST_CHANNELS}
                  className={SELECT_WIDTH}
                  onChange={(channelId) => set({ channelId })}
                />
              }
            />
          }
          more={
            <DeleteSection id={id}>
              <DeleteItem
                id={`${id}-delete`}
                texts={{
                  button: t('delete.button'),
                  title: t('delete.title', { name }),
                  hint: isPosted ? t(answer.hasBotButtons ? 'delete.posted.hintButtons' : 'delete.posted.hint') : t('delete.final'),
                  confirm: isPosted ? t('delete.posted.withPost') : t('delete.confirm'),
                  cancel: t('cancel'),
                  done: t('delete.done'),
                }}
                listPath={serverPath(server.id, 'custom-messages')}
                onDelete={() => deleteCustomMessage(server.id, message.id, false)}
                other={
                  isPosted
                    ? {
                        confirm: t('delete.posted.keepPost'),
                        done: t('delete.posted.kept'),
                        onDelete: () => deleteCustomMessage(server.id, message.id, true),
                      }
                    : undefined
                }
              />
            </DeleteSection>
          }
          onChange={(content) => set({ content: withoutSlots(content) })}
        >
          <MessageStatus
            server={server}
            botName={bot.name}
            message={answer}
            settings={settings}
            isChanged={bar.isOpen}
            problem={bar.problem}
            save={() => save(true)}
            onAnswer={setAnswer}
            onRestore={(before) => change(() => before)}
          />
        </MessageEditor>
      </div>
      <SaveBar {...bar} />
    </>
  );
}

/** A custom message while it loads. */
export function CustomMessageSkeleton() {
  const t = useTranslations('customMessagesPage');
  const field = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <div className={PREVIEW_PAGE}>
        <EditorLayout
          previewHint={t('previewHint')}
          settings={<GeneralSection name={field} channel={field} />}
          preview={
            <>
              <Skeleton className='h-60 rounded-xl' />
              <div className='flex flex-col gap-3'>
                <div className='flex h-5 items-center'>
                  <Skeleton className='h-4 w-40' />
                </div>
                <div className='flex flex-wrap gap-2'>
                  <Skeleton className='h-8 w-32 rounded-lg' />
                  <Skeleton className='h-8 w-36 rounded-lg' />
                </div>
              </div>
            </>
          }
          action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
          message={<Skeleton className='h-44 rounded-lg' />}
          more={
            <DeleteSection>
              <Skeleton className='h-8 w-24 shrink-0 rounded-lg' />
            </DeleteSection>
          }
        />
      </div>
    </div>
  );
}
