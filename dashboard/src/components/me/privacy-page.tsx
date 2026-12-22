'use client';

import type { MeAnswer } from 'bot/api';
import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { deleteMyData, saveWebsite } from '@/app/dashboard/me/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { DeleteItem } from '@/components/settings/delete-item';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { ME_PATH, mePath } from '@/lib/pages';

interface LayoutProps {
  idOf: (key: string) => string;
  hidden: React.ReactNode;
  download: React.ReactNode;
  remove: React.ReactNode;
}

function Layout({ idOf, hidden, download, remove }: LayoutProps) {
  const t = useTranslations('me.privacy');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.website')}>
        <Setting id={idOf('hidden')} label={t('hidden.label')} hint={t('hidden.hint')}>
          {hidden}
        </Setting>
      </Section>
      <Section
        title={t('sections.data')}
        hint={t.rich('dataHint', {
          policy: (chunks) => (
            <a href='/privacy' className='underline underline-offset-4 hover:text-foreground'>
              {chunks}
            </a>
          ),
        })}
      >
        <Setting id={idOf('download')} label={t('download.label')} hint={t('download.hint')} wide>
          {download}
        </Setting>
        <Setting id={idOf('delete')} label={t('delete.label')} hint={t('delete.hint')} wide>
          {remove}
        </Setting>
      </Section>
    </div>
  );
}

export function PrivacyPage({ me }: { me: MeAnswer }) {
  const t = useTranslations('me.privacy');
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const { settings, change, bar } = useDraft({
    loaded: me,
    settingsOf: (loaded) => ({ hidden: loaded.hiddenOnWebsite }),
    problemOf: () => null,
    save: ({ hidden }) => saveWebsite(hidden),
  });

  return (
    <>
      <PageHeader title={t('title')} />
      <Layout
        idOf={idOf}
        hidden={<Switch id={idOf('hidden')} checked={settings.hidden} onCheckedChange={(hidden) => change(() => ({ hidden }))} />}
        download={
          <Button id={idOf('download')} variant='outline' asChild>
            <a href={mePath('data')} download>
              <Download />
              {t('download.button')}
            </a>
          </Button>
        }
        remove={
          <DeleteItem
            id={idOf('delete')}
            texts={{
              button: t('delete.button'),
              title: t('delete.title'),
              hint: t('delete.confirmHint'),
              confirm: t('delete.confirm'),
              cancel: t('delete.cancel'),
              done: t('delete.done'),
            }}
            listPath={ME_PATH}
            onDelete={deleteMyData}
          />
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function PrivacySkeleton() {
  const t = useTranslations('me.privacy');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        hidden={<SwitchSkeleton />}
        // As wide as the buttons in this language
        download={
          <Skeleton className='shrink-0 rounded-lg'>
            <Button variant='outline' tabIndex={-1} aria-hidden className='invisible'>
              <Download />
              {t('download.button')}
            </Button>
          </Skeleton>
        }
        remove={
          <Skeleton className='shrink-0 rounded-lg'>
            <Button variant='destructive' tabIndex={-1} aria-hidden className='invisible'>
              <Download />
              {t('delete.button')}
            </Button>
          </Skeleton>
        }
      />
    </div>
  );
}
