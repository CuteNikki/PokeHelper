'use client';

import dynamic from 'next/dynamic';

import { AppSidebarSkeleton } from '@/components/app-sidebar';
import { ByPage, ByPlace } from '@/components/by-page';
import { CONTENT_ID } from '@/components/skip-link';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

/*
 * Each loads only once it's shown. This is there for every page of the dashboard, so importing them normally would make each page load all others.
 */
const ActivitySkeleton = dynamic(() => import('@/components/activity/activity-page').then((page) => page.ActivitySkeleton));
const AdminServerSkeleton = dynamic(() => import('@/components/admin/server-page').then((page) => page.AdminServerSkeleton));
const AdminServersSkeleton = dynamic(() => import('@/components/admin/servers-page').then((page) => page.AdminServersSkeleton));
const BirthdaysSkeleton = dynamic(() => import('@/components/birthdays-page').then((page) => page.BirthdaysSkeleton));
const BlacklistEntrySkeleton = dynamic(() => import('@/components/blacklist/entry-page').then((page) => page.BlacklistEntrySkeleton));
const BlacklistSkeleton = dynamic(() => import('@/components/blacklist/list').then((page) => page.BlacklistSkeleton));
const BotLookSkeleton = dynamic(() => import('@/components/bot-look-page').then((page) => page.BotLookSkeleton));
const CaseListSkeleton = dynamic(() => import('@/components/cases/list').then((page) => page.CaseListSkeleton));
const CaseSkeleton = dynamic(() => import('@/components/cases/case-page').then((page) => page.CaseSkeleton));
const CommandsSkeleton = dynamic(() => import('@/components/commands/list').then((page) => page.CommandsSkeleton));
const CommandSkeleton = dynamic(() => import('@/components/commands/command-page').then((page) => page.CommandSkeleton));
const HistorySkeleton = dynamic(() => import('@/components/history/history-page').then((page) => page.HistorySkeleton));
const InsightsSkeleton = dynamic(() => import('@/components/insights/insights-page').then((page) => page.InsightsSkeleton));
const CountingSkeleton = dynamic(() => import('@/components/counting-page').then((page) => page.CountingSkeleton));
const CustomMessagesSkeleton = dynamic(() => import('@/components/custom-messages/list-page').then((page) => page.CustomMessagesSkeleton));
const CustomMessageSkeleton = dynamic(() => import('@/components/custom-messages/message-page').then((page) => page.CustomMessageSkeleton));
const GiveawaySkeleton = dynamic(() => import('@/components/giveaways/giveaway-page').then((page) => page.GiveawaySkeleton));
const AdminFeedbackItemSkeleton = dynamic(() => import('@/components/feedback/admin-item').then((page) => page.AdminFeedbackItemSkeleton));
const AdminFeedbackSkeleton = dynamic(() => import('@/components/feedback/admin-list').then((page) => page.AdminFeedbackSkeleton));
const MyFeedbackItemSkeleton = dynamic(() => import('@/components/feedback/my-item').then((page) => page.MyFeedbackItemSkeleton));
const MyFeedbackSkeleton = dynamic(() => import('@/components/feedback/my-list').then((page) => page.MyFeedbackSkeleton));
const GiveawaysSkeleton = dynamic(() => import('@/components/giveaways/list-page').then((page) => page.GiveawaysSkeleton));
const LevelingMessagesSkeleton = dynamic(() => import('@/components/leveling-messages-page').then((page) => page.LevelingMessagesSkeleton));
const LevelingSkeleton = dynamic(() => import('@/components/leveling-page').then((page) => page.LevelingSkeleton));
const LogsSkeleton = dynamic(() => import('@/components/logs-page').then((page) => page.LogsSkeleton));
const AwaySkeleton = dynamic(() => import('@/components/me/away-page').then((page) => page.AwaySkeleton));
const BirthdaySkeleton = dynamic(() => import('@/components/me/birthday-page').then((page) => page.BirthdaySkeleton));
const FriendCodesSkeleton = dynamic(() => import('@/components/me/friend-codes-page').then((page) => page.FriendCodesSkeleton));
const MemberActivitySkeleton = dynamic(() => import('@/components/activity/member-page').then((page) => page.MemberActivitySkeleton));
const MeOverviewSkeleton = dynamic(() => import('@/components/me/overview').then((page) => page.MeOverviewSkeleton));
const PrivacySkeleton = dynamic(() => import('@/components/me/privacy-page').then((page) => page.PrivacySkeleton));
const ReminderSkeleton = dynamic(() => import('@/components/me/reminder-page').then((page) => page.ReminderSkeleton));
const RemindersSkeleton = dynamic(() => import('@/components/me/reminders-page').then((page) => page.RemindersSkeleton));
const RoleMenusSkeleton = dynamic(() => import('@/components/role-menus/list-page').then((page) => page.RoleMenusSkeleton));
const RoleMenuSkeleton = dynamic(() => import('@/components/role-menus/menu-page').then((page) => page.RoleMenuSkeleton));
const RoleToolsSkeleton = dynamic(() => import('@/components/role-tools-page').then((page) => page.RoleToolsSkeleton));
const RoundSkeleton = dynamic(() => import('@/components/rounds/round-page').then((page) => page.RoundSkeleton));
const RoundsSkeleton = dynamic(() => import('@/components/rounds/list-page').then((page) => page.RoundsSkeleton));
const SocialAlertSkeleton = dynamic(() => import('@/components/social-alerts/alert-page').then((page) => page.SocialAlertSkeleton));
const SocialAlertsSkeleton = dynamic(() => import('@/components/social-alerts/list-page').then((page) => page.SocialAlertsSkeleton));
const StarboardSkeleton = dynamic(() => import('@/components/starboard-page').then((page) => page.StarboardSkeleton));
const StatsChannelsSkeleton = dynamic(() => import('@/components/stats-channels-page').then((page) => page.StatsChannelsSkeleton));
const StickySkeleton = dynamic(() => import('@/components/sticky-page').then((page) => page.StickySkeleton));
const ModmailSkeleton = dynamic(() => import('@/components/modmail-page').then((page) => page.ModmailSkeleton));
const SuggestionsSkeleton = dynamic(() => import('@/components/suggestions-page').then((page) => page.SuggestionsSkeleton));
const SuggestionSkeleton = dynamic(() => import('@/components/suggestions/suggestion-page').then((page) => page.SuggestionSkeleton));
const TagsSkeleton = dynamic(() => import('@/components/tags/list-page').then((page) => page.TagsSkeleton));
const TagSkeleton = dynamic(() => import('@/components/tags/tag-page').then((page) => page.TagSkeleton));
const TempVoiceSkeleton = dynamic(() => import('@/components/temporary-voice-page').then((page) => page.TempVoiceSkeleton));
const TicketPanelsSkeleton = dynamic(() => import('@/components/tickets/list-page').then((page) => page.TicketPanelsSkeleton));
const TicketPanelSkeleton = dynamic(() => import('@/components/tickets/panel-page').then((page) => page.TicketPanelSkeleton));
const TicketTypeSkeleton = dynamic(() => import('@/components/tickets/type-page').then((page) => page.TicketTypeSkeleton));
const WelcomeSkeleton = dynamic(() => import('@/components/welcome-page').then((page) => page.WelcomeSkeleton));

/** Their own settings before the sidebar is there, with the coming page's own skeleton. */
function MeSkeleton() {
  return (
    <SidebarProvider>
      <AppSidebarSkeleton place='me' />
      <SidebarInset id={CONTENT_ID} tabIndex={-1} className='min-w-0 outline-none'>
        <ByPage
          pages={{
            reminders: <RemindersSkeleton />,
            'reminders/*': <ReminderSkeleton />,
            birthday: <BirthdaySkeleton />,
            'friend-codes': <FriendCodesSkeleton />,
            away: <AwaySkeleton />,
            privacy: <PrivacySkeleton />,
            feedback: <MyFeedbackSkeleton />,
            'feedback/*': <MyFeedbackItemSkeleton />,
          }}
          fallback={<MeOverviewSkeleton />}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}

/** The developers' pages before the sidebar is there. */
function AdminSkeleton() {
  return (
    <SidebarProvider>
      <AppSidebarSkeleton place='admin' />
      <SidebarInset id={CONTENT_ID} tabIndex={-1} className='min-w-0 outline-none'>
        {/* After /dashboard/admin comes a server's ID, which is a page to ByPage */}
        <ByPage
          pages={{
            '': <AdminServersSkeleton />,
            feedback: <AdminFeedbackSkeleton />,
            'feedback/*': <AdminFeedbackItemSkeleton />,
            blacklist: <BlacklistSkeleton />,
            'blacklist/*': <BlacklistEntrySkeleton />,
          }}
          fallback={<AdminServerSkeleton />}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}

/**
 * A server's page before its sidebar is there, with the coming page's own skeleton. Or their own settings, which are in the same place.
 * The overview's comes from the server, as it's the first one shown and nothing in it needs the browser.
 */
export const ServerSkeleton = ({ overview }: { overview: React.ReactNode }) => (
  <ByPlace server={<ServerPageSkeleton overview={overview} />} me={<MeSkeleton />} admin={<AdminSkeleton />} />
);

function ServerPageSkeleton({ overview }: { overview: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebarSkeleton />
      <SidebarInset id={CONTENT_ID} tabIndex={-1} className='min-w-0 outline-none'>
        <ByPage
          pages={{
            insights: <InsightsSkeleton />,
            history: <HistorySkeleton />,
            commands: <CommandsSkeleton />,
            'commands/*': <CommandSkeleton />,
            cases: <CaseListSkeleton />,
            'cases/*': <CaseSkeleton />,
            welcome: <WelcomeSkeleton kind='welcome' />,
            farewell: <WelcomeSkeleton kind='leave' />,
            leveling: <LevelingSkeleton />,
            'leveling/messages': <LevelingMessagesSkeleton />,
            'leveling/activity': <ActivitySkeleton />,
            'leveling/activity/*': <MemberActivitySkeleton />,
            'leveling/rounds': <RoundsSkeleton />,
            'leveling/rounds/*': <RoundSkeleton />,
            birthdays: <BirthdaysSkeleton />,
            'bot-look': <BotLookSkeleton />,
            counting: <CountingSkeleton />,
            'custom-messages': <CustomMessagesSkeleton />,
            'custom-messages/*': <CustomMessageSkeleton />,
            tags: <TagsSkeleton />,
            'tags/*': <TagSkeleton />,
            giveaways: <GiveawaysSkeleton />,
            'giveaways/*': <GiveawaySkeleton />,
            'role-menus': <RoleMenusSkeleton />,
            'role-menus/*': <RoleMenuSkeleton />,
            'role-tools': <RoleToolsSkeleton />,
            logs: <LogsSkeleton />,
            starboard: <StarboardSkeleton />,
            'sticky-messages': <StickySkeleton />,
            'social-alerts': <SocialAlertsSkeleton />,
            'social-alerts/*': <SocialAlertSkeleton />,
            modmail: <ModmailSkeleton />,
            suggestions: <SuggestionsSkeleton />,
            'suggestions/*': <SuggestionSkeleton />,
            'temporary-voice': <TempVoiceSkeleton />,
            'stats-channels': <StatsChannelsSkeleton />,
            tickets: <TicketPanelsSkeleton />,
            'tickets/*': <TicketPanelSkeleton />,
            'tickets/*/*': <TicketTypeSkeleton />,
          }}
          fallback={overview}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}
