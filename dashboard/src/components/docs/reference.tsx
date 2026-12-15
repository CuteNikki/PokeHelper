import { useLocale, useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';

import { InlineProse } from '@/components/site/prose';
import { type BotCommand, commandId, type Described, type MenuCommand, referenceIn } from '@/lib/reference';

/** Names with what they are, like a feature's settings. */
export function Definitions({ entries, code = false }: { entries: Described[]; code?: boolean }) {
  return (
    <dl className='mt-6 divide-y overflow-hidden rounded-2xl border'>
      {entries.map(({ label, description }, index) => (
        <div key={index} className='grid gap-x-6 gap-y-1 px-4 py-3 text-sm leading-6 sm:grid-cols-[2fr_3fr]'>
          <dt className={code ? 'font-mono text-foreground' : 'font-medium text-foreground'}>{label}</dt>
          <dd>
            <InlineProse text={description} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Options({ options }: { options: BotCommand['options'] }) {
  const t = useTranslations('docs');
  if (options.length === 0) return null;
  return (
    <dl className='mt-2 grid gap-1'>
      {options.map(({ name, description, required }) => (
        <div key={name} className='gap-2 sm:flex'>
          <dt className='shrink-0 font-mono text-xs leading-6 text-foreground'>
            {name}
            {!required && <span className='font-sans text-muted-foreground'> {t('optional')}</span>}
          </dt>
          <dd className='text-muted-foreground'>{description}</dd>
        </div>
      ))}
    </dl>
  );
}

/** More subcommands than this are folded up, like the many actions. */
const MANY = 12;

/** A command as it's typed, or the way to it through Discord's menus. */
function Usage({ command: { kind, name } }: { command: BotCommand }) {
  const t = useTranslations('docs');
  if (kind === 'slash') return <span className='font-mono font-semibold text-foreground'>/{name}</span>;
  const steps = [t(`targets.${kind}`), 'Apps', name];
  return (
    <span className='flex flex-wrap items-center gap-x-1.5 font-semibold text-foreground'>
      {steps.map((step, index) => (
        <Fragment key={step}>
          {index > 0 && <ChevronRight aria-label={t('then')} className='size-4 text-muted-foreground' />}
          {step}
        </Fragment>
      ))}
    </span>
  );
}

function Command({ command, linked }: { command: BotCommand; linked: boolean }) {
  const t = useTranslations('docs');
  const { id, kind, name, description, permissions, everywhere, options, subcommands } = command;
  const list = (
    <ul className='mt-3 grid gap-3 border-l pl-4'>
      {subcommands.map((subcommand) => (
        <li key={subcommand.name}>
          <p className='font-mono text-foreground'>
            /{name} {subcommand.name}
          </p>
          <p>{subcommand.description}</p>
          <Options options={subcommand.options} />
        </li>
      ))}
    </ul>
  );
  return (
    <li id={linked ? commandId(command) : undefined} className='scroll-mt-24 p-4 text-sm leading-6 target:bg-primary/5 dark:target:bg-ring/10'>
      <p className='flex flex-wrap items-center gap-x-3 gap-y-1'>
        <Usage command={command} />
        {permissions && <span className='rounded-full bg-muted px-2 text-xs leading-5 text-muted-foreground'>{permissions}</span>}
        {everywhere && <span className='rounded-full bg-primary/10 px-2 text-xs leading-5 text-primary dark:bg-ring/15 dark:text-ring'>{t('anywhere')}</span>}
      </p>
      <p className='mt-1'>{kind === 'slash' ? description : t(`menus.${id as MenuCommand}`)}</p>
      <Options options={options} />
      {subcommands.length > MANY ? (
        <details className='mt-2'>
          <summary className='w-fit cursor-pointer font-medium text-foreground'>{t('all', { count: subcommands.length })}</summary>
          {list}
        </details>
      ) : (
        subcommands.length > 0 && list
      )}
    </li>
  );
}

/** A category's commands, or only some of them, by their names in English. */
export function Commands({ category, names, linked = false }: { category: string; names?: string[]; linked?: boolean }) {
  const commands = referenceIn(useLocale()).commands.filter((command) => command.category === category && (!names || names.includes(command.id)));
  return (
    <ul className='mt-6 divide-y overflow-hidden rounded-2xl border'>
      {commands.map((command) => (
        <Command key={commandId(command)} command={command} linked={linked} />
      ))}
    </ul>
  );
}
