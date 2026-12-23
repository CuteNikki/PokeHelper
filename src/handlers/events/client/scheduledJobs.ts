import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { deleteOldDrafts } from 'database/giveaways';

import { runBirthdayJob } from 'utility/birthday/job';
import { runBlacklistJob } from 'utility/blacklist';
import { runClaimJob, runGiveawayJob } from 'utility/giveaways/end';
import { flushPosts } from 'utility/giveaways/sync';
import { runRoundsJob } from 'utility/leveling/reset';
import { flushMessages, runTrackingCleanup } from 'utility/leveling/tracking';
import { runVoiceXpJob } from 'utility/leveling/voice';
import { runTempBanJob } from 'utility/moderation/tempBans';
import { runReminderJob } from 'utility/reminders/job';
import { runProfileThemeJob } from 'utility/profileTheme';
import { ALERT_INTERVAL, runAlertJob } from 'utility/socialAlerts';
import { runStatsJob, STATS_INTERVAL } from 'utility/statsChannels';
import { runStatusSampleJob } from 'utility/statusHistory';
import { forgetOldUnposted } from 'utility/starboard';
import { runHistoryCleanup } from 'utility/history';
import { flushUsage, runUsageCleanup } from 'utility/usage';
import { scheduleJob } from 'utility/scheduler';
import { DAY, MINUTE, SECOND } from 'utility/duration';

/** How often the jobs check what's due. Often enough that birthdays are on time, rarely enough to stay cheap. */
const JOB_INTERVAL = 15 * MINUTE;
/** How often reminders are checked, so they go off at most this late. */
const REMINDER_INTERVAL = 15 * SECOND;
/** How often temporary bans are checked, so they're lifted at most this late. */
const TEMP_BAN_INTERVAL = MINUTE;
/** How often giveaways are checked, so they end at most this late. */
const GIVEAWAY_INTERVAL = 15 * SECOND;
/** How often giveaway posts are updated, like their number of participants, so a busy one isn't edited with every click. */
const GIVEAWAY_POST_INTERVAL = 5 * SECOND;
/** How often the status history is noted: twice a minute, so a run that comes late still notes every minute. */
const STATUS_SAMPLE_INTERVAL = 30 * SECOND;
/** How often the blacklist is loaded again, so a change by another process is known at most this late. */
const BLACKLIST_INTERVAL = MINUTE;
/** How often voice XP is given, each time for a minute in voice. */
const VOICE_XP_INTERVAL = MINUTE;
/** How often the messages that didn't earn XP are saved, at most this much of them lost when the bot stops without saving. */
const MESSAGES_INTERVAL = 5 * SECOND;
/** How often the usage counted is saved, at most this much of it lost when the bot stops without saving. */
const USAGE_INTERVAL = 30 * SECOND;

/** Started once the bot is ready, as the jobs need the guilds, and running right away catches up on what was missed while offline. */
export default new Event({
  name: Events.ClientReady,
  once: true,
  execute(_, client) {
    scheduleJob('blacklist', BLACKLIST_INTERVAL, () => runBlacklistJob(client));
    scheduleJob('birthdays', JOB_INTERVAL, () => runBirthdayJob(client));
    scheduleJob('leveling rounds', JOB_INTERVAL, () => runRoundsJob(client));
    scheduleJob('voice XP', VOICE_XP_INTERVAL, () => runVoiceXpJob(client));
    scheduleJob('leveling messages', MESSAGES_INTERVAL, flushMessages);
    scheduleJob('leveling cleanup', DAY, () => runTrackingCleanup());
    scheduleJob('profile theme', JOB_INTERVAL, () => runProfileThemeJob(client));
    // Often, as reminders are often only minutes away
    scheduleJob('reminders', REMINDER_INTERVAL, () => runReminderJob(client));
    scheduleJob('stats channels', STATS_INTERVAL, () => runStatsJob(client));
    scheduleJob('social alerts', ALERT_INTERVAL, () => runAlertJob(client));
    scheduleJob('temporary bans', TEMP_BAN_INTERVAL, () => runTempBanJob(client));
    scheduleJob('starboard cleanup', DAY, forgetOldUnposted);
    scheduleJob('giveaway posts', GIVEAWAY_POST_INTERVAL, () => flushPosts(client));
    // One after the other, so winners drawn at the end are in before missed claims are looked for
    scheduleJob('giveaways', GIVEAWAY_INTERVAL, async () => {
      await runGiveawayJob(client);
      await runClaimJob(client);
    });
    scheduleJob('giveaway drafts', JOB_INTERVAL, () => deleteOldDrafts());
    scheduleJob('status history', STATUS_SAMPLE_INTERVAL, () => runStatusSampleJob(client));
    scheduleJob('usage', USAGE_INTERVAL, flushUsage);
    scheduleJob('usage cleanup', DAY, () => runUsageCleanup());
    scheduleJob('history cleanup', DAY, () => runHistoryCleanup());
  },
});
