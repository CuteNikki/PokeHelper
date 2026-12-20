Join a channel and get a voice channel of your own. It's deleted once everyone left, so your server stays tidy.

## In the dashboard

![Adding a join channel in the dashboard](guide/temporary-voice)

Make a voice channel for people to join, like "Join to create", open your server in the [dashboard](/dashboard) and pick **Temporary voice**. Add a join channel, choose your voice channel and the category the new channels go in, and save.

## In Discord

1. Make a voice channel for people to join, like "Join to create".
2. Type `/voice-config create` and pick it.
3. Choose the **Category** the new channels go in.

You can have several, each with its own category and name.

```settings
tempVoice.config
```

## Your own channel

Its owner gets a panel in the channel, which `/voice` opens too:

- Lock or hide it, rename it and set a limit.
- Let people in, keep them out or kick them.
- Pick moderators who can help with that.
- Hand it over to someone else.

If the owner leaves for more than 30 seconds, the channel goes to someone who's still there.

> What you set up is remembered for your next channel.

## Commands

```commands
temporary-voice
```
