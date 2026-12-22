'use client';

import type { ServerAnswer, TagAnswer, TagSettings } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteTag, saveTag } from '@/app/dashboard/[serverId]/tags/actions';
import { EditorLayout, MessageEditor } from '@/components/editor/message-editor';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { PREVIEW_PAGE } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useCardTools } from '@/hooks/use-card-tools';
import { useDraft } from '@/hooks/use-draft';
import { useProblemText } from '@/hooks/use-problem-text';
import { useUploads } from '@/hooks/use-uploads';
import { customMessageExamples, customMessageProblem } from '@/lib/custom-messages';
import { withoutSlots } from '@/lib/discord/parts';
import { isEmpty, setPictureSource } from '@/lib/message';
import { serverPath } from '@/lib/pages';
import type { MessageData } from '@/lib/placeholders';
import { asTagName } from '@/lib/tags';

function GeneralSection({ id, name, tagName, command }: { id?: string; name: React.ReactNode; tagName: string; command: React.ReactNode }) {
  const t = useTranslations('tagsPage');
  return (
    <Section title={t('general')}>
      <Setting id={id && `${id}-name`} label={t('name.label')} hint={t('name.hint')} wide>
        {name}
      </Setting>
      <Setting id={id && `${id}-command`} label={t('hasCommand.label')} hint={t('hasCommand.hint', { name: tagName })}>
        {command}
      </Setting>
    </Section>
  );
}

function DeleteSection({ id, children }: { id?: string; children: React.ReactNode }) {
  const t = useTranslations('tagsPage.delete');
  return (
    <Section title={t('section')}>
      <Setting id={id && `${id}-delete`} label={t('label')} hint={t('hint')}>
        {children}
      </Setting>
    </Section>
  );
}

interface TagPageProps {
  server: ServerAnswer;
  bot: MessageData['bot'];
  tag: TagAnswer;
}

export function TagPage({ server, bot, tag }: TagPageProps) {
  const t = useTranslations('tagsPage');
  const tEditor = useTranslations('editor');
  const tMessages = useTranslations('customMessagesPage');
  const problemText = useProblemText();
  const id = useId();
  const { limits } = tag;
  const uploadsWith = useUploads({
    serverId: server.id,
    maxSize: limits.uploadSize,
    onUploaded: (pictureId, upload) => change((before) => ({ ...before, content: withoutSlots(setPictureSource(before.content, pictureId, { upload })) })),
  });
  const { answer, settings, change, bar } = useDraft({
    loaded: tag,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft, { uploads }) => {
      // Unlike a custom message, it's what /tag posts right away, so it can't be saved empty
      if (isEmpty(draft.content)) return tEditor('problems.empty');
      const problem = customMessageProblem(draft, uploadsWith(uploads).files, limits);
      if (!problem) return null;
      return 'part' in problem ? problemText(problem.part) : tMessages(`problems.${problem.message}`, { max: problem.max ?? 0 });
    },
    save: (draft, { version }) => saveTag(server.id, tag.id, { settings: draft, version }),
  });
  const set = (changes: Partial<TagSettings>) => change((before) => ({ ...before, ...changes }));
  const cards = useCardTools(server.id, answer.cards);
  // Nothing about a member is in a tag, so its texts take no placeholders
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
  const name = settings.name || answer.settings.name;

  return (
    <>
      <PageHeader title={`/tag ${name}`} back={{ href: serverPath(server.id, 'tags'), label: t('back') }} />
      <div className={PREVIEW_PAGE}>
        <MessageEditor
          data={data}
          content={settings.content}
          defaultText={() => null}
          defaultColor={null}
          examples={customMessageExamples(answer, tMessages)}
          previewHint={t('previewHint')}
          settings={
            <GeneralSection
              id={id}
              tagName={name}
              command={<Switch id={`${id}-command`} checked={settings.hasCommand} onCheckedChange={(hasCommand) => set({ hasCommand })} />}
              name={
                <InputGroup className={SELECT_WIDTH}>
                  <InputGroupAddon>
                    <InputGroupText>/tag</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id={`${id}-name`}
                    value={settings.name}
                    maxLength={limits.name}
                    autoComplete='off'
                    onChange={(event) => set({ name: asTagName(event.target.value) })}
                  />
                </InputGroup>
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
                  hint: t('delete.final'),
                  confirm: t('delete.confirm'),
                  cancel: t('cancel'),
                  done: t('delete.done'),
                }}
                listPath={serverPath(server.id, 'tags')}
                onDelete={() => deleteTag(server.id, tag.id)}
              />
            </DeleteSection>
          }
          onChange={(content) => set({ content: withoutSlots(content) })}
        >
          <p className='text-sm text-muted-foreground'>{t(answer.settings.hasCommand ? 'ownUsage' : 'usage', { name: answer.settings.name })}</p>
        </MessageEditor>
      </div>
      <SaveBar {...bar} />
    </>
  );
}

/** A tag while it loads. */
export function TagSkeleton() {
  const t = useTranslations('tagsPage');
  return (
    <div aria-busy>
      <PageHeader title='' back={{ label: t('back') }} />
      <div className={PREVIEW_PAGE}>
        <EditorLayout
          previewHint={t('previewHint')}
          settings={<GeneralSection tagName='tag' command={<SwitchSkeleton />} name={<Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />} />}
          preview={
            <>
              <Skeleton className='h-60 rounded-xl' />
              <div className='flex h-5 items-center'>
                <Skeleton className='h-4 w-48' />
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
