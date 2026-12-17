Wer was geändert, gelöscht oder betreten hat, und wann. Hilft, wenn etwas schiefgegangen ist und es niemand gesehen hat.

## Im Dashboard

![Einen Log-Kanal im Dashboard wählen](guide/logs)

Mach einen Kanal, den nur dein Team sieht, öffne deinen Server im [Dashboard](/dashboard) und wähl **Server-Logs**. Mit einem **Standard-Log-Kanal** wird alles dort geloggt. Gib Gruppen, in denen viel los ist, einen eigenen Kanal, und schalte aus, was du nicht brauchst.

## In Discord

1. Mach einen Kanal, den nur dein Team sieht.
2. Öffne `/logs-config settings` und wähl ihn als **Standard-Log-Kanal**.
3. Wird es zu viel, gib Gruppen wie Nachrichten oder Sprachkanälen einen eigenen Kanal.
4. Schalte aus, was du nicht brauchst.

```settings
logs.settings
```

## Was geloggt werden kann

```settings
logs.settings.events
```

## Gut zu wissen

- Bei bearbeiteten Nachrichten siehst du, was raus und was dazu kam.
- Bei Nachrichten von vor dem letzten Neustart des Bots steht nicht, was darin stand.
- Nachrichten von Bots werden nicht geloggt.
- Der Button **IDs kopieren** ist für Handys da, auf denen sich Text nicht markieren lässt.

![Ein Log einer bearbeiteten Nachricht, mit dem, was raus- und reinkam](discord/log-edit)

> In den Logs steht, was deine Mitglieder geschrieben und gelöscht haben. Sag ihnen, dass du Nachrichten loggst, zum Beispiel in deinen Regeln.

## Befehle

```commands
logs
```
