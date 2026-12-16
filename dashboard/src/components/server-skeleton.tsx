import { AppSidebarSkeleton } from '@/components/app-sidebar';
import { OverviewSkeleton } from '@/components/dashboard-skeletons';
import { BirthdaysSkeleton } from '@/components/birthdays-page';
import { ByPage } from '@/components/by-page';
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
import { StarboardSkeleton } from '@/components/starboard-page';
import { SuggestionsSkeleton } from '@/components/suggestions-page';
import { StickySkeleton } from '@/components/sticky-page';
import { TempVoiceSkeleton } from '@/components/temporary-voice-page';
import { TicketPanelsSkeleton } from '@/components/tickets/list-page';
import { TicketPanelSkeleton } from '@/components/tickets/panel-page';
import { TicketTypeSkeleton } from '@/components/tickets/type-page';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { WelcomeSkeleton } from '@/components/welcome-page';

/** A server's page before its sidebar is there, with the coming page's own skeleton. */
export function ServerSkeleton() {
  return (
    <SidebarProvider>
      <AppSidebarSkeleton />
      <SidebarInset className='min-w-0'>
        <ByPage
          pages={{
            welcome: <WelcomeSkeleton kind='welcome' />,
            farewell: <WelcomeSkeleton kind='leave' />,
            leveling: <LevelingSkeleton />,
            'leveling/*': <LevelingMessagesSkeleton />,
            birthdays: <BirthdaysSkeleton />,
            counting: <CountingSkeleton />,
            'custom-messages': <CustomMessagesSkeleton />,
            'custom-messages/*': <CustomMessageSkeleton />,
            giveaways: <GiveawaysSkeleton />,
            'giveaways/*': <GiveawaySkeleton />,
            'role-menus': <RoleMenusSkeleton />,
            'role-menus/*': <RoleMenuSkeleton />,
            logs: <LogsSkeleton />,
            starboard: <StarboardSkeleton />,
            'sticky-messages': <StickySkeleton />,
            suggestions: <SuggestionsSkeleton />,
            'temporary-voice': <TempVoiceSkeleton />,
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
