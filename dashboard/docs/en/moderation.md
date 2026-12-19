Warn, time out, kick and ban, with a history your whole team can see.

## Take action

`/warn`, `/timeout`, `/kick` and `/ban` take a reason and send it to the member by DM, unless you say not to. They work right away, without any setup.

- Bans can end by themselves: `/ban` with a duration of `3d` or `2w`.
- You can ban someone who isn't on the server by their ID.
- `/purge` deletes up to 100 of the latest messages in a channel, or only someone's among them.

Nobody can act on the owner, themselves, or someone whose highest role isn't below their own.

## Cases

Every action becomes a numbered case, also when it's done through Discord itself. `/cases` shows someone's history. Open a case to change its reason, end a timeout or ban at another time, or delete it.

![A member's cases from /cases](discord/cases)

All of a server's cases are also in the [dashboard](/dashboard) under **Moderation cases**, where you can search them by member and type and change them the same way. Like `/cases`, only members with the **Moderate Members** permission see them.

When changing the end, `+1d` and `-2h` move it, `3d` counts from now, `never` makes a ban one for good, and `0` ends it right away.

## Faster

Right-click someone and pick **Apps > Moderation**. It shows whether they're timed out or banned, their cases, and buttons for every action.

> Without the **View Audit Log** permission, the bot can't turn actions done through Discord itself into cases.

## Commands

```commands
moderation
```
