Give a role to everyone at once, take it away again, or let chance pick someone.

## Many members at once

`/role give` gives a role to many members, and `/role take` takes one from them. Pick who it's about:

- **Everyone**, only **humans** or only **bots**
- **Members with a role**, which you pick with the `with` option
- **Members without roles**, when giving

`with` also narrows down the others, like humans who have a certain role.

Before anything happens, the bot says how many members it's about and asks. Then it works through them in the background, which can take a while in big servers. The message shows how far it is, with a button to cancel. You can close it: when it's done, you get a DM. Using the command again shows it too.

- Only one can run at a time in a server.
- Members who already have the role are left out. If it was cancelled or the bot restarted, use the command again for those who are left.
- Members who still have to accept the server's rules don't get the role.
- The bot doesn't remember who had a role, so taking it away can't be undone.

## Pick someone at random

`/role random` picks members with a role, one or up to 25, and shows everyone who it is. All of them have the same chance, and bots are left out. Pick `@everyone` to choose from the whole server.

With the `give` option, those who are picked also get a role.

## On the dashboard

![Giving a role to many members in the dashboard](guide/role-tools)

Under **Role tools** on the [dashboard](/dashboard) you can do the same, and see how far a change is, also one started in Discord. Who's picked at random is only shown to you there, not posted in a channel.

## What it needs

You need the **Manage Roles** permission, and the role has to be below your own highest role and the bot's. The bot doesn't give out roles with moderator or admin permissions, but it can take them away.

Discord's audit log shows who used the command as the reason.

## Commands

```commands
role-tools
```
