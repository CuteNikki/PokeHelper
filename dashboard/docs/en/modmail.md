Members write to the bot in their DMs, and your team answers from a channel on your server.

## In the dashboard

Open your server in the [dashboard](/dashboard) and pick **Modmail**. Choose a channel that only your staff can see and save, and your members can write to you.

## In Discord

1. Open `/modmail-config settings` and pick a **Staff Channel**. Whoever can see it can read and answer everything, so hide it from everyone else.
2. Pick **Pinged Roles**, if someone should hear about new conversations right away.
3. Write your own **Greeting**, if you like.

```settings
modmail.settings
```

## Write to a team

Send the bot a DM. It asks which server it's for before anything is sent, then passes on everything you write until the conversation is closed. `/modmail` works too, on the server and in the bot's DMs.

A ✅ on your message means it arrived. With conversations on several servers, the bot asks each time, unless you reply to a message from one of them.

## Answer a member

Each conversation has its own thread, with the member's name and picture on what they write. Everything you write in it is sent to them.

> Start a message with `//` to keep it between staff.

Edits, deletions, replies and files carry over both ways. Claim a conversation with its button, so everyone knows who's on it, and close it with a reason if you like, which the member sees too.

`/modmail-staff write` writes to a member first. `/modmail-staff block` keeps someone from writing to you, and `/modmail-staff blocked` shows who that is.

## Transcripts and ratings

Set a **Log Channel** to keep a transcript of each closed conversation, with your staff's notes. Members can be asked to rate the help from 1 to 5 stars.

## Commands

```commands
modmail
```
