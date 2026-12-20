Mitglieder tragen ihren Geburtstag einmal ein, und jeder Server, den sie aussuchen, gratuliert ihnen, am Morgen in ihrer eigenen Zeitzone.

## Im Dashboard

![Geburtstagsglückwünsche im Dashboard einrichten](guide/birthdays)

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Geburtstage**. Such einen Kanal aus, und wenn du magst eine Rolle für den Tag, und speichere.

Die Nachricht schreibst du, wie du willst, mit Bildern, Buttons und einer [gezeichneten Karte](/docs/welcome). `{age.text}` setzt einen Satz über das Alter ein, den du auch selbst schreibst. Er fehlt bei Mitgliedern, die ihr Alter nicht zeigen.

## In Discord

1. Öffne `/birthday-config settings` und schalte **Geburtstage** ein.
2. Wähl den **Ankündigungskanal**.
3. Wähl eine **Geburtstagsrolle**, wenn du magst. Mitglieder haben sie an dem Tag.

![Miras Geburtstag, im Chat angekündigt](discord/birthday)

```settings
birthday.settings
```

## Für deine Mitglieder

Mit `/birthday` trägt man Datum und Zeitzone ein, auch in DMs. Jeder entscheidet selbst, ob das Alter gezeigt und auf welchen Servern gratuliert wird. Das geht genauso in den [eigenen Einstellungen](/dashboard/me/birthday) auf der Website.

## Gut zu wissen

- Die Rolle gibt es ab Mitternacht, die Nachricht kommt um 8 Uhr morgens, beides in der Zeitzone des Mitglieds.
- Wer am 29. Februar Geburtstag hat, wird in den anderen Jahren am 28. Februar gefeiert.
- Geburtstage, die der Bot verpasst hat, weil er offline war, holt er nach.

## Befehle

```commands
birthdays
```
