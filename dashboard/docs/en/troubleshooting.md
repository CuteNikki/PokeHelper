Most problems come down to a missing permission or the order of your roles.

## The bot doesn't give out a role

Its own role has to be **above** the role it should give, under **Server Settings > Roles**. It also needs the **Manage Roles** permission.

## A command doesn't show up

- Commands that change settings are only shown to people who are allowed to use them, mostly those with **Manage Server**. The [command list](/docs/commands) says what each one needs.
- Someone may have limited the command under **Server Settings > Integrations**, or under **Permissions** in the dashboard.
- Restarting Discord loads its list of commands again.

## Nothing is posted

Open the feature's settings. Check that it's turned on and that a channel is picked, and that the bot may view that channel, send messages and attach files in it. A channel's own permissions win over the ones of the role.

## Nobody gets XP

Leveling is off until you turn it on in `/leveling-config settings`. If only some members are missing XP, look at the filters: with **Only These Channels** or **Only These Roles** set, everything else is left out.

## The count was wrong and nothing happened

With unlimited lives, wrong numbers are only removed. Pick how many a run survives under **Lives** in `/counting-config settings`.

## A log entry doesn't say who did it

That comes from Discord's audit log, so the bot needs the **View Audit Log** permission.

## The bot was offline

Most things are caught up on once it's back: numbers in the counting channel, birthdays, reminders, giveaways and bans that ran out.

## The bot says you're on the blacklist, or leaves your server

Then its developers stopped you or the server from using it. [Blacklist and appeals](/docs/blacklist) says what that means and how to appeal.

## Still stuck?

Use `/feedback` and say which command you used and what it answered. [Bugs and feature requests](/docs/feedback) explains how it goes on. You can also [open an issue on GitHub](https://github.com/CuteNikki/PokeHelper/issues).
