Deine Mitglieder zählen zusammen in einem Kanal hoch, jede Zahl von jemand anderem. Klingt leicht, bis nach 150 jemand 152 schreibt.

## Im Dashboard

![Zählen im Dashboard einrichten](guide/counting)

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Zählen**. Such einen Kanal aus und speichere, schon geht das Spiel los. Leben, Mathe und die Seite auf der Website sind auch dort.

## In Discord

1. Schreib `/counting-config setup` und wähl einen Kanal. Am besten einen, der für nichts anderes da ist.
2. Schick dort eine `1`, um die erste Runde zu starten.
3. Wie streng das Spiel ist, änderst du mit `/counting-config settings`.

```settings
counting.settings
```

## So wird gespielt

- Man schickt immer nur eine Zahl. Wer zweimal hintereinander zählt, dessen Zahl wird entfernt, aber das kostet nie ein Leben.
- Ist **Mathe** an, zählt `6*7` als 42.
- Eine falsche Zahl kostet ein Leben. Ist das letzte weg, geht es wieder bei 0 los, und die Runde kommt in den Verlauf.
- Bei Meilensteinen wie 100, 250, 500 und 1000 kann der Bot mit 🎉 reagieren und ein Leben zurückgeben.

![Der Bot antwortet auf eine falsche Zahl, mit den übrigen Leben](discord/counting-wrong)

`/counting info` zeigt die aktuelle Runde und die Rekorde, `/counting leaderboard`, wer am meisten gezählt hat.

![Der aktuelle Lauf und die Rekorde von /counting info](discord/counting-info)

> Löscht oder bearbeitet jemand die letzte Zahl, postet der Bot sie nochmal. So kann niemand heimlich die Runde sabotieren.

## Auf der Website

Mit **Zählen auf der Website** in `/counting-config settings`, oder **Öffentliche Zählseite** im Dashboard, bekommt euer Spiel eine eigene Seite mit eurer höchsten Zahl, der aktuellen Runde und wer am meisten gezählt hat. Dein Server steht dann auch in den [Bestenlisten aller Server](/leaderboard), wo alle seinen Namen und sein Icon sehen. Es ist an, solange du es nicht ausschaltest.

Mit **Kurze Adresse** im Dashboard steht im Link ein Name, den du wählst, statt einer langen Zahl. Sie gilt auch fürs [Leveling](/docs/leveling).

Wer dort nicht mit Namen stehen will, drückt **Mich verstecken** in `/privacy` oder schaltet **Mich in Bestenlisten verstecken** in den [eigenen Einstellungen](/dashboard/me/privacy) ein. Der Platz bleibt, nur ohne Name und Bild.

## Gut zu wissen

- Zahlen, die geschickt wurden, während der Bot offline war, zählen trotzdem, sobald er zurück ist.
- Ist das Zählen ausgeschaltet, lässt der Bot den Kanal in Ruhe.
- `/counting-config reset` löscht das Spiel mit allen Statistiken. Das lässt sich nicht rückgängig machen.

## Befehle

```commands
counting
```
