Speichere Antworten, die du oft gibst, wie die Regeln oder wie man beitritt, und lass Mitglieder sie mit `/tag` und einem Namen posten.

## Im Dashboard

![Einen Tag im Dashboard erstellen](guide/tags)

Öffne deinen Server im [Dashboard](/dashboard), wähl **Tags** und dann **Neuer Tag**. Gib ihm einen Namen und einen Text, dann funktioniert er sofort. Auf seiner Seite kannst du Bilder, Buttons und Boxen hinzufügen wie bei einer [eigenen Nachricht](/docs/custom-messages), und die Vorschau zeigt, wie er aussieht.

## In Discord

Schreib `/tag-config create` und füll Name und Text aus. `/tag-config edit` zeigt deine Tags oder öffnet einen, wenn du ihn nennst, um ihn umzubenennen, seinen Text zu ändern oder ihn zu löschen.

```settings
tags.settings
```

Ein Tag, der im Dashboard mit Bildern, Buttons oder Boxen gebaut wurde, wird dort geändert, damit nichts davon verloren geht.

## Einen Tag nutzen

Schreib `/tag` und wähl einen der Vorschläge. Mit der Option `für` pingst du jemanden dazu, praktisch, wenn dieselbe Frage wieder kommt. Alle können `/tag` nutzen, außer du änderst das unter [Berechtigungen](/docs/dashboard#wer-befehle-nutzen-kann).

## Eigener Befehl

Schalte bei einem Tag **Eigener Befehl** ein, und Mitglieder können direkt `/regeln` statt `/tag regeln` tippen, mit derselben Option `für`. In `/tag` steht er weiterhin. Der Name darf keiner sein, für den der Bot schon einen Befehl hat, wie `help`.

Er steht auch unter [Berechtigungen](/docs/dashboard#wer-befehle-nutzen-kann), wo du auswählst, wer ihn nutzen darf. Was du für `/tag` einstellst, gilt für ihn nicht.

## Gut zu wissen

- Namen können Buchstaben, Zahlen, - und _ haben. Leerzeichen werden zu -.
- Änderungen gelten sofort: Es gibt nichts zu posten.
- Ein Server kann 50 Tags haben.
- Alle Tags schaltest du mit dem Schalter auf der Seite **Tags**, in der Übersicht oder oben in `/tag-config edit` aus. Sie bleiben gespeichert, bis du sie wieder einschaltest.

## Befehle

```commands
tags
```
