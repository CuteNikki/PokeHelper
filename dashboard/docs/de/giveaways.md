Verlos etwas, mit Regeln dafür, wer mitmachen darf. Der Bot zieht die Gewinner und sagt ihnen Bescheid.

## Im Dashboard

![Ein Giveaway im Dashboard starten](guide/giveaways)

1. Öffne deinen Server im [Dashboard](/dashboard) und wähl **Giveaways**.
2. Klick auf **Neues Giveaway**, mit dem Preis, dem Kanal, wie viele gewinnen und wie lange es läuft, oder wann es endet, mit Datum und Uhrzeit.
3. Füg eine Beschreibung, Regeln, Extra-Lose oder Preise nach Platz hinzu. Die Vorschau zeigt den Post so, wie Discord ihn zeigt.
4. Klick auf **Starten**, und es wird gepostet. Solange es läuft, kannst du es ändern, jetzt beenden oder abbrechen, und wenn es vorbei ist, neu ziehen.

## In Discord

1. Schreib `/giveaway start` mit dem Preis und wie lange es läuft.
2. Du bekommst einen Entwurf mit Vorschau, den nur du siehst. Füg eine Beschreibung, Regeln, Extra-Lose oder mehr Gewinner hinzu.
3. Klick auf **Starten**, und es wird gepostet.

![Ein gepostetes Giveaway mit Preis, Ende, Gewinnern und dem Button zum Mitmachen](discord/giveaway)

```settings
giveaway.settings
```

## Auf einer Nachricht, die schon da ist

Du verlost etwas in deiner eigenen Ankündigung? Rechtsklick darauf, **Apps > Giveaway** wählen, und Preis, Dauer und Emoji eintragen. Im Dashboard drückst du **Neues Giveaway**, wählst **Reaktionen auf deine Nachricht** und fügst den Link der Nachricht ein.

Beim Start reagiert der Bot auf die Nachricht, und alle, die mit demselben Emoji reagieren, sind dabei, auch die, die schon vorher reagiert haben. Deine Nachricht ändert er nie. Wenn die Zeit um ist, antwortet er darauf mit den Gewinnern und nimmt seine eigene Reaktion weg.

Regeln, Bonus-Lose und die Einstellungen für Gewinner funktionieren genauso. Der Bot muss im Kanal Reaktionen hinzufügen und Nachrichten senden können, und um jemandes Reaktion zu entfernen, wenn du die Person aus dem Giveaway nimmst, **Nachrichten verwalten**.

## Wer mitmachen kann

Mitglieder klicken auf **Mitmachen**. Passt eine Regel nicht, erfahren sie welche, und ab wann es geht, wenn es nur Zeit braucht. Beim Ziehen werden die Regeln nochmal geprüft, damit niemand gewinnt, der sie nicht mehr erfüllt.

**Extra-Lose** erhöhen die Chance für bestimmte Rollen, zum Beispiel deine Booster. Sie werden zusammengezählt: Wer zwei solche Rollen hat, bekommt beide, zusätzlich zum eigenen Los.

## Die Gewinner

Sie werden gezogen, wenn die Zeit um ist, unter dem Post gepingt und können eine DM und eine Rolle bekommen. Mit **Zeit zum Abholen** geht ein Preis, den niemand abholt, von selbst an jemand anderen.

## Währenddessen und danach

`/giveaway list` zeigt alle, um eins jetzt zu beenden, zu ändern, abzubrechen, nochmal zu ziehen oder zu löschen. Schneller geht es, wenn du den Post rechtsklickst und **Apps > Giveaway** wählst.

> Mit einem **Account-Alter** hältst du Accounts raus, die nur für das Giveaway erstellt wurden.

## Befehle

```commands
giveaways
```
