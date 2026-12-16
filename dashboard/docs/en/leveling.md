Members earn XP for chatting and for time in voice, level up, and can get roles for it. Weekly and monthly leaderboards give everyone a new chance.

## In the dashboard

Open your server in the [dashboard](/dashboard) and pick **Leveling**. Everything is on one page there: level ups, reward roles, multipliers, winners, and which channels and roles earn XP.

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

![A level up announced in the chat](discord/level-up)

## Weekly and monthly winners

Next to the all-time leaderboard, there's one that starts over every Monday and one that starts over on the 1st, both at 00:00 UTC. Whoever earned the most can get a role, which moves on to the next winner, and be announced in a channel of your choice.

![Mira's rank card from /rank](discord/rank)

> `/rank` and `/leaderboard` answer with a picture. There's a button to switch to text, like for screen readers.

## On the website

Turn on **Public leaderboard** in the dashboard, or **Leaderboard on the Website** in `/leveling-config settings`, and your leaderboard gets its own page with all time, this week and this month. Everyone can open it, and `/leaderboard` gets a button that leads there. It's off until you turn it on.

Your server also joins the [leaderboards of all servers](/leaderboard/leveling). They go by XP before multipliers, so a server with multipliers isn't ahead of one without.

Members who don't want to be named there can press **Hide me** in `/privacy`. They keep their place, without their name and picture.

## Commands

```commands
leveling
```
