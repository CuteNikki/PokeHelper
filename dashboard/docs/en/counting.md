Your members count up together in one channel, each number by someone else. It sounds easy until someone writes 152 after 150.

## In the dashboard

![Setting up counting in the dashboard](guide/counting)

Open your server in the [dashboard](/dashboard) and pick **Counting**. Choose a channel and save, and the game starts. Lives, math and the page on the website are there too.

## In Discord

1. Type `/counting-config setup` and pick a channel. One that's used for nothing else works best.
2. Send `1` there to start the first run.
3. Change how strict it is with `/counting-config settings`.

```settings
counting.settings
```

## How it's played

- Everyone can send one number at a time. Counting twice in a row doesn't count and is removed, but never costs a life.
- With **Math** on, `6*7` counts as 42.
- A wrong number costs a life. When the last one is gone, the count starts over at 0, and the run goes into the history.
- At milestones like 100, 250, 500 and 1000, the bot can react with 🎉 and give a life back.

![The bot answering a wrong number, with the lives left](discord/counting-wrong)

`/counting info` shows the current run and the records, and `/counting leaderboard` who counted the most.

![The current run and the records from /counting info](discord/counting-info)

> If someone deletes or edits the last number, the bot posts it again, so nobody can quietly break the count.

## On the website

With **Counting on the Website** in `/counting-config settings`, or **Public counting page** in the dashboard, your game gets its own page with your highest number, the current run and who counted the most. Your server also joins the [leaderboards of all servers](/leaderboard), where everyone can see its name and icon. It's on unless you turn it off.

**Short address** in the dashboard puts a name you pick in the link, in place of a long number. It's shared with [leveling](/docs/leveling).

Members who don't want to be named there can press **Hide me** in `/privacy`, or turn on **Hide me on leaderboards** in [their settings](/dashboard/me/privacy). They keep their place, without their name and picture.

## Good to know

- Numbers sent while the bot was offline still count once it's back.
- While counting is turned off, the channel is left alone.
- `/counting-config reset` removes the game with all its stats. There's no way back.

## Commands

```commands
counting
```
