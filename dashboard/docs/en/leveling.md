Members earn XP for chatting and for time in voice, level up, and can get roles for it. Leaderboards that start over, like every week, give everyone a new chance.

## In the dashboard

![Turning on leveling with a reward in the dashboard](guide/leveling)

Open your server in the [dashboard](/dashboard) and pick **Leveling**. Level ups, reward roles, multipliers, winners, and which channels and roles earn XP are all on one page there.

**Edit message** leads to what the announcements say: one for level ups, and one for the winner of each [round](#rounds). They can be anything a [custom message](/docs/custom-messages) can, with several boxes, pictures and buttons, and have a [drawn card](/docs/welcome), like one with a bar to the next level. Besides the [placeholders of welcome messages](/docs/welcome), their texts take these:

- **Level up:** `{level}`, `{level.old}` and `{level.next}`, `{level.xp}` and `{level.missingXp}` for the next level, `{level.rank}` on the leaderboard, `{level.channel}`, `{level.roles}`, and `{level.rewards}`.
- **Winners:** `{winner}` with everything `{user}` has, like `{winner.avatar}`, and `{winner.xp}`, `{winner.totalXp}`, `{winner.level}` and `{winner.role}`. Also `{round}`, its name, `{second}` and `{third}` with their `.name` and `.xp`, `{ranking.members}`, `{ranking.xp}`, and `{ranking}`.

`{level.rewards}` and `{ranking}` put in lines you write yourself, below the message:

- **Roles for a level** is the sentence about `{roles}`, with its own wording for one role and for several. It's only there when the level comes with a role.
- **Ranking** is how each line looks, with `{position}` or `{medal}`, `{user}` or `{user.name}`, `{xp}`, `{level}` and `{totalXp}`. Leave out what you don't need, and pick how many places it has, up to 10.

A level up pings whoever it's about. Nobody else is ever pinged by these messages.

## In Discord

1. Open `/leveling-config settings` and turn **Leveling** on. It's off until you do.
2. Pick a **Level Up Channel**, or leave it empty to have level ups announced where they happen.
3. Add **Level Rewards** if you want to give out roles. Members who already reached the level get them too.

```settings
leveling.settings
```

## How XP works

- A message gives 15 to 25 XP, once a minute at most, so spamming doesn't help.
- A minute in voice gives as much as a message, as long as you aren't deafened and someone else is there who isn't either. The server's AFK channel never gives XP.
- Multipliers change that for roles and channels. When several apply, the highest one counts.

For 90 days, the bot remembers which messages and time in voice earned XP, and why others didn't. It never stores what a message says. `/privacy` has yours to download.

## Who did what

**Open activity** on the Leveling page of the dashboard shows what members did over any time: the last 24 hours, 3, 7 or 30 days, or from one day through another. There are the messages, how many of them counted, the time in voice and the XP, each over time, and a list of members sorted by any of them.

Open a member to see each message and each stretch in voice, with the XP it earned or why it didn't: it was on cooldown, in an ignored channel, by an ignored role, or they were alone, deafened or in the AFK channel. A message there opens in Discord, as the bot doesn't know what it says. Only members with **Manage Server** can see it.

![A level up announced in the chat](discord/level-up)

## Rounds

Next to the all-time leaderboard, there are ones that start over: rounds. A server begins with a weekly and a monthly one, and can have up to 5, each as long as you like, such as every 3 days or every 2 weeks. They start over at 00:00 UTC, weeks on a Monday and months on the 1st. Nobody's level or all-time XP is ever reset.

**Open rounds** on the Leveling page of the dashboard, or `/leveling-config rounds`, has all of them. For each round, you pick:

- **Name:** what it's called on the leaderboard and in its announcement. Without one, it goes by its length, like Weekly.
- **Length:** a number of days, weeks or months. A new length counts for the round going on too.
- **Winner role:** whoever earned the most XP gets it, and it moves on to the next winner.
- **Announce the winner:** in the **Winners channel**, which all rounds share, with a message of its own.

A round's page in the dashboard also shows who's ahead right now, and who won the ones before. Open one of those to see the activity from back then.

![Mira's rank card from /rank](discord/rank)

> `/rank` and `/leaderboard` answer with a picture. There's a button to switch to text, like for screen readers.

## On the website

With **Public leaderboard** in the dashboard, or **Leaderboard on the Website** in `/leveling-config settings`, your leaderboard gets its own page, for all time and for each round. Everyone can open it, and `/leaderboard` gets a button that leads there. It's on unless you turn it off.

**Short address** in the dashboard puts a name you pick in the link, like `/leaderboard/pallet-town`, in place of a long number. It's shared with [counting](/docs/counting), and the link with the number always works too.

Your server also joins the [leaderboards of all servers](/leaderboard/leveling). They go by XP before multipliers, so a server with multipliers isn't ahead of one without.

Members who don't want to be named there can press **Hide me** in `/privacy`, or turn on **Hide me on leaderboards** in [their settings](/dashboard/me/privacy). They keep their place, without their name and picture.

## Commands

```commands
leveling
```
