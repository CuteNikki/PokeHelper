Announcements, rules or info channels, posted by the bot and built from blocks. You can change them later without deleting anything.

## In the dashboard

![Posting a rules message from the dashboard](guide/custom-messages)

1. Open your server in the [dashboard](/dashboard), pick **Custom messages**, then **New message**.
2. Give it a name and a channel, and build it from texts, pictures, buttons and boxes, or start from an example. Pictures can be uploaded, or be a [drawn card](/docs/welcome) with your server's icon and name.
3. Look at the preview, then post it. Changes you save later stay a draft until you pick **Update**.

## Build one in Discord

1. Type `/message-config create` with a name and the channel it's for.
2. Add blocks: texts, pictures, dividers and rows of buttons. A text can have a picture or a button beside it.
3. Look at the preview, then post it.

![A posted custom message with texts, a divider and buttons](discord/custom-message)

```settings
customMessages.settings
```

## Buttons

A button can open a link, give or take a role, or show another of your messages, only to whoever clicked. That's handy for rules in a second language.

## Change it later

`/message-config edit` lists all your messages. You can also right-click a posted one and pick **Apps > Edit message**. Your changes stay a draft until you post them, and the message is edited where it is.

A server can have 25 messages. To make room, delete one you don't need to change anymore, like an old announcement, and keep its post: it stays in the channel with its pictures and link buttons, but its other buttons stop working.

## Copy a message

Right-click any message, like another bot's, and pick **Apps > Edit message** to copy it into a new one. Texts, pictures and link buttons come along, and you're told what couldn't.

> To let members react to a posted message for roles, add a [role menu](/docs/role-menus) to it.

## Commands

```commands
custom-messages
```
