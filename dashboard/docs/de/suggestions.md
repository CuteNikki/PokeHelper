Deine Mitglieder schlagen etwas vor, alle stimmen ab, und dein Team antwortet.

## Im Dashboard

![Vorschläge im Dashboard einrichten](guide/suggestions)

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Vorschläge**. Such einen Kanal aus und speichere, schon können deine Mitglieder loslegen. Wer antwortet, Threads und Grenzen sind auch dort.

## In Discord

1. Öffne `/suggestion-config settings` und wähl einen **Vorschlags-Kanal**.
2. Wähl **Team-Rollen**, die Vorschläge beantworten dürfen. Wer den Server verwalten darf, kann es immer.
3. Wird es zu viel, leg fest, wie viele **Vorschläge pro Mitglied** in einem Zeitraum erlaubt sind.

```settings
suggestions.settings
```

## Vorschlagen und abstimmen

`/suggest` öffnet ein Popup zum Schreiben. Der Vorschlag wird mit einer eigenen Nummer gepostet, und alle stimmen mit Buttons dafür oder dagegen. Stimmst du nochmal gleich ab, ist deine Stimme wieder weg.

![Ein geposteter Vorschlag mit seinen Stimmen](discord/suggestion)

## Antworten

Das Team klickt auf **Verwalten** und gibt einen Status, auf Wunsch mit Grund: angenommen, geplant, umgesetzt oder abgelehnt. Der Post ändert seine Farbe, und wer den Vorschlag gemacht hat, bekommt eine DM.

Über abgelehnte und umgesetzte Vorschläge kann man nicht mehr abstimmen. Mit einem anderen Status geht es wieder.

> Mit **Anonyme Vorschläge** können Mitglieder ihren Namen weglassen. Dein Team sieht trotzdem, wer es war.

## Befehle

```commands
suggestions
```
