Zeig Zahlen deines Servers in deiner Kanalliste, wie `Mitglieder: 269`. Der Bot erstellt Sprachkanäle, denen niemand beitreten kann, und hält ihre Namen aktuell.

## Im Dashboard

![Einen Statistik-Kanal im Dashboard hinzufügen](guide/stats-channels)

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Statistik-Kanäle**. Füg einen hinzu, wähl, was er zählt und in welche Kategorie er kommt, ändere seinen Namen, wenn du willst, und speichere. Der Bot erstellt den Kanal sofort.

## In Discord

1. Schreib `/stats-config create` und wähl, was er zählt: Mitglieder, Menschen, Bots, Boosts oder die Mitglieder einer Rolle.
2. Gib eine `rolle` an, wenn er die Mitglieder einer Rolle zählt, und eine `kategorie` dafür, wo er hinkommt.

`/stats-config settings` listet sie auf oder öffnet einen, wenn du ihn angibst, um zu ändern, was er zählt, oder seinen Namen.

```settings
statsChannels.settings
```

## Namen

Ein Name hat `{count}` dort, wo die Zahl steht, wie `Mitglieder: {count}`. Bei den Mitgliedern einer Rolle ist `{role}` der Name der Rolle, wie `{role}: {count}`.

> Discord lässt einen Kanal nur zweimal in 10 Minuten umbenennen. Deshalb schaut der Bot alle paar Minuten nach und benennt einen Kanal nur um, wenn sich seine Zahl geändert hat.

Wenn du den Sprachkanal in Discord löschst, wird auch der Statistik-Kanal gelöscht. Ausgeschaltet behalten sie ihren Namen, bis du sie wieder einschaltest.

## Befehle

```commands
stats-channels
```
