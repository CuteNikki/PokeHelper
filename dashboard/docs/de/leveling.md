Mitglieder bekommen XP fürs Chatten und für Zeit in Sprachkanälen, steigen auf und können dafür Rollen bekommen. Jede Woche und jeden Monat gibt es eine neue Chance auf den ersten Platz.

## Im Dashboard

![Leveling mit einer Belohnung im Dashboard einschalten](guide/leveling)

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Leveling**. Level-Ups, Belohnungsrollen, Multiplikatoren, Sieger und welche Kanäle und Rollen XP geben sind dort alle auf einer Seite.

**Bearbeiten** bei einer Nachricht führt zu dem, was in den Ankündigungen steht: eine für Level-Ups und je eine für den Wochen- und den Monatssieg. Sie können alles, was eine [eigene Nachricht](/docs/custom-messages) kann, mit mehreren Boxen, Bildern und Buttons, und eine [gezeichnete Karte](/docs/welcome) haben, etwa mit einem Balken bis zum nächsten Level. Neben den [Platzhaltern der Willkommensnachrichten](/docs/welcome) gehen darin diese:

- **Level-Up:** `{level}`, `{level.old}` und `{level.next}`, `{level.xp}` und `{level.missingXp}` bis zum nächsten Level, `{level.rank}` in der Bestenliste, `{level.channel}`, `{level.roles}` und `{level.rewards}`.
- **Wochen- und Monatssieg:** `{winner}` mit allem, was `{user}` hat, wie `{winner.avatar}`, dazu `{winner.xp}`, `{winner.totalXp}`, `{winner.level}` und `{winner.role}`. Außerdem `{second}` und `{third}` mit `.name` und `.xp`, `{ranking.members}`, `{ranking.xp}` und `{ranking}`.

`{level.rewards}` und `{ranking}` setzen Zeilen ein, die du unter der Nachricht selbst schreibst:

- **Rollen für ein Level** ist der Satz über `{roles}`, mit eigenem Wortlaut für eine Rolle und für mehrere. Er steht nur da, wenn es für das Level eine Rolle gibt.
- **Rangliste** ist, wie jede Zeile aussieht, mit `{position}` oder `{medal}`, `{user}` oder `{user.name}`, `{xp}`, `{level}` und `{totalXp}`. Lass weg, was du nicht brauchst, und such aus, wie viele Plätze sie hat, bis zu 10.

Ein Level-Up pingt die Person, um die es geht. Sonst pingen diese Nachrichten niemanden.

## In Discord

1. Öffne `/leveling-config settings` und schalte **Leveling** ein. Vorher ist es aus.
2. Wähl einen **Level-Up-Kanal**, oder lass ihn leer, damit Level-Ups dort stehen, wo sie passieren.
3. Füg **Level-Belohnungen** hinzu, wenn du Rollen vergeben willst. Wer das Level schon hat, bekommt sie auch.

```settings
leveling.settings
```

## So funktionieren XP

- Eine Nachricht gibt 15 bis 25 XP, höchstens einmal pro Minute. Spammen bringt also nichts.
- Eine Minute in einem Sprachkanal gibt so viel wie eine Nachricht, solange du nicht taub gestellt bist und noch jemand da ist, der es auch nicht ist. Der AFK-Kanal des Servers gibt nie XP.
- Multiplikatoren ändern das für Rollen und Kanäle. Passen mehrere, zählt der höchste.

90 Tage lang merkt sich der Bot, welche Nachrichten und welche Zeit in Sprachkanälen XP gegeben haben, und warum andere nicht. Was in einer Nachricht steht, speichert er nie. Deine kannst du mit `/privacy` herunterladen.

## Wer was gemacht hat

**Aktivität öffnen** auf der Seite Leveling im Dashboard zeigt, was Mitglieder in einem Zeitraum gemacht haben: in den letzten 24 Stunden, 3, 7 oder 30 Tagen, oder von einem Tag bis zu einem anderen. Dort stehen die Nachrichten, wie viele davon gezählt haben, die Zeit im Voice und die XP, jeweils im Verlauf, und eine Liste der Mitglieder, die sich danach sortieren lässt.

Öffne ein Mitglied, um jede Nachricht und jeden Abschnitt im Voice zu sehen, mit den XP dafür oder warum es keine gab: zu schnell geschrieben, in einem ignorierten Kanal, mit einer ignorierten Rolle, oder allein, mit ausgeschaltetem Ton oder im AFK-Kanal. Eine Nachricht öffnet sich dort in Discord, denn der Bot weiß nicht, was darin steht. Sehen können das nur Mitglieder mit **Server verwalten**.

![Ein Level-Up, im Chat angekündigt](discord/level-up)

## Sieger der Woche und des Monats

Neben der Bestenliste für immer gibt es eine, die jeden Montag neu anfängt, und eine ab jedem Ersten, beide um 00:00 UTC. Wer am meisten gesammelt hat, kann eine Rolle bekommen, die danach weiterwandert, und in einem Kanal deiner Wahl gefeiert werden.

![Miras Rangkarte von /rank](discord/rank)

> `/rank` und `/leaderboard` antworten mit einem Bild. Ein Button macht Text daraus, zum Beispiel für Screenreader.

## Auf der Website

Mit **Öffentliche Bestenliste** im Dashboard, oder **Bestenliste auf der Website** in `/leveling-config settings`, bekommt deine Bestenliste eine eigene Seite, insgesamt, für die Woche und für den Monat. Alle können sie öffnen, und `/leaderboard` bekommt einen Button dorthin. Sie ist an, solange du sie nicht ausschaltest.

Mit **Kurze Adresse** im Dashboard steht im Link ein Name, den du wählst, wie `/leaderboard/alabastia`, statt einer langen Zahl. Sie gilt auch fürs [Zählen](/docs/counting), und der Link mit der Zahl geht immer auch.

Dein Server steht dann auch in den [Bestenlisten aller Server](/leaderboard/leveling). Dort zählen die XP ohne Multiplikatoren, damit ein Server mit Multiplikatoren keinen Vorteil hat.

Wer dort nicht mit Namen stehen will, drückt **Mich verstecken** in `/privacy` oder schaltet **Mich in Bestenlisten verstecken** in den [eigenen Einstellungen](/dashboard/me/privacy) ein. Der Platz bleibt, nur ohne Name und Bild.

## Befehle

```commands
leveling
```
