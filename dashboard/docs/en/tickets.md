Private talks between a member and your team, opened from a panel with one click.

## In the dashboard

![Making a ticket panel with a type in the dashboard](guide/tickets)

1. Open your server in the [dashboard](/dashboard), pick **Tickets**, then **New panel**.
2. Add a type for each kind of ticket, like Support or Reports, and drag them into order. The panel is posted once you add the first one.
3. Open a type to pick its staff roles and questions, where its tickets open and what happens when they close. Beside it you see how a new ticket looks.
4. Make the messages your own under **Message**, both the panel's and the one a ticket starts with: texts, pictures, boxes and more buttons. The buttons that open, close and claim tickets can go anywhere, but always stay.

## In Discord

1. Type `/ticket-config create` with the panel's channel and a name.
2. Add a type for each kind of ticket, like Support or Reports. The panel is posted with the first one.
3. Open a type to pick its **Staff roles**, who see its tickets and handle them.
4. Add up to five questions, if you'd like to know more before a ticket opens.

![A ticket panel with a button to open a ticket](discord/ticket-panel)

### The panel

```settings
tickets.config
```

### Each type

```settings
tickets.config.type
```

## Handle a ticket

![A new ticket with Mira's answer and the buttons to close and claim it](discord/ticket)

Staff claim a ticket with its button, so everyone knows who's on it. In the ticket, `/ticket` can also add and remove people, rename it, set how urgent it is and get a transcript.

![The bot saying who claimed the ticket](discord/ticket-claim)

Closing asks for a reason and locks the ticket. It can be opened again until its channel is deleted.

Rather keep closed tickets around? Pick a category under **Closed tickets go to**, and their channels move there, out of the way of open ones. Opening one again moves it back.

## Transcripts and ratings

Set a **Log channel** to keep a transcript of each closed ticket: a web page that looks like Discord, with its pictures, and a text file. Members can get one by DM too, and be asked to rate the help from 1 to 5 stars.

`/ticket-stats` shows how many tickets there were, how fast they were answered and how they were rated.

> Discord allows 500 channels on a server and 50 in a category, closed tickets among them. When there's no room, no ticket opens, and the member is told why. Tickets that open as **private threads** don't count toward either.

## Commands

```commands
tickets
```
