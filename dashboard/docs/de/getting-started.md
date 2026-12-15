Am Anfang ist bei Poke Helper nichts eingeschaltet, was deine Mitglieder überraschen könnte. Du fügst ihn hinzu, suchst dir Funktionen aus und lässt den Rest weg.

## Füg ihn zu deinem Server hinzu

1. [Füg Poke Helper zu Discord hinzu](/invite) und wähl deinen Server. Dafür brauchst du dort die Berechtigung **Server verwalten**.
2. Lass die Berechtigungen angehakt, die er möchte. Jede gehört zu einer Funktion, und [welche wofür ist](#berechtigungen), steht weiter unten.
3. Öffne in Discord **Servereinstellungen > Rollen** und zieh die Rolle des Bots über jede Rolle, die er vergeben soll, wie Level-Belohnungen oder die Geburtstagsrolle. Discord lässt Bots keine Rollen vergeben, die über ihrer eigenen stehen.

## Richte die erste Funktion ein

Jede Funktion hat einen Befehl, der ihre Einstellungen öffnet, mit Buttons und Listen. Nur du siehst sie, und Änderungen gelten sofort.

Gut zum Anfangen ist das Zählspiel:

1. Schreib `/counting-config setup` und wähl einen Kanal.
2. Schick dort eine `1`.

Danach suchst du dir aus den Anleitungen hier aus, was dein Server braucht. Einiges lässt sich auch im [Dashboard](/docs/dashboard) einstellen.

## Schalte eine Funktion aus

In den Einstellungen jeder Funktion gibt es einen Schalter. Ausgeschaltet behält sie alles, und wenn du sie wieder einschaltest, ist alles wie vorher.

## Sprachen

Der Bot antwortet allen in der Sprache, die sie in Discord eingestellt haben, auf Deutsch oder Englisch. Nachrichten für alle, wie Level-Ups, sind in der Sprache des Servers.

## Berechtigungen

| Berechtigung                                                    | Wofür                                                                  |
| --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Kanäle ansehen, Nachrichten senden, Nachrichtenverlauf anzeigen | Alles                                                                  |
| Dateien anhängen                                                | Rangkarten, Pokédex, Protokolle und andere Bilder und Dateien          |
| Reaktionen hinzufügen                                           | Meilensteine beim Zählen, Rollenmenüs mit Reaktionen und das Starboard |
| Rollen verwalten                                                | Level-Belohnungen, Geburtstagsrollen, Rollenmenüs und Beitrittsrollen  |
| Kanäle verwalten                                                | Tickets und temporäre Sprachkanäle                                     |
| Verbinden, Mitglieder verschieben                               | Temporäre Sprachkanäle                                                 |
| Nachrichten verwalten                                           | Zählen, Sticky-Nachrichten, Rollenmenüs mit Reaktionen und `/purge`    |
| Audit-Log einsehen                                              | In Logs und Fällen steht, wer etwas getan hat                          |
| Mitglieder im Timeout, kicken und bannen                        | Die Befehle der Moderation                                             |

> Berechtigungen für Funktionen, die du nicht nutzt, kannst du wegnehmen. Wenn eine fehlt, sagt der Bot es dir.
