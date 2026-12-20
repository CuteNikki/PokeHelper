Gib dem Bot einen eigenen Avatar, Banner, Nickname und Über mich auf deinem Server.

## Im Dashboard

![Das Aussehen des Bots im Dashboard ändern](guide/bot-look)

Öffne deinen Server im [Dashboard](/dashboard) und wähl **Bot-Aussehen**. Lad Bilder hoch, gib einen Nickname oder ein Über mich ein und speichere. Das Profil daneben zeigt, wie Mitglieder es sehen.

## In Discord

Öffne `/bot-look-config settings`. Mit **Ändern** lädst du ein Bild hoch, oder du setzt darin den Haken, um zum globalen zurückzugehen. Mit **Bearbeiten** änderst du Nickname und Über mich.

```settings
botLook.settings
```

![Die Einstellungen fürs Bot-Aussehen in Discord](discord/bot-look)

## So funktioniert's

- Was du weglässt, behält das globale Aussehen des Bots, das mit den Jahreszeiten wechselt.
- GIFs bleiben animiert.
- Discord lässt Avatar und Banner nur ein paar Mal pro Stunde ändern. Wenn es Nein sagt, versuch es etwas später nochmal.
- Um seinen Nickname zu ändern, braucht der Bot die Berechtigung **Nickname ändern**. Das Team kann ihn auch in den Servereinstellungen ändern, wie bei allen anderen.
- `/bot-look-config reset` setzt alles auf das globale Aussehen zurück.

> Wird der Bot vom Server entfernt, vergisst Discord sein Aussehen dort.

## Befehle

```commands
bot-look
```
