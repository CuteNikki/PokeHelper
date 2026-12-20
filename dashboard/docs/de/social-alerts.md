Poste in einem Kanal, wenn ein YouTube- oder Twitch-Kanal ein Video hochlädt oder live geht, ein Kick-Kanal live geht, ein Bluesky-Konto postet, es neue Musik einer Künstlerin oder eines Künstlers gibt, ein Podcast eine neue Folge hat oder ein RSS- oder Atom-Feed etwas Neues hat, wie ein Blog, eine Nachrichtenseite, ein Mastodon-Konto oder die Steam-Neuigkeiten eines Spiels.

## Im Dashboard

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Social-Benachrichtigungen**. Füg eine hinzu, wähl, woher sie kommt, gib ein, wem sie folgt, und wähl den Kanal. Dann öffnet sich ihre Seite, auf der du ihre Nachrichten wie jede andere Nachricht des Bots änderst, mit Boxen, Bildern und Buttons, und einer Vorschau mit dem neuesten Video, Stream oder Beitrag von dem, dem sie folgt.

YouTube- und Twitch-Benachrichtigungen haben zwei Nachrichten: eine für neue Videos und eine für den Start eines Streams. **Beiträge** legt fest, ob sie Videos, Streams oder beides teilen. Kick hat nur Streams, deshalb haben seine Benachrichtigungen eine Nachricht, fürs Live-Gehen.

Musik-Benachrichtigungen teilen neue Alben, EPs und Singles. Ihr Button öffnet eine Seite mit dem Release in jeder Musik-App, wie Spotify, Apple Music und YouTube Music. Podcast-Benachrichtigungen teilen neue Folgen jedes Podcasts.

## In Discord

1. Schreib `/alert-config create` und wähl die `plattform`: YouTube, Twitch, Kick, Bluesky, Musik, Podcast oder einen RSS-Feed.
2. Gib die `quelle` ein: das `@Handle` oder den Link des YouTube-Kanals, den Namen des Twitch- oder Kick-Kanals, das Bluesky-Handle wie `name.bsky.social`, den Namen oder Apple-Music-Link der Künstlerin oder des Künstlers, den Namen, Apple-Podcasts-Link oder die Feed-Adresse des Podcasts oder die Adresse des Feeds.
3. Wähl den `kanal`, in dem sie postet, und eine `rolle` zum Pingen, wenn du willst.

`/alert-config settings` listet sie auf oder öffnet eine, wenn du sie angibst, um ihren Kanal, ihre Rolle oder das, was sie postet, zu ändern. Ihre Nachrichten änderst du im Dashboard.

```settings
socialAlerts.settings
```

## Platzhalter

Nachrichten können `{alert.title}` für den Titel oder den Text eines Beitrags nutzen, `{alert.url}` für den Link, `{alert.author}` dafür, wer es gepostet hat, `{alert.thumbnail}` für sein Bild, `{alert.game}` für das, was auf einem Twitch- oder Kick-Stream gespielt wird, `{alert.platform}` und `{alert.role}`, das die gewählte Rolle pingt. Die Platzhalter des Servers, wie `{server}`, gehen auch.

> Twitch und Kick werden alle 2 Minuten geprüft, YouTube alle 5, Bluesky, Podcasts und Feeds alle 10, Musik alle 15. Was schon draußen war, als du die Benachrichtigung erstellt hast, wird nie gepostet, und höchstens 3 neue Dinge werden auf einmal geteilt. Ein geplanter YouTube-Stream wird gepostet, wenn er startet.

Reddit braucht eigene Schlüssel des Bots, deshalb kommt es später. TikTok, Instagram und X lassen Bots keine Beiträge lesen.

## Befehle

```commands
social-alerts
```
