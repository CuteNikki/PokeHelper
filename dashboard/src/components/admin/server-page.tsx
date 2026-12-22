'use client';

import type { AdminChannel, AdminEmoji, AdminInvite, AdminMembersAnswer, AdminRole, AdminServerAnswer, AdminSticker } from 'bot/api';
import { cn } from 'cn';
import { ChartLine, ChevronDown, EyeOff, ExternalLink, Hash, type LucideIcon, Megaphone, MessagesSquare, Radio, Sticker, Volume2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { Members, MembersSkeleton, roleColor } from '@/components/admin/members';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLeaving } from '@/components/unsaved-provider';
import { guideFor } from '@/lib/docs';
import { ADMIN_PATH, adminPath, cardOf, FEATURE_GROUPS } from '@/lib/pages';

const CHANNEL_ICONS: Record<AdminChannel['kind'], LucideIcon> = {
  category: ChevronDown,
  text: Hash,
  announcement: Megaphone,
  voice: Volume2,
  stage: Radio,
  forum: MessagesSquare,
};

/** Wider than a settings page, for the members' table. */
const PAGE = 'mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 md:py-8';
const LIST = 'grid grid-cols-1 divide-y overflow-hidden rounded-xl border';
const STICKERS = 'grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-3';
/** The server's icon and name, with the link to its insights beside them, or under them on a phone. */
const TOP = 'flex flex-wrap items-center gap-4';
const NAME = 'flex min-w-0 flex-1 basis-56 items-center gap-4';
const NONE = 'rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground';

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className='grid grid-cols-1 content-start gap-3 rounded-2xl border p-4 sm:p-6'>
      <div>
        <h2 className='font-heading text-lg font-extrabold'>{title}</h2>
        {hint && <p className='mt-1 text-sm text-muted-foreground'>{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='min-w-0'>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
      <dd className='flex h-6 min-w-0 items-center gap-2 text-sm font-medium'>{children}</dd>
    </div>
  );
}

/** The owner gets a line of their own, as their names and ID don't fit beside the other facts. */
function Owner({ server }: { server: AdminServerAnswer }) {
  const t = useTranslations('admin.server');
  const { owner } = server;
  const username = owner?.name ?? server.ownerName;
  return (
    <div className='col-span-full min-w-0'>
      <dt className='text-xs text-muted-foreground'>{t('owner')}</dt>
      <dd className='mt-1 flex items-center gap-3'>
        {owner ? (
          // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
          <img src={owner.avatar} alt='' className='size-10 shrink-0 rounded-full' />
        ) : (
          <span className='size-10 shrink-0 rounded-full bg-muted' />
        )}
        <span className='grid min-w-0'>
          <span className='truncate text-sm font-medium'>{owner?.globalName ?? username ?? t('unknown')}</span>
          {username && <span className='truncate text-xs text-muted-foreground'>@{username}</span>}
          <span className='truncate text-xs text-muted-foreground tabular-nums'>{server.ownerId}</span>
        </span>
      </dd>
    </div>
  );
}

function Channel({ channel }: { channel: AdminChannel }) {
  const t = useTranslations('admin.server');
  const Icon = CHANNEL_ICONS[channel.kind];
  const isCategory = channel.kind === 'category';
  return (
    <li className={cn('flex items-center gap-2 px-3 py-1.5 text-sm', isCategory ? 'pt-3 text-xs font-semibold text-muted-foreground uppercase' : 'pl-6')}>
      <Icon aria-hidden className='size-4 shrink-0 text-muted-foreground' />
      <span className={cn('min-w-0 truncate', !channel.canView && 'text-muted-foreground')}>{channel.name}</span>
      {!channel.canView && <EyeOff role='img' aria-label={t('hidden')} className='ml-auto size-3.5 shrink-0 text-muted-foreground' />}
    </li>
  );
}

function Role({ role }: { role: AdminRole }) {
  const t = useTranslations('admin.server');
  const format = useFormatter();
  const tags = [role.isAdmin && t('admin'), role.isManaged && t('managed')].filter(Boolean);
  return (
    <li className='flex items-center gap-2 px-3 py-2 text-sm'>
      <span
        aria-hidden
        className='size-3 shrink-0 rounded-full bg-muted-foreground/40 ring-1 ring-foreground/40 ring-inset'
        style={{ backgroundColor: roleColor(role.color) }}
      />
      {/* What it is goes under a name it doesn't fit beside */}
      <span className='flex min-w-0 flex-1 flex-wrap items-center gap-x-2'>
        <span className='max-w-full grow truncate'>{role.name}</span>
        {tags.length > 0 && <span className='text-xs text-muted-foreground'>{tags.join(', ')}</span>}
      </span>
      {role.members !== null && <span className='w-12 shrink-0 text-right text-xs text-muted-foreground tabular-nums'>{format.number(role.members)}</span>}
    </li>
  );
}

function Invite({ invite }: { invite: AdminInvite }) {
  const t = useTranslations('admin.server');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const details = [
    invite.channel && `#${invite.channel}`,
    invite.inviter && t('invitedBy', { name: invite.inviter }),
    invite.maxUses ? t('usesOf', { uses: invite.uses, max: invite.maxUses }) : t('uses', { uses: invite.uses }),
    invite.expiresAt ? t('expires', { time: format.dateTime(invite.expiresAt, { dateStyle: 'medium', timeStyle: 'short', timeZone }) }) : t('neverExpires'),
  ].filter(Boolean);
  return (
    <li className='flex items-center gap-3 p-3'>
      <span className='grid min-w-0 flex-1'>
        <a href={invite.url} target='_blank' rel='noreferrer' className='flex w-fit max-w-full items-center gap-1 text-sm font-medium hover:underline'>
          <span className='truncate'>{invite.url.replace(/^https:\/\//, '')}</span>
          <ExternalLink aria-hidden className='size-3.5 shrink-0 text-muted-foreground' />
        </a>
        <span className='text-xs text-muted-foreground'>{details.join(' · ')}</span>
      </span>
    </li>
  );
}

function Emoji({ emoji }: { emoji: AdminEmoji }) {
  const t = useTranslations('admin.server');
  const name = `:${emoji.name}:`;
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
          <img
            src={emoji.url}
            alt={name}
            tabIndex={0}
            className={cn(
              'size-8 rounded-sm object-contain outline-none focus-visible:ring-2 focus-visible:ring-ring',
              emoji.isLocked && 'opacity-40 grayscale',
            )}
          />
        </TooltipTrigger>
        <TooltipContent>{emoji.isLocked ? t('locked', { name }) : name}</TooltipContent>
      </Tooltip>
    </li>
  );
}

function StickerItem({ sticker }: { sticker: AdminSticker }) {
  return (
    <li className='grid min-w-0 justify-items-center gap-1'>
      {sticker.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Discord's own picture
        <img src={sticker.url} alt='' className='size-20 object-contain' />
      ) : (
        <span className='grid size-20 place-items-center rounded-xl bg-muted'>
          <Sticker aria-hidden className='size-8 text-muted-foreground' />
        </span>
      )}
      <span className='w-full truncate text-center text-xs text-muted-foreground'>{sticker.name}</span>
    </li>
  );
}

/** A link to the server's insights. While the page loads it's there without one. */
function InsightsLink({ serverId }: { serverId?: string }) {
  const t = useTranslations('admin.server');
  const { leaveLink } = useLeaving();
  const content = (
    <>
      <ChartLine />
      {t('insights')}
    </>
  );
  return serverId ? (
    <Button variant='outline' asChild>
      <a href={`${adminPath(serverId)}/insights`} onClick={leaveLink}>
        {content}
      </a>
    </Button>
  ) : (
    <Button variant='outline' disabled>
      {content}
    </Button>
  );
}

/** A permission the way Discord's code names it, like ManageMessages, with spaces between the words. */
const readable = (permission: string) => permission.replace(/(?<=[a-z])(?=[A-Z])/g, ' ');

/** The names of the features a server uses, in the dashboard's order. */
function useFeaturesInUse(features: AdminServerAnswer['features']) {
  const t = useTranslations();
  return FEATURE_GROUPS.flatMap(({ pages }) => pages)
    .filter((page) => features[cardOf(page)].on)
    .map((page) => (page.card ? t(`dashboard.cards.${page.card.name}.title`) : t(`guides.${guideFor(page.feature).slug}.title`)));
}

/** Everything the bot can tell about one of its servers. */
export function AdminServerPage({ server, members }: { server: AdminServerAnswer; members: AdminMembersAnswer }) {
  const t = useTranslations('admin');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const inUse = useFeaturesInUse(server.features);
  const date = (time: number) => format.dateTime(time, { dateStyle: 'medium', timeZone });
  const channels = server.channels.filter((channel) => channel.kind !== 'category').length;

  return (
    <>
      <PageHeader title={server.name} back={{ href: ADMIN_PATH, label: t('servers.title') }} />
      <div className={PAGE}>
        <div className={TOP}>
          <div className={NAME}>
            <ServerIcon name={server.name} icon={server.icon} className='size-16 rounded-2xl text-lg' />
            <div className='grid min-w-0'>
              <p className='truncate font-heading text-2xl font-extrabold'>{server.name}</p>
              <p className='truncate text-sm text-muted-foreground tabular-nums'>{server.id}</p>
            </div>
          </div>
          <InsightsLink serverId={server.id} />
        </div>
        {server.description && <p className='text-sm text-muted-foreground'>{server.description}</p>}

        <Block title={t('server.about')}>
          <dl className='grid grid-cols-2 gap-4 sm:grid-cols-3'>
            <Owner server={server} />
            <Fact label={t('server.members')}>{format.number(server.members)}</Fact>
            <Fact label={t('server.online')}>{server.online === null ? t('server.unknown') : format.number(server.online)}</Fact>
            <Fact label={t('server.bots')}>{server.bots === null ? t('server.unknown') : format.number(server.bots)}</Fact>
            <Fact label={t('server.created')}>{date(server.createdAt)}</Fact>
            <Fact label={t('server.joined')}>{date(server.joinedAt)}</Fact>
            <Fact label={t('server.boosts')}>{t('server.boostsValue', { count: server.boosts, level: server.boostLevel })}</Fact>
            <Fact label={t('server.locale')}>{server.locale}</Fact>
            <Fact label={t('server.channels')}>{format.number(channels)}</Fact>
            <Fact label={t('server.roles')}>{format.number(server.roles.length)}</Fact>
            <Fact label={t('server.emojis')}>{format.number(server.emojis.length)}</Fact>
            <Fact label={t('server.stickers')}>{format.number(server.stickers.length)}</Fact>
          </dl>
        </Block>

        <Block title={t('server.features')}>
          {inUse.length > 0 ? (
            <ul className='flex flex-wrap gap-2'>
              {inUse.map((name) => (
                <li key={name} className='rounded-full border bg-muted/40 px-3 py-1 text-sm'>
                  {name}
                </li>
              ))}
            </ul>
          ) : (
            <p className={NONE}>{t('server.noFeatures')}</p>
          )}
        </Block>

        <Block title={t('server.permissions')} hint={t('server.permissionsHint')}>
          {server.missingPermissions.length > 0 ? (
            <ul className='flex flex-wrap gap-2'>
              {server.missingPermissions.map((permission) => (
                <li key={permission} className='rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-sm'>
                  {readable(permission)}
                </li>
              ))}
            </ul>
          ) : (
            <p className={NONE}>{t('server.allPermissions')}</p>
          )}
        </Block>

        <Block title={t('server.invites')}>
          {server.vanityUrl && (
            <Fact label={t('server.vanity')}>
              <a href={server.vanityUrl} target='_blank' rel='noreferrer' className='truncate hover:underline'>
                {server.vanityUrl.replace(/^https:\/\//, '')}
              </a>
            </Fact>
          )}
          {server.invites === null ? (
            <p className={NONE}>{t('server.invitesHidden')}</p>
          ) : server.invites.length > 0 ? (
            <ul className={LIST}>
              {server.invites.map((invite) => (
                <Invite key={invite.code} invite={invite} />
              ))}
            </ul>
          ) : (
            <p className={NONE}>{t('server.noInvites')}</p>
          )}
        </Block>

        <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
          <Block title={t('server.channels')}>
            <ul className='overflow-hidden rounded-xl border py-1'>
              {server.channels.map((channel) => (
                <Channel key={channel.id} channel={channel} />
              ))}
            </ul>
          </Block>
          <Block title={t('server.roles')} hint={server.roles.some((role) => role.members === null) ? t('server.rolesUncounted') : undefined}>
            <ul className={LIST}>
              {server.roles.map((role) => (
                <Role key={role.id} role={role} />
              ))}
            </ul>
          </Block>
        </div>

        <Block title={t('server.members')}>
          <Members serverId={server.id} first={members} roles={server.roles} />
        </Block>

        <Block title={t('server.emojis')}>
          {server.emojis.length > 0 ? (
            <ul className='flex flex-wrap gap-2'>
              {server.emojis.map((emoji) => (
                <Emoji key={emoji.id} emoji={emoji} />
              ))}
            </ul>
          ) : (
            <p className={NONE}>{t('server.noEmojis')}</p>
          )}
        </Block>

        <Block title={t('server.stickers')}>
          {server.stickers.length > 0 ? (
            <ul className={STICKERS}>
              {server.stickers.map((sticker) => (
                <StickerItem key={sticker.id} sticker={sticker} />
              ))}
            </ul>
          ) : (
            <p className={NONE}>{t('server.noStickers')}</p>
          )}
        </Block>
      </div>
    </>
  );
}

/** How many facts, channels and roles show while it loads. */
const LOADING = { facts: 11, rows: 6, emojis: 12, stickers: 3 };

export function AdminServerSkeleton() {
  const t = useTranslations('admin');
  const rows = (
    <ul className={LIST}>
      {Array.from({ length: LOADING.rows }, (_, index) => (
        <li key={index} className='flex h-9 items-center px-3'>
          <Skeleton className='h-4 w-32' />
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <PageHeader title='' back={{ label: t('servers.title') }} />
      <div className={PAGE}>
        <div className={TOP}>
          <div className={NAME}>
            <Skeleton className='size-16 shrink-0 rounded-2xl' />
            <div className='grid gap-2'>
              <Skeleton className='h-7 w-48' />
              <Skeleton className='h-4 w-36' />
            </div>
          </div>
          <InsightsLink />
        </div>
        <Block title={t('server.about')}>
          <dl className='grid grid-cols-2 gap-4 sm:grid-cols-3'>
            <div className='col-span-full'>
              <Skeleton className='my-0.5 h-3 w-16' />
              <div className='mt-1 flex items-center gap-3'>
                <Skeleton className='size-10 shrink-0 rounded-full' />
                <span className='grid'>
                  <span className='flex h-5 items-center'>
                    <Skeleton className='h-4 w-28' />
                  </span>
                  <span className='flex h-4 items-center'>
                    <Skeleton className='h-3 w-20' />
                  </span>
                  <span className='flex h-4 items-center'>
                    <Skeleton className='h-3 w-36' />
                  </span>
                </span>
              </div>
            </div>
            {Array.from({ length: LOADING.facts }, (_, index) => (
              <div key={index}>
                <Skeleton className='my-0.5 h-3 w-16' />
                <span className='flex h-6 items-center'>
                  <Skeleton className='h-4 w-24' />
                </span>
              </div>
            ))}
          </dl>
        </Block>
        <Block title={t('server.features')}>
          <Skeleton className='h-8 w-full rounded-full' />
        </Block>
        <Block title={t('server.permissions')} hint={t('server.permissionsHint')}>
          <Skeleton className='h-8 w-full rounded-full' />
        </Block>
        <Block title={t('server.invites')}>{rows}</Block>
        <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
          <Block title={t('server.channels')}>{rows}</Block>
          <Block title={t('server.roles')}>{rows}</Block>
        </div>
        <Block title={t('server.members')}>
          <MembersSkeleton />
        </Block>
        <Block title={t('server.emojis')}>
          <div className='flex flex-wrap gap-2'>
            {Array.from({ length: LOADING.emojis }, (_, index) => (
              <Skeleton key={index} className='size-8 rounded-sm' />
            ))}
          </div>
        </Block>
        <Block title={t('server.stickers')}>
          <div className={STICKERS}>
            {Array.from({ length: LOADING.stickers }, (_, index) => (
              <div key={index} className='grid justify-items-center gap-1'>
                <Skeleton className='size-20 rounded-xl' />
                <span className='flex h-4 items-center'>
                  <Skeleton className='h-3 w-14' />
                </span>
              </div>
            ))}
          </div>
        </Block>
      </div>
    </>
  );
}
