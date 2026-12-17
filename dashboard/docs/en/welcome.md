Greet everyone who joins, say goodbye to who leaves, and give new members their first roles.

![The welcome message when Mira joins, with her picture](discord/welcome)

## In the dashboard

![Setting up the welcome message in the dashboard](guide/welcome)

1. Open your server in the [dashboard](/dashboard) and pick **Welcome**.
2. Pick the channel.
3. Change the message: build it from texts, pictures and buttons, or start from an example. The preview shows it the way Discord will, with you as the member.
4. Under **Join roles**, pick the roles new members get, and the ones bots get instead.
5. Save, then press **Simulate a join** to post one in the channel. It doesn't ping anyone.

**Farewell** has the same settings for the message when someone leaves.

## In Discord

`/welcome-config settings` has everything in a panel, and `/welcome-config test` posts a message to try it.

```settings
welcome.settings.welcome
```

Leave messages have the same settings, in a channel of their own. They don't ping anyone.

## Placeholders

Write one in the text, and it's filled in for each member. You can also type `#channels`, `@roles` and `:emojis:` by their names, and they turn into real ones.

```placeholders

```

Dates take a style after a colon, like `{user.joinedAt:duration}`. Discord shows them in each reader's own timezone and language.

```styles

```

Numbers can be ordinals: `{memberCount:ordinal}` becomes 1,284th.

Buttons can have placeholders too, in their labels and links, like a button **Profile of {user.name}** opening `https://example.com/?id={user.id}`. Discord shows labels as plain text, so `{user}` is their name there and dates are written out, without a time. Placeholders that can only be a mention, like `{user.roles}`, don't work in buttons. A button whose link isn't one once filled in, like `{server.vanity}` on a server without one, is left out.

## Roles for new members

**Join Roles** in the same panel gives roles to everyone who joins. On servers with rules screening, they get them once they've accepted the rules.

```settings
welcome.settings.roles
```

> The bot never gives join roles that have moderator or admin permissions. To let members pick roles themselves, use a [role menu](/docs/role-menus).

## Commands

```commands
welcome
```
