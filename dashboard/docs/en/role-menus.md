Let members pick their own roles, with buttons or by reacting to a message.

## In the dashboard

![Making a role menu in the dashboard](guide/role-menus)

1. Open your server in the [dashboard](/dashboard), pick **Role menus**, then **New menu**.
2. Pick buttons or reactions, and the channel the bot posts the menu in. Reactions can also go on a message that's already there, like your rules: paste its link.
3. Add the roles with their emoji, drag them into order, and save. The preview shows the menu like Discord will.
4. Make the message your own under **Message**, with texts, pictures, boxes and more buttons. The list of roles and their buttons can go anywhere, but always stay.

## With buttons

1. Type `/role-menu-config create` with a name and a channel.
2. Add the roles, each with its emoji. The menu is posted with the first one.
3. Give it a title and a description. Every change shows up in the posted menu right away.

![A role menu with a button for each role](discord/role-menu)

## With reactions

Type `/role-menu-config create` and pick **Reactions** as the style, and the bot posts the menu and reacts to it with the emoji of its roles. Members get a role by reacting.

To use a message that's already there, like your rules, right-click it and pick **Apps > Add role menu**.

A reaction that can't give a role is taken back, with a DM that says why. For that, the bot needs **Manage Messages** in the channel.

```settings
roleMenu.settings
```

> The bot's role has to be above the roles in the menu, under **Server Settings > Roles**.

## Commands

```commands
role-menus
```
