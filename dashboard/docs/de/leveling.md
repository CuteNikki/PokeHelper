Mitglieder bekommen XP fürs Chatten und für Zeit in Sprachkanälen, steigen auf und können dafür Rollen bekommen. Jede Woche und jeden Monat gibt es eine neue Chance auf den ersten Platz.

## Im Dashboard

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Leveling**. Dort ist alles auf einer Seite: Level-Ups, Belohnungsrollen, Multiplikatoren, Sieger und welche Kanäle und Rollen XP geben.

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

![Ein Level-Up, im Chat angekündigt](discord/level-up)

## Sieger der Woche und des Monats

Neben der Bestenliste für immer gibt es eine, die jeden Montag neu anfängt, und eine ab jedem Ersten, beide um 00:00 UTC. Wer am meisten gesammelt hat, kann eine Rolle bekommen, die danach weiterwandert, und in einem Kanal deiner Wahl gefeiert werden.

![Miras Rangkarte von /rank](discord/rank)

> `/rank` und `/leaderboard` antworten mit einem Bild. Ein Button macht Text daraus, zum Beispiel für Screenreader.

## Auf der Website

Schalte im Dashboard **Öffentliche Bestenliste** ein, oder **Bestenliste auf der Website** in `/leveling-config settings`, und deine Bestenliste bekommt eine eigene Seite, insgesamt, für die Woche und für den Monat. Alle können sie öffnen, und `/leaderboard` bekommt einen Button dorthin. Vorher ist sie aus.

Dein Server steht dann auch in den [Bestenlisten aller Server](/leaderboard/leveling). Dort zählen die XP ohne Multiplikatoren, damit ein Server mit Multiplikatoren keinen Vorteil hat.

Wer dort nicht mit Namen stehen will, drückt **Mich verstecken** in `/privacy`. Der Platz bleibt, nur ohne Name und Bild.

## Befehle

```commands
leveling
```
