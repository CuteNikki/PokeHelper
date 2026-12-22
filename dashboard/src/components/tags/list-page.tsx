'use client';

import type { ServerAnswer, TagsAnswer, TagSummary } from 'bot/api';
import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { PageHeader } from '@/components/page-header';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { Section, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { NewTagDialog } from '@/components/tags/new-tag-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useFeatureSwitch } from '@/hooks/use-feature-switch';
import { serverPath } from '@/lib/pages';

function Layout({ id, toggle, action, children }: { id?: string; toggle: React.ReactNode; action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('tagsPage');
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('general')}>
        <Setting id={id} label={t('enabled.label')} hint={t('enabled.hint')}>
          {toggle}
        </Setting>
      </Section>
      <Section title={t('list.title')} hint={t('list.hint')} action={action}>
        {children}
      </Section>
    </div>
  );
}

/** Turns all tags on or off right away, like the switch on the overview. */
function TagsSwitch({ id, serverId, enabled }: { id: string; serverId: string; enabled: boolean }) {
  const { isEnabled, isSwitching, turn } = useFeatureSwitch(serverId, 'tags', enabled);
  return <Switch id={id} aria-busy={isSwitching} checked={isEnabled} onCheckedChange={(next) => !isSwitching && turn(next)} />;
}

function TagRow({ server, tag }: { server: ServerAnswer; tag: TagSummary }) {
  const t = useTranslations('tagsPage.list');
  return (
    <ItemRow
      href={serverPath(server.id, `tags/${tag.id}`)}
      icon={Tag}
      name={tag.name}
      hint={tag.hasCommand ? t(tag.isText ? 'textCommand' : 'builtCommand', { name: tag.name }) : t(tag.isText ? 'text' : 'built')}
    />
  );
}

interface TagsPageProps {
  server: ServerAnswer;
  tags: TagsAnswer;
  /** Whether the dialog for a new one is open from the start. */
  startNew?: boolean;
}

export function TagsPage({ server, tags: { enabled, tags, limits }, startNew }: TagsPageProps) {
  const t = useTranslations();
  const id = useId();
  return (
    <>
      <PageHeader title={t('guides.tags.title')} />
      <Layout
        id={id}
        toggle={<TagsSwitch id={id} serverId={server.id} enabled={enabled} />}
        action={<NewTagDialog server={server} limits={limits} isFull={tags.length >= limits.tags} startOpen={startNew} />}
      >
        <ItemList count={tags.length} max={limits.tags} none={t('tagsPage.list.none')}>
          {tags.map((tag) => (
            <TagRow key={tag.id} server={server} tag={tag} />
          ))}
        </ItemList>
      </Layout>
    </>
  );
}

export function TagsSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.tags.title')} />
      <Layout toggle={<SwitchSkeleton />} action={<Skeleton className='h-8 w-24 shrink-0 rounded-lg' />}>
        <ItemListSkeleton hasState={false} />
      </Layout>
    </div>
  );
}
