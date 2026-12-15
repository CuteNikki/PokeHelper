Your members count up together in one channel, each number by someone else. It sounds easy until someone writes 152 after 150.

## Set it up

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

## Good to know

- Numbers sent while the bot was offline still count once it's back.
- While counting is turned off, the channel is left alone.
- `/counting-config reset` removes the game with all its stats. There's no way back.

## Commands

```commands
counting
```
