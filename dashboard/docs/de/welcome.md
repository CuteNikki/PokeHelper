Begrüß alle, die dazukommen, verabschiede, wer geht, und gib neuen Mitgliedern ihre ersten Rollen.

![Die Willkommensnachricht, als Mira beitritt, mit ihrem Bild](discord/welcome)

## Im Dashboard

1. Öffne deinen Server im [Dashboard](/dashboard) und wähl **Willkommen und Abschied**.
2. Wähl den Kanal.
3. Klick in der Nachricht auf das, was du ändern willst. Du siehst sie so, wie Discord sie zeigt, mit dir als Mitglied.
4. Speicher und klick dann auf **Beitritt simulieren**, um eine im Kanal zu posten. Niemand wird dabei gepingt.

## In Discord

In `/welcome-config settings` findest du alles an einem Ort, und `/welcome-config test` postet eine Nachricht zum Ausprobieren.

```settings
welcome.settings.welcome
```

Abschiedsnachrichten haben die gleichen Einstellungen und einen eigenen Kanal. Sie pingen niemanden.

## Platzhalter

Schreib einen in den Text, und er wird für jedes Mitglied ausgefüllt. Du kannst auch `#kanäle`, `@rollen` und `:emojis:` mit ihrem Namen schreiben, daraus werden echte.

```placeholders

```

Daten nehmen nach einem Doppelpunkt einen Stil, wie `{user.joinedAt:duration}`. Discord zeigt sie allen in ihrer eigenen Zeitzone und Sprache.

```styles

```

Zahlen können auch eine Reihenfolge zeigen: Aus `{memberCount:ordinal}` wird 1.284.

## Rollen für neue Mitglieder

**Beitrittsrollen** an der gleichen Stelle geben allen, die beitreten, eine Rolle. Müssen Mitglieder auf deinem Server erst die Regeln annehmen, bekommen sie die Rollen danach.

```settings
welcome.settings.roles
```

> Rollen mit Moderations- oder Adminrechten vergibt der Bot beim Beitritt nie. Sollen sich Mitglieder Rollen selbst aussuchen, nimm ein [Rollenmenü](/docs/role-menus).

## Befehle

```commands
welcome
```
