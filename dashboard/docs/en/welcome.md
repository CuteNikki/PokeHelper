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

## Drawn cards

A drawn card is a picture made for each member, with their avatar, their name and the words you pick on it. It's drawn when they join or leave. Level-up, winner and birthday messages can have one too, and a [custom message](/docs/custom-messages) can have one about your server.

- **In the dashboard**, add a picture to the message and pick **Drawn card** as its source. **Design card** opens the designer: start from one of 8 looks, then change the shape, layout, background, pattern, panel, avatar and up to 4 lines of text, each with its own font, color and shadow. Lines can have placeholders, like `{user.name}` or `Member #{memberCount}`.
- **In Discord**, **Drawn Card** in `/welcome-config settings` picks one of the looks, or **None** to take it out. A card designed in the dashboard shows there as your own design, and picking a look replaces it.

For the background you can use the member's banner or avatar, the server's banner or icon, or a link to a picture. If it can't be loaded, the card is drawn without it. The avatar can be the server's icon or a link instead.

A card can also have:

- **Progress bar:** the way to the member's next level, or two numbers of your own, like `{memberCount}` out of 100.
- **Big number:** something to stand out, like `{memberCount}` with **MEMBERS** under it.
- **Chips:** up to 4 small labels in a row under the lines.
- **Corner picture:** the server's icon, the member's avatar or a link, small in a corner.

The bot needs **Attach Files** in the channel. Without it, the message is posted without its card.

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
