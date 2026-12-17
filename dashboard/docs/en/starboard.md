The messages everyone liked most, collected in one channel.

## In the dashboard

![Setting up the starboard in the dashboard](guide/starboard)

Make a channel where only the bot can write, open your server in the [dashboard](/dashboard) and pick **Starboard**. Choose the channel, the emoji and how many stars it takes, and save.

## In Discord

1. Make a channel for it where only the bot can write.
2. Open `/starboard-config settings` and pick it as the **Starboard Channel**.
3. Choose the **Emoji** and how many reactions it takes.

```settings
starboard.settings
```

## How it works

- Once a message has enough stars, it's posted on the starboard, with its pictures and a button to the original.
- Members can also star it with the button on the post. Everyone counts once, whichever way they do it.
- The count keeps up with the stars. If a message falls below the number again or is deleted, its post goes too.
- The author's own star doesn't count, and neither do bots'.

![A message on the starboard, with its stars and a button to the original](discord/starboard)

> Want a post gone? Delete it. It isn't posted again, however many stars it gets.

## Commands

```commands
starboard
```
