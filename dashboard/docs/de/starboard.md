Die Nachrichten, die allen am besten gefallen haben, gesammelt in einem Kanal.

## Im Dashboard

![Das Starboard im Dashboard einrichten](guide/starboard)

Mach einen Kanal, in dem nur der Bot schreiben darf, öffne deinen Server im [Dashboard](/dashboard) und wähl **Starboard**. Such den Kanal, das Emoji und die Zahl der Sterne aus und speichere.

## In Discord

1. Mach einen Kanal dafür, in dem nur der Bot schreiben darf.
2. Öffne `/starboard-config settings` und wähl ihn als **Starboard-Kanal**.
3. Such das **Emoji** aus und wie viele Reaktionen es braucht.

```settings
starboard.settings
```

## So funktioniert es

- Hat eine Nachricht genug Sterne, kommt sie ins Starboard, mit ihren Bildern und einem Button zum Original.
- Mitglieder können ihr auch mit dem Button am Post einen Stern geben. Alle zählen nur einmal, egal wie.
- Die Zahl bleibt aktuell. Hat eine Nachricht wieder zu wenige Sterne oder wird gelöscht, verschwindet auch ihr Post.
- Der eigene Stern zählt nicht, und die von Bots auch nicht.

![Eine Nachricht auf dem Starboard, mit ihren Sternen und einem Button zum Original](discord/starboard)

> Soll ein Post weg? Lösch ihn. Er kommt nicht wieder, egal wie viele Sterne er noch bekommt.

## Befehle

```commands
starboard
```
