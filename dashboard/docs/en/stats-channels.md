Show numbers of your server in your channel list, like `Members: 269`. The bot makes voice channels nobody can join and keeps their names up to date.

## In the dashboard

![Adding a stats channel in the dashboard](guide/stats-channels)

Open your server in the [dashboard](/dashboard) and pick **Stats channels**. Add one, choose what it counts and the category it goes in, change its name if you like, and save. The bot makes the channel right away.

## In Discord

1. Type `/stats-config create` and pick what it counts: members, humans, bots, boosts or the members of a role.
2. Add a `role` when it counts a role's members, and a `category` for where it goes.

`/stats-config settings` lists them, or opens one when you name it, to change what it counts or its name.

```settings
statsChannels.settings
```

## Names

A name has `{count}` where the number goes, like `Members: {count}`. For a role's members, `{role}` is the role's name, like `{role}: {count}`.

> Discord lets a channel be renamed only twice in 10 minutes, so the bot checks every few minutes and only renames a channel when its number changed.

Deleting the voice channel in Discord deletes the stats channel too. Turned off, they keep the name they have until you turn them back on.

## Commands

```commands
stats-channels
```
