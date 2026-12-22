Save answers you give often, like the rules or how to join, and let members post them with `/tag` and a name.

## In the dashboard

![Making a tag in the dashboard](guide/tags)

Open your server in the [dashboard](/dashboard), pick **Tags**, then **New tag**. Give it a name and a text, and it works right away. On its page you can add pictures, buttons and boxes like in a [custom message](/docs/custom-messages), and the preview shows how it looks.

## In Discord

Type `/tag-config create` and fill in its name and text. `/tag-config edit` lists your tags, or opens one when you name it, to rename it, change its text or delete it.

```settings
tags.settings
```

A tag built with pictures, buttons or boxes on the dashboard is changed there, so nothing of it gets lost.

## Using a tag

Type `/tag` and pick one of the suggestions. Add someone with the `for` option to ping them, handy for answering the same question again. Anyone can use `/tag` unless you change that under [Permissions](/docs/dashboard#who-can-use-commands).

## Its own command

Turn on **Own command** for a tag, and members can type `/rules` right away in place of `/tag rules`, with the same `for` option. `/tag` still lists it. The tag's name can't be one the bot has a command for, like `help`.

It shows up under [Permissions](/docs/dashboard#who-can-use-commands) too, where you can pick who can use it. It doesn't follow what you set for `/tag`.

## Good to know

- Names can have letters, numbers, - and _. Spaces become -.
- Changes count right away: there's nothing to post.
- A server can have 50 tags.
- To turn all tags off, use the switch on the **Tags** page, on the overview, or at the top of `/tag-config edit`. They're kept until you turn them back on.

## Commands

```commands
tags
```
