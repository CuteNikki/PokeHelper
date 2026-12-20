A message that stays at the bottom of a channel, like what it's for or how to post in it.

## In the dashboard

![Adding a sticky message in the dashboard](guide/sticky-messages)

1. Open your server in the [dashboard](/dashboard) and pick **Sticky messages**.
2. Press **Add sticky message**, pick the channel and write the text. The preview shows it the way Discord will.
3. Save, and it's posted at the bottom of the channel right away. Removing one takes it out of its channel.

## In Discord

Type `/sticky set` in the channel and write the text. To change it, use the same command again.

## How it works

After someone writes, the message moves back to the bottom once the channel was quiet for 10 seconds, or after 30 seconds at most while people keep chatting. A conversation isn't interrupted by every message, and nobody is pinged.

Each channel or thread can have one. `/sticky list` shows them all, to change them or turn them off together. Turned off, they leave the channels but are kept.

> You need the **Manage Messages** permission for `/sticky`.

## Commands

```commands
sticky-messages
```
