import { AdminServerSkeleton } from '@/components/admin/server-page';
import { AdminServersSkeleton } from '@/components/admin/servers-page';
import { AppSidebarSkeleton } from '@/components/app-sidebar';
import { OverviewSkeleton } from '@/components/dashboard-skeletons';
import { BirthdaysSkeleton } from '@/components/birthdays-page';
import { BotLookSkeleton } from '@/components/bot-look-page';
import { CountingSkeleton } from '@/components/counting-page';
import { CustomMessagesSkeleton } from '@/components/custom-messages/list-page';
import { CustomMessageSkeleton } from '@/components/custom-messages/message-page';
import { LevelingMessagesSkeleton } from '@/components/leveling-messages-page';
import { LevelingSkeleton } from '@/components/leveling-page';
import { LogsSkeleton } from '@/components/logs-page';
import { GiveawaySkeleton } from '@/components/giveaways/giveaway-page';
import { GiveawaysSkeleton } from '@/components/giveaways/list-page';
import { RoleMenuSkeleton } from '@/components/role-menus/menu-page';
import { RoleMenusSkeleton } from '@/components/role-menus/list-page';
import { RoleToolsSkeleton } from '@/components/role-tools-page';
import { StarboardSkeleton } from '@/components/starboard-page';
import { SuggestionsSkeleton } from '@/components/suggestions-page';
import { SuggestionSkeleton } from '@/components/suggestions/suggestion-page';
import { StickySkeleton } from '@/components/sticky-page';
import { SocialAlertSkeleton } from '@/components/social-alerts/alert-page';
import { SocialAlertsSkeleton } from '@/components/social-alerts/list-page';
import { StatsChannelsSkeleton } from '@/components/stats-channels-page';
import { TempVoiceSkeleton } from '@/components/temporary-voice-page';
import { TicketPanelsSkeleton } from '@/components/tickets/list-page';
import { TicketPanelSkeleton } from '@/components/tickets/panel-page';
import { TicketTypeSkeleton } from '@/components/tickets/type-page';
import { AwaySkeleton } from '@/components/me/away-page';
import { BirthdaySkeleton } from '@/components/me/birthday-page';
import { FriendCodesSkeleton } from '@/components/me/friend-codes-page';
import { MeOverviewSkeleton } from '@/components/me/overview';
import { PrivacySkeleton } from '@/components/me/privacy-page';
import { ReminderSkeleton } from '@/components/me/reminder-page';
import { RemindersSkeleton } from '@/components/me/reminders-page';
import { ByPage, ByPlace } from '@/components/by-page';
import { CONTENT_ID } from '@/components/skip-link';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { WelcomeSkeleton } from '@/components/welcome-page';
import { TagsSkeleton } from '@/components/tags/list-page';
import { TagSkeleton } from '@/components/tags/tag-page';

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
        <ByPage pages={{ '': <AdminServersSkeleton /> }} fallback={<AdminServerSkeleton />} />
      </SidebarInset>
    </SidebarProvider>
  );
}

/** A server's page before its sidebar is there, with the coming page's own skeleton. Or their own settings, which are in the same place. */
export const ServerSkeleton = () => <ByPlace server={<ServerPageSkeleton />} me={<MeSkeleton />} admin={<AdminSkeleton />} />;

function ServerPageSkeleton() {
  return (
    <SidebarProvider>
      <AppSidebarSkeleton />
      <SidebarInset id={CONTENT_ID} tabIndex={-1} className='min-w-0 outline-none'>
        <ByPage
          pages={{
            welcome: <WelcomeSkeleton kind='welcome' />,
            farewell: <WelcomeSkeleton kind='leave' />,
            leveling: <LevelingSkeleton />,
            'leveling/*': <LevelingMessagesSkeleton />,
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
            suggestions: <SuggestionsSkeleton />,
            'suggestions/*': <SuggestionSkeleton />,
            'temporary-voice': <TempVoiceSkeleton />,
            'stats-channels': <StatsChannelsSkeleton />,
            tickets: <TicketPanelsSkeleton />,
            'tickets/*': <TicketPanelSkeleton />,
            'tickets/*/*': <TicketTypeSkeleton />,
          }}
          fallback={<OverviewSkeleton />}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}
