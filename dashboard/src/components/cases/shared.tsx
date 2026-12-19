'use client';

import type { CaseIssue, CasePerson, CaseSummary, CaseType } from 'bot/api';
import { Ban, DoorOpen, type LucideIcon, ShieldCheck, Timer, TimerOff, TriangleAlert } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';

export const CASE_ICONS: Record<CaseType, LucideIcon> = {
  warn: TriangleAlert,
  timeout: Timer,
  untimeout: TimerOff,
  kick: DoorOpen,
  ban: Ban,
  unban: ShieldCheck,
};

/** Whether a timeout or ban is still on, for good or until it runs out, ran out, or was ended early. Other cases are over once they happen. */
export type CaseState = 'running' | 'forGood' | 'ranOut' | 'ended' | null;

export function caseStateOf(modCase: CaseSummary, now: number): CaseState {
  if (modCase.type !== 'timeout' && modCase.type !== 'ban') return null;
  if (modCase.endedAt !== null) return 'ended';
  if (modCase.expiresAt === null) return modCase.type === 'ban' ? 'forGood' : null;
  return modCase.expiresAt > now ? 'running' : 'ranOut';
}

/** A permission as Discord shows it, like Ban Members, for the ones cases need, or spelled out from its code name for any other. */
function usePermissionName() {
  const t = useTranslations('casesPage.permissions');
  type Name = Parameters<typeof t>[0];
  return (permission: string) => (t.has(permission as Name) ? t(permission as Name) : permission.replace(/(?<=[a-z])(?=[A-Z])/g, ' '));
}

/** Why someone can't change a case, in words, with the name of who it's about. */
export function useIssueText() {
  const t = useTranslations('casesPage.issues');
  const permissionName = usePermissionName();
  return (issue: CaseIssue, member: string) =>
    'permission' in issue ? t(issue.kind, { permission: permissionName(issue.permission) }) : t(issue.kind, { member });
}

/** Someone's name, or their ID for those Discord doesn't know anymore. */
export const nameOf = (people: CasePerson[], userId: string) => people.find((person) => person.id === userId)?.name ?? userId;

/** A date and time, the way the case pages show them. */
export function useWhen() {
  const format = useFormatter();
  const timeZone = useTimeZone();
  return (time: number) => format.dateTime(time, { dateStyle: 'medium', timeStyle: 'short', timeZone });
}

/** What the cases pages show to those who can't moderate members, as only they see a server's cases. */
export function NotModerator({ back }: { back?: { href: string; label: string } }) {
  const t = useTranslations('casesPage');
  return (
    <>
      <PageHeader title={t('title')} back={back} />
      <div className={SETTINGS_PAGE}>
        <Section title={t('notModerator.title')}>
          <p className='text-sm text-muted-foreground'>{t('notModerator.text')}</p>
        </Section>
      </div>
    </>
  );
}
