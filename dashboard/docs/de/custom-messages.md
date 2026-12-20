Ankündigungen, Regeln oder Info-Kanäle, vom Bot gepostet und aus Blöcken gebaut. Du kannst sie später ändern, ohne etwas zu löschen.

## Im Dashboard

![Eine Regel-Nachricht im Dashboard posten](guide/custom-messages)

1. Öffne deinen Server im [Dashboard](/dashboard), wähl **Eigene Nachrichten** und dann **Neue Nachricht**.
2. Gib ihr einen Namen und einen Kanal und bau sie aus Texten, Bildern, Buttons und Boxen, oder fang mit einem Beispiel an. Bilder kannst du hochladen, oder du nimmst eine [gezeichnete Karte](/docs/welcome) mit Icon und Namen deines Servers.
3. Schau dir die Vorschau an und poste sie. Was du später speicherst, bleibt ein Entwurf, bis du **Aktualisieren** wählst.

## Eine in Discord bauen

1. Schreib `/message-config create` mit einem Namen und dem Kanal, in den sie soll.
2. Füg Blöcke hinzu: Texte, Bilder, Trenner und Reihen mit Buttons. Neben einem Text kann ein Bild oder ein Button stehen.
3. Schau dir die Vorschau an und poste sie.

![Eine gepostete eigene Nachricht mit Texten, einer Trennlinie und Buttons](discord/custom-message)

```settings
customMessages.settings
```

## Buttons

Ein Button kann einen Link öffnen, eine Rolle geben oder nehmen oder eine andere deiner Nachrichten zeigen, und zwar nur der Person, die klickt. Praktisch zum Beispiel für Regeln in einer zweiten Sprache.

## Später ändern

`/message-config edit` zeigt alle deine Nachrichten. Du kannst auch eine gepostete rechtsklicken und **Apps > Nachricht bearbeiten** wählen. Änderungen bleiben ein Entwurf, bis du sie postest, und die Nachricht wird an Ort und Stelle geändert.

Ein Server kann 25 Nachrichten haben. Brauchst du Platz, lösch eine, die du nicht mehr ändern musst, zum Beispiel eine alte Ankündigung, und behalte ihren Post: Er bleibt mit Bildern und Link-Buttons im Kanal, aber seine anderen Buttons funktionieren nicht mehr.

## Eine Nachricht kopieren

Rechtsklick irgendeine Nachricht, zum Beispiel von einem anderen Bot, und wähl **Apps > Nachricht bearbeiten**, um sie in eine neue zu kopieren. Texte, Bilder und Link-Buttons kommen mit, und du erfährst, was nicht ging.

> Sollen Mitglieder auf eine gepostete Nachricht für Rollen reagieren, füg ihr ein [Rollenmenü](/docs/role-menus) hinzu.

## Befehle

```commands
custom-messages
```
