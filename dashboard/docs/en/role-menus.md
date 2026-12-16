Let members pick their own roles, with buttons or by reacting to a message.

## In the dashboard

1. Open your server in the [dashboard](/dashboard), pick **Role menus**, then **New menu**.
2. Pick a channel for a menu with buttons, or paste the link of a message that's already there, like your rules, for reactions.
3. Add the roles with their emoji, drag them into order, and save. The preview shows the menu like Discord will.

## With buttons

1. Type `/role-menu-config create` with a name and a channel.
2. Add the roles, each with its emoji. The menu is posted with the first one.
3. Give it a title and a description. Every change shows up in the posted menu right away.

![A role menu with a button for each role](discord/role-menu)

## With reactions

Right-click a message that's already there, like your rules, and pick **Apps > Add role menu**. Members get the role by reacting.

A reaction that can't give a role is taken back, with a DM that says why. For that, the bot needs **Manage Messages** in the channel.

```settings
roleMenu.settings
```

> The bot's role has to be above the roles in the menu, under **Server Settings > Roles**.

## Commands

```commands
role-menu
```
