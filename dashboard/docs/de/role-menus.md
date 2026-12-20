Lass Mitglieder ihre Rollen selbst aussuchen, mit Buttons oder durch Reaktionen auf eine Nachricht.

## Im Dashboard

![Ein Rollenmenü im Dashboard erstellen](guide/role-menus)

1. Öffne deinen Server im [Dashboard](/dashboard), wähl **Rollenmenüs** und dann **Neues Menü**.
2. Wähl Buttons oder Reaktionen und den Kanal, in dem der Bot das Menü postet. Reaktionen gehen auch auf einer Nachricht, die es schon gibt, wie deinen Regeln: Füg dafür ihren Link ein.
3. Füg die Rollen mit ihren Emojis hinzu, zieh sie in die richtige Reihenfolge und speicher. Die Vorschau zeigt das Menü so, wie Discord es zeigen wird.
4. Unter **Nachricht** gestaltest du die Nachricht selbst, mit Texten, Bildern, Boxen und weiteren Buttons. Die Liste der Rollen und ihre Buttons können überall hin, bleiben aber immer da.

## Mit Buttons

1. Schreib `/role-menu-config create` mit einem Namen und einem Kanal.
2. Füg die Rollen hinzu, jede mit ihrem Emoji. Mit der ersten wird das Menü gepostet.
3. Gib ihm einen Titel und eine Beschreibung. Jede Änderung ist sofort im Menü zu sehen.

![Ein Rollenmenü mit einem Button für jede Rolle](discord/role-menu)

## Mit Reaktionen

Schreib `/role-menu-config create` und wähl als Art **Reaktionen**, dann postet der Bot das Menü und reagiert darauf mit den Emojis seiner Rollen. Mitglieder bekommen eine Rolle, indem sie reagieren.

Für eine Nachricht, die es schon gibt, wie deine Regeln, mach einen Rechtsklick darauf und wähl **Apps > Rollenmenü hinzufügen**.

Eine Reaktion, die keine Rolle geben kann, wird wieder entfernt, mit einer DM, die sagt warum. Dafür braucht der Bot in dem Kanal **Nachrichten verwalten**.

```settings
roleMenu.settings
```

> Die Rolle des Bots muss unter **Servereinstellungen > Rollen** über den Rollen im Menü stehen.

## Befehle

```commands
role-menus
```
