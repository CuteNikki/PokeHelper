Verwarnen, stummschalten, kicken und bannen, mit einem Verlauf, den dein ganzes Team sieht.

## Eingreifen

`/warn`, `/timeout`, `/kick` und `/ban` nehmen einen Grund und schicken ihn dem Mitglied per DM, außer du willst das nicht. Sie gehen sofort, ohne etwas einzurichten.

- Banns können von selbst enden: `/ban` mit einer Dauer wie `3d` oder `2w`.
- Jemanden, der nicht auf dem Server ist, bannst du mit der ID.
- `/purge` löscht bis zu 100 der neuesten Nachrichten in einem Kanal, oder davon nur die von einer Person.

Niemand kann etwas gegen den Eigentümer, sich selbst oder jemanden tun, dessen höchste Rolle nicht unter der eigenen steht.

## Fälle

Aus allem wird ein nummerierter Fall, auch wenn es über Discord selbst passiert. `/cases` zeigt den Verlauf von jemandem. Öffne einen Fall, um den Grund zu ändern, einen Timeout oder Bann früher oder später enden zu lassen oder ihn zu löschen.

![Die Fälle eines Mitglieds von /cases](discord/cases)

Alle Fälle eines Servers findest du auch im [Dashboard](/dashboard) unter **Moderationsfälle**. Dort kannst du sie nach Mitglied und Art durchsuchen und genauso ändern. Wie bei `/cases` sehen sie nur Mitglieder, die andere in den Timeout schicken dürfen.

Beim Ende verschieben `+1d` und `-2h` es, `3d` zählt ab jetzt, `never` macht einen Bann dauerhaft, und `0` beendet es sofort.

## Schneller

Rechtsklick jemanden und wähl **Apps > Moderation**. Du siehst, ob die Person stummgeschaltet oder gebannt ist, ihre Fälle und Buttons für alles.

> Ohne die Berechtigung **Audit-Log einsehen** kann der Bot aus dem, was über Discord selbst passiert, keine Fälle machen.

## Befehle

```commands
moderation
```
