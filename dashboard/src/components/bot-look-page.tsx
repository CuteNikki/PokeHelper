'use client';

import type { BotLookAnswer, BotLookPictureChoice, BotLookSettings, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { Check, TriangleAlert, Undo2, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef } from 'react';

import { saveBotLook } from '@/app/dashboard/[serverId]/bot-look/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { PREVIEW_PAGE, PreviewColumns } from '@/components/settings/preview-columns';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';
import { useUploads } from '@/hooks/use-uploads';

type Part = 'avatar' | 'banner';

/** The kinds of pictures Discord takes for a profile. */
const PICTURE_TYPES = 'image/png,image/jpeg,image/gif,image/webp';
/** How the small look at each picture is shaped: round like an avatar, or wide like a banner. */
const THUMBNAIL: Record<Part, string> = { avatar: 'size-10 rounded-full', banner: 'h-10 w-[4.5rem] rounded-md' };

/** The page with its controls, which are skeletons while the look loads, so nothing moves when it comes. */
interface LayoutProps {
  avatar: React.ReactNode;
  banner: React.ReactNode;
  nickname: React.ReactNode;
  bio: React.ReactNode;
  preview: React.ReactNode;
  /** Shown when the bot can't change its nickname. */
  warning?: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ avatar, banner, nickname, bio, preview, warning, idOf }: LayoutProps) {
  const t = useTranslations('botLookPage');
  return (
    <div className={PREVIEW_PAGE}>
      <PreviewColumns
        hint={t('previewHint')}
        preview={preview}
        settings={
          <Section title={t('pictures')} hint={t('picturesHint')}>
            <Setting label={t('avatar.label')} hint={t('avatar.hint')} wide>
              {avatar}
            </Setting>
            <Setting label={t('banner.label')} hint={t('banner.hint')} wide>
              {banner}
            </Setting>
          </Section>
        }
      >
        <Section title={t('texts')} hint={t('textsHint')}>
          <Setting id={idOf('nickname')} label={t('nickname.label')} hint={t('nickname.hint')} wide>
            {nickname}
          </Setting>
          {warning}
          <Setting id={idOf('bio')} label={t('bio.label')} hint={t('bio.hint')} wide>
            {bio}
          </Setting>
        </Section>
      </PreviewColumns>
    </div>
  );
}

interface PictureControlProps {
  part: Part;
  /** Where the picture worn is: the server's own, a new upload, or the global one. None is a banner without a picture, which is a color. */
  url: string | null;
  choice: BotLookPictureChoice;
  isUploading: boolean;
  onUpload: (file: File) => void;
  onGlobal: () => void;
}

/** A small look at a picture, a button to upload another, and one to go back to the global one while it has its own. */
function PictureControl({ part, url, choice, isUploading, onUpload, onGlobal }: PictureControlProps) {
  const t = useTranslations('botLookPage');
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className='flex flex-wrap items-center gap-2'>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Discord's pictures and uploads, which Next can't resize
        <img src={url} alt='' className={cn('shrink-0 bg-muted object-cover', THUMBNAIL[part])} />
      ) : (
        <span className={cn('shrink-0 bg-discord-blurple', THUMBNAIL[part])} />
      )}
      <Button variant='outline' disabled={isUploading} onClick={() => input.current?.click()}>
        <Upload />
        {isUploading ? t('uploading') : t('upload')}
      </Button>
      {/* Kept in place while it wears the global one, so the upload button doesn't move */}
      {/* Only its icon on phones, so it fits beside the others */}
      <Button
        variant='ghost'
        aria-label={t('useGlobal')}
        className={cn(choice === 'global' && 'invisible')}
        aria-hidden={choice === 'global'}
        // The upload would take its place again once it's done
        disabled={isUploading}
        onClick={onGlobal}
      >
        <Undo2 />
        <span className='max-sm:hidden'>{t('useGlobal')}</span>
      </Button>
      <input
        ref={input}
        type='file'
        accept={PICTURE_TYPES}
        hidden
        aria-label={t(`${part}.label`)}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So the same file can be picked again
          event.target.value = '';
          if (file) onUpload(file);
        }}
      />
    </div>
  );
}

interface ProfileProps {
  name: string;
  username: string;
  avatar: string;
  banner: string | null;
  bio: string | null;
}

/** The bot's profile as Discord pops it out on the server, with Discord's own sizes and colors. */
function Profile({ name, username, avatar, banner, bio }: ProfileProps) {
  const t = useTranslations('botLookPage');
  return (
    <div className='discord-view flex justify-center rounded-xl border bg-discord-chat p-4'>
      <div className='profile standalone'>
        <div className='profile-header'>
          <div className='profile-banner' style={banner ? { backgroundImage: `url('${banner}')` } : undefined} />
          <div className='profile-avatar'>
            {/* eslint-disable-next-line @next/next/no-img-element -- Discord's pictures and uploads, which Next can't resize */}
            <img src={avatar} alt='' className='rounded-full object-cover' />
          </div>
        </div>
        <div className='profile-body'>
          <div className='profile-names app'>
            <div className='profile-name-row'>
              <div className='profile-name'>
                {name}{' '}
                <span className='profile-app'>
                  <Check aria-hidden />
                  <span>{t('app')}</span>
                </span>
              </div>
            </div>
            <div className='profile-tag'>{username}</div>
          </div>
          {bio && (
            <section className='profile-section'>
              <div className='profile-bio'>{bio}</div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export function BotLookPage({ server, look }: { server: ServerAnswer; look: BotLookAnswer }) {
  const t = useTranslations();
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const { settings, change, answer, bar } = useDraft({
    loaded: look,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft, { version }) => saveBotLook(server.id, { settings: draft, version }),
  });
  const set = (changes: Partial<BotLookSettings>) => change((before) => ({ ...before, ...changes }));
  const uploadsOf = useUploads({ serverId: server.id, maxSize: answer.limits.picture, onUploaded: (part, upload) => set({ [part]: { upload } }) });
  const uploads = uploadsOf([]);

  /** Where the picture worn is, as it would be once saved. */
  const pictureOf = (part: Part) => {
    const choice = settings[part];
    if (typeof choice === 'object') return uploads.urlOf(choice.upload);
    return choice === 'own' ? answer.pictures[part] : answer.global[part];
  };
  const picture = (part: Part) => (
    <PictureControl
      part={part}
      url={pictureOf(part)}
      choice={settings[part]}
      isUploading={uploads.uploading.has(part)}
      onUpload={(file) => uploads.upload(part, file)}
      onGlobal={() => set({ [part]: 'global' })}
    />
  );

  return (
    <>
      <PageHeader title={t('guides.bot-look.title')} />
      <Layout
        idOf={idOf}
        avatar={picture('avatar')}
        banner={picture('banner')}
        nickname={
          <Input
            id={idOf('nickname')}
            value={settings.nickname ?? ''}
            maxLength={answer.limits.nickname}
            placeholder={answer.global.name}
            disabled={!answer.canChangeNickname}
            className={SELECT_WIDTH}
            onChange={(event) => set({ nickname: event.target.value || null })}
          />
        }
        warning={
          !answer.canChangeNickname && (
            <p role='status' className='flex gap-2 text-sm text-muted-foreground'>
              <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
              <span className='min-w-0'>{t('botLookPage.nickname.permission')}</span>
            </p>
          )
        }
        bio={
          <Textarea
            id={idOf('bio')}
            value={settings.bio ?? ''}
            maxLength={answer.limits.bio}
            placeholder={answer.global.bio ?? undefined}
            onChange={(event) => set({ bio: event.target.value || null })}
          />
        }
        preview={
          <Profile
            name={settings.nickname?.trim() || answer.global.name}
            username={answer.global.username}
            avatar={pictureOf('avatar') ?? answer.global.avatar}
            banner={pictureOf('banner')}
            bio={settings.bio?.trim() || answer.global.bio}
          />
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** A picture's controls while the look loads. */
const PictureSkeleton = ({ part }: { part: Part }) => (
  <div className='flex flex-wrap items-center gap-2'>
    <Skeleton className={cn('shrink-0', THUMBNAIL[part])} />
    <Skeleton className='h-8 w-24 rounded-lg' />
  </div>
);

/** The page while it loads: the same texts, with skeletons of the controls and the profile. */
export function BotLookSkeleton() {
  const t = useTranslations('guides.bot-look');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        avatar={<PictureSkeleton part='avatar' />}
        banner={<PictureSkeleton part='banner' />}
        nickname={<Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />}
        bio={<Skeleton className='h-16 w-full rounded-lg' />}
        preview={<Skeleton className='h-72 w-full rounded-xl' />}
      />
    </div>
  );
}
