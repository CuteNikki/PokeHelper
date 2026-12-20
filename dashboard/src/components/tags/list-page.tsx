'use client';

import type { ServerAnswer, TagsAnswer, TagSummary } from 'bot/api';
import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/page-header';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { Section } from '@/components/settings/section';
import { NewTagDialog } from '@/components/tags/new-tag-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { serverPath } from '@/lib/pages';

function Layout({ action, children }: { action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('tagsPage.list');
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('title')} hint={t('hint')} action={action}>
        {children}
      </Section>
    </div>
  );
}

function TagRow({ server, tag }: { server: ServerAnswer; tag: TagSummary }) {
  const t = useTranslations('tagsPage.list');
  return <ItemRow href={serverPath(server.id, `tags/${tag.id}`)} icon={Tag} name={tag.name} hint={t(tag.isText ? 'text' : 'built')} />;
}

interface TagsPageProps {
  server: ServerAnswer;
  tags: TagsAnswer;
  /** Whether the dialog for a new one is open from the start. */
  startNew?: boolean;
}

export function TagsPage({ server, tags: { tags, limits }, startNew }: TagsPageProps) {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t('guides.tags.title')} />
      <Layout action={<NewTagDialog server={server} limits={limits} isFull={tags.length >= limits.tags} startOpen={startNew} />}>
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
      <Layout action={<Skeleton className='h-8 w-24 shrink-0 rounded-lg' />}>
        <ItemListSkeleton hasState={false} />
      </Layout>
    </div>
  );
}
