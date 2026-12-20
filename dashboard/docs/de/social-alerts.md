Poste in einem Kanal, wenn ein YouTube-Kanal ein Video hochlädt, ein Bluesky-Konto postet oder ein RSS- oder Atom-Feed etwas Neues hat, wie ein Blog oder eine Nachrichtenseite.

## Im Dashboard

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Social-Benachrichtigungen**. Füg eine hinzu, wähl, woher sie kommt, gib ein, wem sie folgt, wähl den Kanal und vielleicht eine Rolle zum Pingen, und speichere. Der Bot schaut es beim Speichern nach.

## In Discord

1. Schreib `/alert-config create` und wähl die `plattform`: YouTube, Bluesky oder einen RSS-Feed.
2. Gib die `quelle` ein: das `@Handle` oder den Link des YouTube-Kanals, das Bluesky-Handle wie `name.bsky.social` oder die Adresse des Feeds.
3. Wähl den `kanal`, in dem sie postet, und eine `rolle` zum Pingen, wenn du willst.

`/alert-config settings` listet sie auf oder öffnet eine, wenn du sie angibst, um ihren Kanal, ihre Rolle oder ihre Nachricht zu ändern.

```settings
socialAlerts.settings
```

## Nachrichten

Eine Nachricht kann `{title}` für den Titel, `{url}` für den Link und `{author}` dafür nutzen, wer es gepostet hat. Ein Link zu einem Video oder Beitrag zeigt in Discord seine Vorschau.

> Der Bot schaut alle 10 Minuten nach. Was schon draußen war, als du die Benachrichtigung erstellt hast, wird nie gepostet, nur was danach kommt, und höchstens 3 neue Beiträge werden auf einmal geteilt.

Twitch, Kick und Reddit brauchen eigene Schlüssel des Bots, deshalb kommen sie später.

## Befehle

```commands
social-alerts
```
