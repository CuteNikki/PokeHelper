Post in a channel when a YouTube or Twitch channel uploads a video or goes live, a Bluesky account posts, or any RSS or Atom feed has something new, like a blog, a news site, a Mastodon account or a game's Steam news.

## In the dashboard

Open your server in the [dashboard](/dashboard) and pick **Social alerts**. Add one, choose where it comes from, type what to follow and pick the channel. Then its page opens, where you change its messages like any other message of the bot, with boxes, pictures and buttons, and a preview with the newest video, stream or post of what it follows.

YouTube and Twitch alerts have two messages: one for new videos and one for when a stream starts. **Posts** decides whether they share videos, streams or both.

## In Discord

1. Type `/alert-config create` and pick the `platform`: YouTube, Twitch, Bluesky or an RSS feed.
2. Type the `source`: the YouTube channel's `@handle` or link, the Twitch channel's name, the Bluesky handle like `name.bsky.social`, or the feed's address.
3. Pick the `channel` it posts in, and a `role` to ping if you like.

`/alert-config settings` lists them, or opens one when you name it, to change its channel, role or what it posts. Its messages are changed in the dashboard.

```settings
socialAlerts.settings
```

## Placeholders

Messages can use `{alert.title}` for the title or a post's text, `{alert.url}` for the link, `{alert.author}` for who posted it, `{alert.thumbnail}` for its picture, `{alert.game}` for what's played on a Twitch stream, `{alert.platform}` and `{alert.role}`, which pings the role you picked. The server's placeholders, like `{server}`, work too.

> Twitch is checked every 2 minutes, YouTube every 5, Bluesky and feeds every 10. What was already out when you made the alert is never posted, and at most 3 new things are shared at a time. A planned YouTube stream is posted when it starts.

Kick and Reddit need the bot to have its own keys for them, so they come later. TikTok, Instagram and X don't let bots read posts.

## Commands

```commands
social-alerts
```
