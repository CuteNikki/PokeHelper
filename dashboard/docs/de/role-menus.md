Lass Mitglieder ihre Rollen selbst aussuchen, mit Buttons oder durch Reaktionen auf eine Nachricht.

## Mit Buttons

1. Schreib `/role-menu-config create` mit einem Namen und einem Kanal.
2. Füg die Rollen hinzu, jede mit ihrem Emoji. Mit der ersten wird das Menü gepostet.
3. Gib ihm einen Titel und eine Beschreibung. Jede Änderung ist sofort im Menü zu sehen.

![Ein Rollenmenü mit einem Button für jede Rolle](discord/role-menu)

## Mit Reaktionen

Rechtsklick eine Nachricht, die es schon gibt, wie deine Regeln, und wähl **Apps > Rollenmenü hinzufügen**. Mitglieder bekommen die Rolle, indem sie reagieren.

Eine Reaktion, die keine Rolle geben kann, wird wieder entfernt, mit einer DM, die sagt warum. Dafür braucht der Bot in dem Kanal **Nachrichten verwalten**.

```settings
roleMenu.settings
```

> Die Rolle des Bots muss unter **Servereinstellungen > Rollen** über den Rollen im Menü stehen.

## Befehle

```commands
role-menu
```
