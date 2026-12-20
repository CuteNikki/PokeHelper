Poste in einem Kanal, wenn ein YouTube- oder Twitch-Kanal ein Video hochlädt oder live geht, ein Bluesky-Konto postet oder ein RSS- oder Atom-Feed etwas Neues hat, wie ein Blog, eine Nachrichtenseite, ein Mastodon-Konto oder die Steam-Neuigkeiten eines Spiels.

## Im Dashboard

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Social-Benachrichtigungen**. Füg eine hinzu, wähl, woher sie kommt, gib ein, wem sie folgt, und wähl den Kanal. Dann öffnet sich ihre Seite, auf der du ihre Nachrichten wie jede andere Nachricht des Bots änderst, mit Boxen, Bildern und Buttons, und einer Vorschau mit dem neuesten Video, Stream oder Beitrag von dem, dem sie folgt.

YouTube- und Twitch-Benachrichtigungen haben zwei Nachrichten: eine für neue Videos und eine für den Start eines Streams. **Beiträge** legt fest, ob sie Videos, Streams oder beides teilen.

## In Discord

1. Schreib `/alert-config create` und wähl die `plattform`: YouTube, Twitch, Bluesky oder einen RSS-Feed.
2. Gib die `quelle` ein: das `@Handle` oder den Link des YouTube-Kanals, den Namen des Twitch-Kanals, das Bluesky-Handle wie `name.bsky.social` oder die Adresse des Feeds.
3. Wähl den `kanal`, in dem sie postet, und eine `rolle` zum Pingen, wenn du willst.

`/alert-config settings` listet sie auf oder öffnet eine, wenn du sie angibst, um ihren Kanal, ihre Rolle oder das, was sie postet, zu ändern. Ihre Nachrichten änderst du im Dashboard.

```settings
socialAlerts.settings
```

## Platzhalter

Nachrichten können `{alert.title}` für den Titel oder den Text eines Beitrags nutzen, `{alert.url}` für den Link, `{alert.author}` dafür, wer es gepostet hat, `{alert.thumbnail}` für sein Bild, `{alert.game}` für das, was auf einem Twitch-Stream gespielt wird, `{alert.platform}` und `{alert.role}`, das die gewählte Rolle pingt. Die Platzhalter des Servers, wie `{server}`, gehen auch.

> Twitch wird alle 2 Minuten geprüft, YouTube alle 5, Bluesky und Feeds alle 10. Was schon draußen war, als du die Benachrichtigung erstellt hast, wird nie gepostet, und höchstens 3 neue Dinge werden auf einmal geteilt. Ein geplanter YouTube-Stream wird gepostet, wenn er startet.

Kick und Reddit brauchen eigene Schlüssel des Bots, deshalb kommen sie später. TikTok, Instagram und X lassen Bots keine Beiträge lesen.

## Befehle

```commands
social-alerts
```
