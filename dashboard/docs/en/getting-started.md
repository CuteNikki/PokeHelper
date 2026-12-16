Poke Helper starts with nothing turned on that could surprise your members. You add it, pick the features you want, and leave the rest alone.

## Add it to your server

1. [Add Poke Helper to Discord](/invite) and pick your server. You need the **Manage Server** permission there.
2. Leave the permissions it asks for checked. Each belongs to a feature, and [what needs which](#permissions) is listed below.
3. Open **Server Settings > Roles** in Discord and drag the bot's role above every role it should give out, like level rewards or birthday roles. Discord doesn't let a bot give roles that are above its own.

## Set up your first feature

Every feature has a command that opens its settings, as a panel with buttons and lists. Only you see the panel, and changes count right away.

A good one to start with is the counting game:

1. Type `/counting-config setup` and pick a channel.
2. Send `1` in it.

From there, pick what your server needs from the guides on this site. Welcome messages and leveling can also be changed in the [dashboard](/docs/dashboard), with more features to come.

## Turn a feature off

Each settings panel has a switch to turn its feature off. The settings stay, so turning it back on brings everything back the way it was.

## Languages

The bot answers everyone in their own Discord language, in English or German. Messages for everyone, like level ups, use the server's language.

## Permissions

| Permission                                         | What it's for                                                     |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| View Channels, Send Messages, Read Message History | Everything                                                        |
| Attach Files                                       | Rank cards, the Pokédex, transcripts and other pictures and files |
| Add Reactions                                      | Counting milestones, reaction menus and the starboard             |
| Manage Roles                                       | Level rewards, birthday roles, role menus and join roles          |
| Manage Channels                                    | Tickets and temporary voice channels                              |
| Connect, Move Members                              | Temporary voice channels                                          |
| Manage Messages                                    | Counting, sticky messages, reaction menus and `/purge`            |
| View Audit Log                                     | Saying who did something in logs and cases                        |
| Moderate, Kick and Ban Members                     | The moderation commands                                           |

> You can take permissions away for features you don't use. The bot tells you when one is missing.
