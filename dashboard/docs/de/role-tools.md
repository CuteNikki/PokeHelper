Gib allen auf einmal eine Rolle, nimm sie wieder weg oder lass den Zufall jemanden auswählen.

## Viele Mitglieder auf einmal

`/rolle vergeben` gibt vielen Mitgliedern eine Rolle, `/rolle wegnehmen` nimmt sie ihnen weg. Wähl aus, um wen es geht:

- **Alle**, nur **Menschen** oder nur **Bots**
- **Mitglieder mit einer Rolle**, die du mit der Option `mit` auswählst
- **Mitglieder ohne Rollen**, beim Vergeben

`mit` grenzt auch die anderen ein, zum Beispiel auf Menschen, die eine bestimmte Rolle haben.

Bevor etwas passiert, sagt der Bot, um wie viele Mitglieder es geht, und fragt nach. Dann geht er sie im Hintergrund durch, was auf großen Servern eine Weile dauern kann. Die Nachricht zeigt, wie weit er ist, mit einem Button zum Abbrechen. Du kannst sie schließen: Wenn alles fertig ist, bekommst du eine DM. Auch wenn du den Befehl nochmal nutzt, siehst du den Stand.

- Auf einem Server kann immer nur eins davon laufen.
- Wer die Rolle schon hat, wird ausgelassen. Wurde abgebrochen oder der Bot neu gestartet, nutz den Befehl nochmal für die, die noch fehlen.
- Mitglieder, die die Regeln des Servers noch akzeptieren müssen, bekommen die Rolle nicht.
- Der Bot merkt sich nicht, wer eine Rolle hatte. Wegnehmen lässt sich also nicht rückgängig machen.

## Jemanden auslosen

`/rolle auslosen` lost Mitglieder mit einer Rolle aus, eins oder bis zu 25, und zeigt allen, wer es ist. Alle haben die gleiche Chance, und Bots werden ausgelassen. Wähl `@everyone`, um aus dem ganzen Server auszulosen.

Mit der Option `vergeben` bekommen die Ausgelosten auch eine Rolle.

## Im Dashboard

![Vielen Mitgliedern im Dashboard eine Rolle geben](guide/role-tools)

Unter **Rollen-Werkzeuge** im [Dashboard](/dashboard) geht das genauso, und du siehst, wie weit eine Änderung ist, auch wenn sie in Discord gestartet wurde. Wer ausgelost wurde, siehst dort nur du, es wird nicht in einem Kanal gepostet.

## Was es braucht

Du brauchst die Berechtigung **Rollen verwalten**, und die Rolle muss unter deiner höchsten Rolle und der des Bots sein. Rollen mit Moderations- oder Admin-Berechtigungen vergibt der Bot nicht, wegnehmen kann er sie aber.

Im Audit-Log von Discord steht als Grund, wer den Befehl genutzt hat.

## Befehle

```commands
role-tools
```
