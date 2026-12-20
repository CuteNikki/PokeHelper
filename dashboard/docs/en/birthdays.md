Members enter their birthday once, and every server they pick congratulates them, in the morning of their own timezone.

## In the dashboard

![Setting up birthday wishes in the dashboard](guide/birthdays)

Open your server in the [dashboard](/dashboard) and pick **Birthdays**. Choose a channel, and a role for the day if you like, and save.

The message is yours to write, with pictures, buttons and a [drawn card](/docs/welcome). `{age.text}` puts in a sentence about the age, which you write too. It's left out for members who don't show how old they are.

## In Discord

1. Open `/birthday-config settings` and turn **Birthdays** on.
2. Pick the **Announcement Channel**.
3. Pick a **Birthday Role** if you like. Members have it for the day.

![Mira's birthday announced in the chat](discord/birthday)

```settings
birthday.settings
```

## For your members

`/birthday` opens a panel to enter the date and timezone, also in DMs. They decide whether their age is shown, and on which servers the birthday is announced. The same works in [their settings](/dashboard/me/birthday) on the website.

## Good to know

- The role is there from midnight, the message comes at 8 in the morning, both in the member's timezone.
- Birthdays on February 29 are celebrated on February 28 in other years.
- Birthdays missed while the bot was offline are announced once it's back.

## Commands

```commands
birthdays
```
