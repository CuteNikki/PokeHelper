Give something away, with rules for who can enter and winners who are drawn and told by the bot.

## In the dashboard

![Starting a giveaway from the dashboard](guide/giveaways)

1. Open your server in the [dashboard](/dashboard) and pick **Giveaways**.
2. Press **New giveaway**, with the prize, the channel, how many win and how long it runs, or a date and time it ends at.
3. Add a description, rules, bonus entries or prizes by place. The preview shows the post the way Discord will.
4. Press **Start**, and it's posted. While it runs you can change it, end it now or cancel it, and after it ends draw winners again.

## In Discord

1. Type `/giveaway start` with a prize and how long it runs.
2. You get a draft with a preview that only you see. Add a description, rules, bonus entries or more winners.
3. Press **Start**, and it's posted.

![A posted giveaway with its prize, end, winners and the button to join](discord/giveaway)

```settings
giveaway.settings
```

## On a message that's already there

Giving something away in your own announcement? Right-click it, pick **Apps > Giveaway**, and fill in the prize, how long it runs and the emoji. In the dashboard, press **New giveaway**, pick **Reactions on your message** and paste the message's link.

When it starts, the bot reacts to the message, and everyone who reacts with the same emoji is in, even those who reacted before. It never changes your message. When the time is up it replies to it with the winners and takes its own reaction off.

The rules, bonus entries and winner settings work the same. The bot needs to add reactions and send messages in the channel, and to take someone's reaction off when you remove them from the giveaway, **Manage Messages**.

## Who can enter

Members press **Join**. If they don't meet a rule, they're told which one, and when they will if it only takes time. The rules are checked again when the winners are drawn, so nobody wins who no longer meets them.

**Bonus entries** make winning more likely for some roles, like your boosters. They add up: someone with two bonus roles gets both, on top of their own entry.

## The winners

They're drawn when the time is up, pinged under the post, and can get a DM and a role. With a **Claim time**, a prize nobody claims goes to someone new by itself.

## While it runs, and after

`/giveaway list` shows all of them, to end one now, change it, cancel it, draw a winner again or delete it. Right-clicking the post and picking **Apps > Giveaway** gets you there faster.

> Set an **Account age** to keep out accounts that were only made for the giveaway.

## Commands

```commands
giveaways
```
