Who changed, deleted or joined what, and when. Useful when something went wrong and nobody saw it.

## In the dashboard

![Picking a log channel in the dashboard](guide/logs)

Make a channel that only your team can see, open your server in the [dashboard](/dashboard) and pick **Server logs**. With a **Default log channel** everything is logged there. Give busy groups a channel of their own, and turn off what you don't need.

## In Discord

1. Make a channel that only your team can see.
2. Open `/logs-config settings` and pick it as the **Default log channel**.
3. Give busy groups, like messages or voice, a channel of their own if it gets too much.
4. Turn off the events you don't need.

```settings
logs.settings
```

## What can be logged

```settings
logs.settings.events
```

## Good to know

- Edits show what was taken out and what was added.
- Messages sent before the bot last restarted can't show what they said.
- Messages of bots aren't logged.
- The **Copy IDs** button is there for phones, where text can't be selected.

![A log of an edited message, with what was taken out and added](discord/log-edit)

> Logs contain what your members wrote and deleted. Let them know that you log messages, for example in your rules.

## Commands

```commands
logs
```
