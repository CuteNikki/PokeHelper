Post in a channel when a YouTube channel uploads a video, a Bluesky account posts, or any RSS or Atom feed has something new, like a blog or a news site.

## In the dashboard

Open your server in the [dashboard](/dashboard) and pick **Social alerts**. Add one, choose where it comes from, type what to follow, pick the channel and maybe a role to ping, and save. The bot looks it up when you save.

## In Discord

1. Type `/alert-config create` and pick the `platform`: YouTube, Bluesky or an RSS feed.
2. Type the `source`: the YouTube channel's `@handle` or link, the Bluesky handle like `name.bsky.social`, or the feed's address.
3. Pick the `channel` it posts in, and a `role` to ping if you like.

`/alert-config settings` lists them, or opens one when you name it, to change its channel, role or message.

```settings
socialAlerts.settings
```

## Messages

A message can use `{title}` for the title, `{url}` for the link and `{author}` for who posted it. A link to a video or post shows its preview in Discord.

> The bot checks every 10 minutes. What was already out when you made the alert is never posted, only what comes after, and at most 3 new posts are shared at a time.

Twitch, Kick and Reddit need the bot to have its own keys for them, so they come later.

## Commands

```commands
social-alerts
```
