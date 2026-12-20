Give the bot its own avatar, banner, nickname and About Me on your server.

## In the dashboard

![Changing the bot's look in the dashboard](guide/bot-look)

Open your server in the [dashboard](/dashboard) and pick **Bot look**. Upload pictures, type a nickname or About Me, and save. The profile next to it shows how members will see it.

## In Discord

Open `/bot-look-config settings`. Press **Change** to upload a picture, or tick the box in it to go back to the global one, and **Edit** for the nickname and About Me.

```settings
botLook.settings
```

![The bot look settings in Discord](discord/bot-look)

## How it works

- Anything you leave out keeps the bot's global look, which changes with the seasons.
- GIFs stay animated.
- Discord only lets an avatar or banner change a couple of times an hour. If it says no, try again a little later.
- To change its nickname, the bot needs the **Change Nickname** permission. Staff can also change it in the server settings, like anyone's.
- `/bot-look-config reset` puts everything back to the global look.

> When the bot is removed from the server, Discord forgets its look there.

## Commands

```commands
bot-look
```
