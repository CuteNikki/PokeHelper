# Changelog

What's new in Poke Helper, newest first. Small fixes aren't listed.

## December 23, 2026

**[Modmail](/docs/modmail).** Members write to a server's team by sending the bot a DM. The bot asks which server it's for first, then each conversation gets its own thread in a channel only the staff can see, and everything written there is sent back. Edits, deletions, replies and files carry over, notes starting with `//` stay between staff, and conversations can be claimed, closed, rated and kept as transcripts. Staff can also write to a member first with `/modmail-staff write`, or block someone. Set it up under Modmail in the dashboard, or with `/modmail-config settings`.

**Keep closed [tickets](/docs/tickets) in a category of their own.** Pick one under **Closed tickets go to**, and a ticket's channel moves there once it's closed, and back when it's opened again. And when a server or category is full, whoever tries to open a ticket is told so.

**[Report bugs and request features](/docs/feedback).** Use `/feedback` in Discord, or **Feedback** in your settings on the website, to tell the developers what doesn't work or what you'd like the bot to do. You get a DM when they answer or when it's fixed or added, and can write back right there. Only you and they see it.

**[Blacklist and appeals](/docs/blacklist).** Users and servers that abuse the bot can now be stopped from using it, for a while or for good. Whoever is on the blacklist is told why and until when, and can appeal once on the website. For a server, everyone who can manage it can do that. `/privacy` keeps working for everyone.

## December 22, 2026

**[Leaderboards](/docs/leveling) that start over whenever you like.** Next to the weekly and monthly one, a server can now have its own rounds, up to 5 in total, such as every 3 days or every 2 weeks. Each has its own name, winner role and announcement, and remembers who won before. Find them under Leveling in the dashboard, or with `/leveling-config rounds`.

**See who was [active](/docs/leveling), over any time.** The new **Activity** page under Leveling in the dashboard shows messages, time in voice and XP for the last 24 hours up to 30 days, or between any two days, with the most active members. Open someone to see each message and whether it earned XP, was on cooldown or was in an ignored channel. What messages say is never stored.

**Tags with a command of their own.** Turn on **Own command** for a [tag](/docs/tags), and members can type `/rules` right away in place of `/tag rules`. Who can use it is set under **Permissions**, like for every other command.

**A short address for your leaderboard.** Pick a name for its link, like `/leaderboard/pallet-town`, in place of a long number. It's under **Short address** on the Leveling and Counting pages of the dashboard, and links with the number keep working.

**Find a server on the [leaderboards](/leaderboard).** Search all servers with a public leaderboard by name, and jump to any page of a long one by its number.

**What's used most, on the [status page](/status).** Commands, buttons and menus on all servers together, over the last 24 hours up to the last 12 months, with the top commands and features. Uptime and ping come first now.

**A tidier website.** The home page has a button to play a round of "Who's that Pokémon?" and ends with the sky changing, this changelog has cards, the [questions and answers](/faq) fold open, and the [guides](/docs) lead with getting started.

**Controls for the videos in the [guides](/docs).** Drag the timeline, change the speed or watch in full screen. Their colors look like the dashboard now, not almost black in the dark theme.

## December 21, 2026

**[Role tools](/docs/role-tools).** Change a role for many members at once: `/role give` and `/role take` work for everyone, humans, bots, members with another role or members without any. The bot says how many it's about and asks first, then does it in the background, with progress and a button to cancel. `/role random` picks random members with a role, and can give them another one, like for a small prize. All of it is also on the dashboard.

## December 20, 2026

**[Social alerts](/docs/social-alerts).** Post in a channel when a YouTube or Twitch channel uploads a video or goes live, a Kick channel goes live, a Bluesky account posts, an artist releases new music, a podcast has a new episode, or any RSS or Atom feed has something new, like a blog or a news site. Music posts link to a page with the release on every music app, Spotify too. Each alert gets its own page in the dashboard, where its messages are made like any other message of the bot, with boxes, pictures, buttons and placeholders like `{alert.title}`, and a preview with the newest video or stream. YouTube and Twitch alerts have a message for new videos and one for going live, and you pick whether they share videos, streams or both. Twitch and Kick are checked every 2 minutes, YouTube every 5. Set them up with `/alert-config` or on the dashboard.

**[Stats channels](/docs/stats-channels).** Show numbers of your server in your channel list, like `Members: 269`. Pick members, humans, bots, boosts or the members of a role, and write the name yourself with `{count}` where the number goes. The bot makes a voice channel nobody can join and keeps its name up to date every few minutes. Set them up with `/stats-config` or on the dashboard.

**[Tags](/docs/tags).** Save answers you give often, like the rules or how to join, and let members post them with `/tag` and a name. Add someone with `for` to ping them. Make them with `/tag-config` or on the dashboard, where a tag can have pictures, buttons and boxes like a custom message.

**[The bot's own look on your server](/docs/bot-look).** Give Poke Helper its own avatar, banner, nickname and About Me on your server, with `/bot-look-config` or on the dashboard, which shows a preview of its profile.

**Everything in the same order.** `/help`, the guides, the Features menu and the dashboard now list what the bot can do in the same five groups, with the same names: Pokémon and fun, Community, Messages, Server and Personal.

## December 19, 2026

**A more useful overview.** A server's overview in the dashboard starts with what needs you: suggestions waiting for an answer, tickets nobody claimed, giveaways that were never started, and features that are on but do nothing. Below that are the last 7 days at a glance, the latest cases and changes, and buttons to start a giveaway or write a message right away. The features below it take less room, one line each.

**[Insights](/docs/dashboard) for your server.** See how many commands, buttons and menus were used, how many messages were written, and how many members joined and left, over the last 24 hours up to the last 12 months, each compared with the time before. Lists show the most used commands and features and the most active members and channels.

**[Moderation cases](/docs/moderation) in the dashboard.** All of a server's warnings, timeouts, kicks and bans, filtered by type or searched by member. Each case has its own page, where you can change its reason, change when a timeout or ban ends, lift it early or delete the case. Only members who can moderate others see them.

**[Who can use which command](/docs/dashboard), in the dashboard.** Pick the roles, members and channels for all commands at once, or give a command settings of its own. It's the same as Server Settings > Integrations in Discord, just easier to find. Log out and back in once, so the dashboard may change them for you.

**[See who changed what](/docs/dashboard).** The new **History** page shows every change to your server's settings from the last 90 days, made in the dashboard or in Discord, with who made it and what each setting was before and after. Filter it by page or person.

**Answer suggestions in the dashboard.** Go through all of your server's suggestions, give each a status and a reason, or delete ones you don't need anymore, also all with one status at once. In Discord, `/suggestion-config list` does the same.

**[Giveaways on any message](/docs/giveaways).** A giveaway can run on a message that's already there, like an announcement, and members enter by reacting with the emoji you pick.

**Set when a giveaway ends.** Besides how long it runs, a giveaway can end at a date and time you pick. Durations in the dashboard are typed in days, hours and minutes, and a draft keeps its planned end until it's started.

**How much Poke Helper is used, on the [home page](/) and [status page](/status).** The number of servers and their members, and how many commands and uses there were, today and in total. Big public servers using the bot are shown on the home page too.

**The guide for every page.** The **Docs** button at the top of each dashboard page opens the guide for it in a new tab.

**One menu on phones.** On the website, your picture on the right opens everything in one place: your account, the guides, the language and the theme.

## December 17, 2026

**Leaderboards are on the website for every server.** Leveling and counting leaderboards now start out public, so your server shows up on the [leaderboards](/leaderboard) and ranks with the others. Turn them off with **Public leaderboard** and **Public counting page** in the dashboard. Members can still hide themselves with `/privacy`.

**Drawn cards.** A picture made for each member, with their avatar and name on it, for welcome, leave, level-up, winner and birthday messages. Custom messages can have one about your server. Start from one of 8 looks and change everything in the dashboard's [card designer](/docs/welcome): the shape, layout, background, pattern, fonts, colors and shadows, with a progress bar, a big number, chips and a picture in a corner if you like. In Discord, `/welcome-config settings` picks a look.

**Locked emojis don't break messages.** When a server loses the boosts an emoji needs, Discord locks it and won't take it on buttons or as a reaction. Poke Helper now posts without it until the boosts are back: a button keeps its label or shows the emoji's name, role menus use a number or letter in its place, and the starboard uses ⭐. Your settings keep the emoji, and the dashboard marks it with a lock.

**Placeholders in buttons.** Buttons on welcome, leave, level-up, birthday and ticket messages can have placeholders in their labels and links, like **Profile of {user.name}**. The dashboard shows them filled in and warns about ones a button can't show.

**Uptime and ping history on the [status page](/status).** Besides whether the bot is online right now, it shows how much of each of the last 90 days it was online and its ping over the last day. Point at or tap a day or a moment to see it.

**A new look for the mascot.** Softer and rounder, with a paler tummy and bigger eyes, on the bot's profile picture and on the website.

**Video guides in the [docs](/docs/welcome).** Each feature you set up in the dashboard has a short captioned video on its page that shows how, in your language and the site's theme. They play like a GIF while you look at them and can be paused.

**The website wears the seasons.** Like the bot's profile picture, the sky and hills change with the time of year, with snow, falling leaves, bats or hearts, and the mascot puts on the same hat.

**[Your own settings](/docs/dashboard) on the website.** Everything that's yours rather than a server's has its own place in the dashboard: set and change reminders, enter your birthday and pick where it's announced, save friend codes, and go away or come back. Open it with **Your settings** in the server list or the menu behind your picture.

**Your data on the website.** Under **Privacy & data** you can hide yourself on the leaderboards, download everything the bot saved about you, or delete it all, without `/privacy`.

**Previews for shared links.** A link to the website shows a picture of what's on the page when it's shared, like a server's leaderboard with its top members, the bot's status or a guide.

## December 16, 2026

**[Giveaways](/docs/giveaways) in the dashboard.** Set up a giveaway with its rules, bonus entries and prizes by place, see its post as Discord shows it and start it when it's ready. Running ones can be changed, ended or cancelled, and ended ones drawn again.

**Leaderboards from the overview.** Below the server at the top of the overview are links to its leveling and counting leaderboards on the website, once they're public.

**All of the bot's emojis, in a picker like Discord's.** Besides the blue icons, the grey ones made for buttons, the type icons and the switches can be picked too, and buttons and role menus can have them. The emoji picker shows everything in one list, with a bar on the side to jump between sections and the name of the emoji you point at below.

**[Custom messages](/docs/custom-messages) in the dashboard.** Write rules, announcements or info with uploaded pictures and buttons, see them as Discord shows them, and post or update them when they're ready. Deleting one can leave its post in the channel now, which makes room for new ones.

**[Role menus](/docs/role-menus) in the dashboard.** Create menus with buttons or reactions, drag their roles into order and make their message your own, with texts, pictures and more buttons wherever you like. Menus with reactions don't need a message of yours anymore, the bot can post one.

**[Tickets](/docs/tickets) in the dashboard.** Set up panels and their ticket types, drag the types into order, pick staff and questions, and make the panel and the first message of a ticket your own, with texts, pictures and more buttons wherever you like.

**[Counting](/docs/counting) in the dashboard.** Start a game by picking a channel, and set its lives, rules and page on the website.

**[Leveling](/docs/leveling) in the dashboard.** Turn it on, pick reward roles, multipliers, winner roles and which channels and roles earn XP. What level ups and the weekly and monthly winners are announced with is yours to design too, with pictures and buttons.

**[Leaderboards on the website.](/docs/leveling)** Servers can give their leveling leaderboard its own page, where everyone can see it. It's off until you turn it on, and members can hide themselves with `/privacy`.

**[Which server counted the furthest?](/leaderboard)** Servers can put their [counting](/docs/counting) game on the website too, with their records and top counters, and are ranked with all the others there. Public leveling leaderboards are [ranked by XP](/leaderboard/leveling), without multipliers, so it's fair for every server.

**[Server logs](/docs/logs) in the dashboard.** Pick what's logged and where, each with its own switch.

**[Starboard](/docs/starboard) in the dashboard.** Pick its channel, its emoji and how many stars it takes.

**[Suggestions](/docs/suggestions) in the dashboard.** Pick their channel, who answers them and how many each member can make.

**[Birthdays](/docs/birthdays) in the dashboard.** Pick the channel and the role for the day, and write your own birthday message, with pictures and buttons.

**[Temporary voice](/docs/temporary-voice) in the dashboard.** Change all your join channels in one place, and see what the new channels will be called.

**[Sticky messages](/docs/sticky-messages) in the dashboard.** Add, change and remove the messages that stay at the bottom of a channel, with a preview of each.

**Several roles.** The sentence about the roles of a level can be written differently for one role and for several.

**More examples.** Every message in the dashboard has more examples to start from, from a quiet line to a trainer card, and the lines of rankings, level rewards and ages have their own, like medals for the top 3.

**Welcome and farewell apart.** [Welcome and farewell messages](/docs/welcome) have their own pages and switches in the dashboard, and the join roles are set on the Welcome page.

**Switches on the overview.** Turn any feature off and on again right from its card in the dashboard, and open its guide from there.

The message editor got easier to write in:

- Formatting, emoji, mentions and dates from the bar above the text, and suggestions while typing `#`, `@`, `:` or `{`.
- Lists go on with Enter and are indented with Tab.
- Buttons can show one of your custom messages, only to whoever clicks, and have an emoji.

## December 15, 2026

**A website and a dashboard.** Poke Helper has its own site now, with a [guide](/docs) for every feature, all commands, a search, this changelog, [questions and answers](/faq) and a [status page](/status).

- Log in with Discord on the [dashboard](/dashboard) to change welcome and leave messages without commands. More settings follow.
- The new message editor shows the message as Discord will while you type. Its parts are a list you can drag around.
- Messages can have several boxes, each with its own color and spoiler, and texts, pictures and buttons outside of them, like Discord's own.
- Copy any message into a new custom message, from **Apps > Edit message** or with `/message-config create`.

## December 11, 2026

**[Custom messages](/docs/custom-messages).** Staff build messages from texts, pictures, dividers and buttons with `/message-config`, post them and edit them later. Buttons can open links, give or take roles, or show another message.

## December 10, 2026

**[Role menus](/docs/role-menus) with reactions.** A role menu can now use reactions on a message that's already there, like a rules post, and taking the reaction away can take the role back. Descriptions can be up to 3,000 characters, for rules.

## December 8, 2026

**Join roles.** New members and bots get roles when they join, also the ones who joined while the bot was offline. Staff can give them to everyone who was already there too.

## December 5, 2026

**Clearer messages.** The bot's messages list their details as label and value, commands in its texts can be clicked to use them, and `/help` shows each category with its commands. `/counting info` has recent milestones and the pace of a run, and giveaways, cases and `/botinfo` got a new look.

## December 4, 2026

- **[Suggestions](/docs/suggestions).** `/suggest` posts an idea to vote on, with a thread and an anonymous option. Staff give it a status with a reason, see who voted, and can limit how many suggestions each member makes.
- **[Away status](/docs/away).** `/afk` tells whoever mentions you that you're away, in every server. Your next message sets you back and shows who mentioned you meanwhile.

## December 2, 2026

- **[Tickets](/docs/tickets).** Members open tickets from a panel, answering a few questions first, as a private channel or thread with staff. Tickets can be claimed, closed, reopened and rated, come with a transcript, and close on their own when nobody writes. `/ticket-stats` shows response times, ratings and the busiest staff.
- **[Welcome and leave messages](/docs/welcome)**, with placeholders like the member's name and the member count, set up with `/welcome-config`.

## December 1, 2026

**Pokédex.** Lists of games with more than 25 entries, like Pikachu's moves, have pages.

## November 29, 2026

**[Actions](/docs/actions).** `/react` shows how you feel and `/interact` does something with someone, like hugging them, with a GIF, a button to do it back and how often it happened. Both are in the **Apps** menu of a name or a message too.

## November 10, 2026

**User and server info.** `/userinfo` shows someone's account, roles and badges, and for moderators their cases, also from the **User info** menu on a name. `/serverinfo` shows the server's members, boosts, channels, roles and emojis, and which features of the bot it uses.

## November 9, 2026

**Prizes by place in giveaways**, like one big prize for the first winner and smaller ones for the next. Winners get a DM with a link to the giveaway.

## November 8, 2026

- **[Giveaways](/docs/giveaways).** `/giveaway start` sets one up with a preview, who can enter and bonus entries by role. Winners are drawn on time, also after the bot was offline, can get a winner role and may have to claim their prize. Running giveaways can be edited, ended, cancelled and rerolled.
- **Voice XP.** Being in voice with others earns XP like writing does.

## November 7, 2026

**[Moderation](/docs/moderation).** `/warn`, `/timeout`, `/kick`, `/ban` (also for a while) and `/purge`, with numbered cases. Bans, kicks and timeouts done in Discord itself or by AutoMod become cases too. `/cases` and the **Moderation** menu on a name show someone's cases, and a case's reason and length can be changed later.

## November 6, 2026

- **[Pokédex](/docs/pokedex) lookups** for moves, items, abilities, berries, natures and places, `/dex` to search them all at once, type pages, a type chart and a team check. Entries show how a Pokémon evolves, where to find it and the moves it learns, game by game.
- **[Reminders](/docs/reminders).** `/remind` reminds you once or repeatedly, by DM or in the channel, typed like "friday 6pm".
- **[Sticky messages](/docs/sticky-messages).** `/sticky` keeps a message at the bottom of a channel.
- **[Leveling](/docs/leveling).** A monthly leaderboard with its winner, a rank card per period, and **Rank** in the menu of a name.
- The bot uses its own icons on buttons and in its texts, which also show on Discord's light theme.

## November 5, 2026

- **[Friend codes](/docs/friend-codes).** Save yours with `/friendcode` and share it from the chat or a member's menu.
- **[Starboard](/docs/starboard).** Messages with enough reactions are posted on a starboard, where they can be starred with a button.
- **Matchups** in the Pokédex: what a Pokémon is weak to and resists, with Pokémon and moves to use.
- Leaderboards, rank cards and Pokédex entries switch between a picture and text with a button, and leaderboards have a Find me button.

## November 4, 2026

- **[Pokédex](/docs/pokedex).** `/pokedex` looks up any Pokémon, as a card with artwork, types, stats and evolutions.
- **[Who's that Pokémon?](/docs/guess)** `/guess` shows a silhouette to guess, with hints.
- **[Temporary voice channels](/docs/temporary-voice)**, made by joining a join channel, with an owner who can lock them and let people in.
- **[Server logs](/docs/logs)**, set up with `/logs-config`.
- **`/help`** lists the commands you can use, by category.
- **`/privacy`** downloads or deletes your data and a server's.
- The bot's avatar and banner change with the seasons and holidays.

## November 1, 2026

**Settings panels and German.** Every feature is set up in one panel, like `/counting-config` or `/leveling-config`, instead of many commands. The bot answers in each member's language and posts in the server's, with German as the first translation.

- [Counting](/docs/counting) catches up on numbers sent while it was offline, has optional math, lives and stats, and reposts deleted numbers.
- Leveling has XP multipliers, filters for channels and roles, and reward roles that stay in sync.
- Birthdays and the weekly XP reset missed while the bot was offline are caught up, and February 29 birthdays are celebrated.
- A server's data is deleted 30 days after the bot was removed, unless it's added back.

## August 2026

The leaderboard shows members' avatars, the rank card was redone, and `/botinfo` tells how the bot is doing.

## April 2026

- **[Role menus](/docs/role-menus)** with buttons.
- **[Leveling](/docs/leveling)** with rank cards, a leaderboard and a weekly leaderboard that starts over every week, announcing its top members.
- **[Birthdays](/docs/birthdays)** are announced on the day and can come with a role.

## September 2025

**Birthdays.** Members save their birthday with `/birthday`.

## July 2025

**The start.** Poke Helper began with the [counting game](/docs/counting).
