'use client';

import { cn } from 'cn';
import { ChevronDown, Eye, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { usePicks } from '@/components/picks-provider';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { FEATURES, guideOf, type GuideSlug } from '@/lib/docs';
import { PICKABLE, PRESETS } from '@/lib/picks';

const GROUPS = FEATURES.map(({ label, guides }) => ({ label, guides: guides.filter(({ feature }) => feature) })).filter(({ guides }) => guides.length > 0);

interface PlannerProps {
  /** What each feature looks like, or none for the few without a picture. */
  previews: Partial<Record<GuideSlug, React.ReactNode>>;
}

/** What a feature looks like, or how it's set up for the few without a picture. */
function Preview({ slug, previews, className }: PlannerProps & { slug: GuideSlug; className?: string }) {
  const t = useTranslations();
  const { icon: Icon } = guideOf(slug);
  return (
    <div className={cn('overflow-y-auto', className)}>
      {previews[slug] ?? (
        <div className='grid h-full min-h-40 content-center justify-items-center gap-3 bg-muted/50 p-6 text-center text-sm text-pretty text-muted-foreground'>
          <Icon className='size-8 text-primary dark:text-ring' />
          {t(`guides.${slug}.about`)}
        </div>
      )}
    </div>
  );
}

/** Puts together what a server needs: features to turn on with what they look like, and the list of them, which the dashboard shows later. */
export function Planner({ previews }: PlannerProps) {
  const t = useTranslations();
  const tPlanner = useTranslations('designs.planner');
  const { picks, setPicks } = usePicks();
  const [shown, setShown] = useState<GuideSlug>('welcome');
  /** The one that's open below its row, where there's no room for the preview beside the list. */
  const [open, setOpen] = useState<GuideSlug>();

  const toggle = (slug: GuideSlug, isOn: boolean) => {
    setPicks(isOn ? [...picks, slug] : picks.filter((other) => other !== slug));
    if (isOn) setShown(slug);
  };
  const nameOf = (slug: GuideSlug) => t(`guides.${slug}.title`);
  const isPreset = (slugs: readonly GuideSlug[]) => slugs.length === picks.length && slugs.every((slug) => picks.includes(slug));

  return (
    <div className='grid grid-cols-1 items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_26rem]'>
      <div className='grid grid-cols-1 gap-8'>
        <div role='group' aria-labelledby='presets'>
          <p id='presets' className='text-sm font-medium text-muted-foreground'>
            {tPlanner('presets.label')}
          </p>
          <div className='mt-2.5 flex flex-wrap gap-2'>
            {PRESETS.map(({ key, slugs }) => (
              <Button
                key={key}
                variant='outline'
                size='lg'
                aria-pressed={isPreset(slugs)}
                onClick={() => {
                  setPicks([...slugs]);
                  setShown(slugs[0]);
                }}
                className='px-3.5 aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-primary dark:aria-pressed:border-ring dark:aria-pressed:bg-ring/10 dark:aria-pressed:text-ring'
              >
                {tPlanner(`presets.${key}`)}
              </Button>
            ))}
          </div>
        </div>

        {GROUPS.map(({ label, guides }) => (
          <section key={label}>
            <h2 className='text-lg font-semibold'>{t(`docs.groups.${label}`)}</h2>
            <ul className='mt-3 grid grid-cols-1 divide-y overflow-hidden rounded-xl border bg-card'>
              {guides.map(({ slug, icon: Icon }) => {
                const isPicked = picks.includes(slug);
                const isOpen = open === slug;
                return (
                  <li key={slug}>
                    <div
                      className={cn(
                        'flex items-center gap-3 pr-4 transition-colors has-[[data-show]:hover]:bg-muted/60',
                        shown === slug && 'lg:bg-primary/5 lg:has-[[data-show]:hover]:bg-primary/5 dark:lg:bg-ring/10',
                      )}
                    >
                      {/* Shows what it looks like: beside the list, or below the row on small screens */}
                      <button
                        type='button'
                        data-show
                        aria-pressed={shown === slug}
                        onClick={() => {
                          setShown(slug);
                          setOpen(isOpen ? undefined : slug);
                        }}
                        className='flex min-w-0 flex-1 items-center gap-4 py-3.5 pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
                      >
                        <Icon className={cn('size-5 shrink-0 transition-colors', isPicked ? 'text-primary dark:text-ring' : 'text-muted-foreground')} />
                        <span className='min-w-0 flex-1'>
                          <span className='block font-medium'>{nameOf(slug)}</span>
                          <span className='block text-sm text-pretty text-muted-foreground'>{t(`guides.${slug}.about`)}</span>
                        </span>
                        <Eye className={cn('size-4 shrink-0 text-primary max-lg:hidden dark:text-ring', shown !== slug && 'invisible')} />
                        <ChevronDown
                          className={cn(
                            'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none lg:hidden',
                            isOpen && 'rotate-180',
                          )}
                        />
                      </button>
                      <Switch aria-label={tPlanner('pick', { name: nameOf(slug) })} checked={isPicked} onCheckedChange={(isOn) => toggle(slug, isOn)} />
                    </div>
                    {isOpen && <Preview slug={slug} previews={previews} className='border-t lg:hidden' />}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className='grid grid-cols-1 gap-4 max-lg:sticky max-lg:bottom-4 max-lg:z-10 lg:sticky lg:top-20'>
        <section aria-label={tPlanner('preview.label')} className='overflow-hidden rounded-xl border bg-card max-lg:hidden'>
          <p className='flex items-baseline justify-between gap-4 border-b px-4 py-3'>
            <span className='truncate font-medium'>{nameOf(shown)}</span>
            <span className='shrink-0 text-sm text-muted-foreground'>{tPlanner('preview.label')}</span>
          </p>
          {/* Always the same height, so the list below stays in its place */}
          <Preview key={shown} slug={shown} previews={previews} className='h-[clamp(14rem,100svh-39.5rem,26rem)] animate-fade motion-reduce:animate-none' />
        </section>

        <section aria-label={tPlanner('list.title')} className='rounded-xl border bg-card p-4 max-lg:shadow-xl lg:p-5'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <h2>
              <span className='block text-lg leading-tight font-semibold'>{tPlanner('list.title')}</span>
              <span role='status' className='block text-sm text-muted-foreground'>
                {tPlanner('list.count', { count: picks.length })}
              </span>
            </h2>
            <Button variant='ghost' onClick={() => setPicks([])} className={cn('max-lg:hidden', picks.length === 0 && 'invisible')}>
              {tPlanner('list.clear')}
            </Button>
            <Button asChild className='h-11 px-5 text-base max-lg:grow lg:hidden'>
              <a href='/invite'>{t('common.addToDiscord')}</a>
            </Button>
          </div>
          {/* Room for a list of a usual length, which scrolls when it's longer */}
          <div className='mt-3 h-26 overflow-y-auto max-lg:hidden'>
            {picks.length === 0 ? (
              <p className='text-sm text-muted-foreground'>{tPlanner('list.empty')}</p>
            ) : (
              <ul className='flex flex-wrap gap-1.5'>
                {PICKABLE.filter(({ slug }) => picks.includes(slug)).map(({ slug }) => (
                  <li key={slug} className='flex animate-fade items-center rounded-lg bg-muted text-sm motion-reduce:animate-none'>
                    <span className='py-1 pl-2.5'>{nameOf(slug)}</span>
                    <button
                      type='button'
                      aria-label={tPlanner('list.remove', { name: nameOf(slug) })}
                      onClick={() => toggle(slug, false)}
                      className='grid size-7 place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
                    >
                      <X className='size-3.5' />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button asChild className='mt-4 h-11 w-full text-base max-lg:hidden'>
            <a href='/invite'>{t('common.addToDiscord')}</a>
          </Button>
          <p className='mt-3 text-xs text-pretty text-muted-foreground max-lg:hidden'>{tPlanner('list.hint')}</p>
        </section>
      </div>
    </div>
  );
}
