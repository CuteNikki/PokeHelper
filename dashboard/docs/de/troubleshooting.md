Meistens liegt es an einer fehlenden Berechtigung oder an der Reihenfolge deiner Rollen.

## Der Bot vergibt eine Rolle nicht

Seine eigene Rolle muss unter **Servereinstellungen > Rollen** **über** der Rolle stehen, die er vergeben soll. Außerdem braucht er die Berechtigung **Rollen verwalten**.

## Ein Befehl wird nicht angezeigt

- Befehle, die Einstellungen ändern, sehen nur die, die sie benutzen dürfen, meistens alle mit **Server verwalten**. In der [Liste der Befehle](/docs/commands) steht, was man für welchen braucht.
- Vielleicht hat jemand den Befehl unter **Servereinstellungen > Integrationen** eingeschränkt, oder im Dashboard unter **Berechtigungen**.
- Wenn du Discord neu startest, lädt es die Liste der Befehle neu.

## Es wird nichts gepostet

Öffne die Einstellungen der Funktion. Schau, ob sie eingeschaltet ist, ob ein Kanal gewählt ist und ob der Bot ihn sehen, dort Nachrichten senden und Dateien anhängen darf. Die Berechtigungen eines Kanals zählen mehr als die der Rolle.

## Niemand bekommt XP

Leveling ist aus, bis du es in `/leveling-config settings` einschaltest. Fehlen nur manchen die XP, schau dir die Filter an: Ist **Nur diese Kanäle** oder **Nur diese Rollen** gesetzt, bleibt alles andere außen vor.

## Jemand hat sich verzählt und nichts ist passiert

Mit unbegrenzten Leben werden falsche Zahlen nur entfernt. Wie viele Fehler eine Runde übersteht, stellst du unter **Leben** in `/counting-config settings` ein.

## Im Log steht nicht, wer es war

Das kommt aus Discords Audit-Log, dafür braucht der Bot die Berechtigung **Audit-Log einsehen**.

## Der Bot war offline

Das meiste holt er nach, sobald er wieder da ist: Zahlen im Zählkanal, Geburtstage, Erinnerungen, Giveaways und abgelaufene Banns.

## Der Bot sagt, du stehst auf der Blacklist, oder verlässt deinen Server

Dann haben seine Entwickler dich oder den Server von ihm ausgeschlossen. In [Blacklist und Einspruch](/docs/blacklist) steht, was das heißt und wie du Einspruch einlegst.

## Es klappt immer noch nicht?

Benutz `/feedback` und schreib, welchen Befehl du benutzt hast und was er geantwortet hat. In [Fehler und Wünsche](/docs/feedback) steht, wie es dann weitergeht. Du kannst auch [ein Issue auf GitHub erstellen](https://github.com/CuteNikki/PokeHelper/issues).
