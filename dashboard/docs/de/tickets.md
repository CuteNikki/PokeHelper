Private Gespräche zwischen einem Mitglied und deinem Team, mit einem Klick geöffnet.

## Im Dashboard

![Ein Ticket-Panel mit einem Typ im Dashboard erstellen](guide/tickets)

1. Öffne deinen Server im [Dashboard](/dashboard), wähl **Tickets** und dann **Neues Panel**.
2. Füg für jede Art von Ticket einen Typ hinzu, wie Support oder Meldungen, und zieh sie in die richtige Reihenfolge. Mit dem ersten wird das Panel gepostet.
3. Öffne einen Typ und wähl seine Team-Rollen und Fragen, wo sich seine Tickets öffnen und was beim Schließen passiert. Daneben siehst du, wie ein neues Ticket aussieht.
4. Unter **Nachricht** gestaltest du die Nachrichten selbst, die des Panels und die, mit der ein Ticket anfängt: Texte, Bilder, Boxen und weitere Buttons. Die Buttons zum Öffnen, Schließen und Übernehmen können überall hin, bleiben aber immer da.

## In Discord

1. Schreib `/ticket-config create` mit dem Kanal für das Panel und einem Namen.
2. Füg für jede Art von Ticket einen Typ hinzu, wie Support oder Meldungen. Mit dem ersten wird das Panel gepostet.
3. Öffne einen Typ und wähl seine **Team-Rollen**, die seine Tickets sehen und sich darum kümmern.
4. Füg bis zu fünf Fragen hinzu, wenn du vorher mehr wissen willst.

![Ein Ticket-Panel mit einem Button, um ein Ticket zu öffnen](discord/ticket-panel)

### Das Panel

```settings
tickets.config
```

### Jeder Typ

```settings
tickets.config.type
```

## Ein Ticket bearbeiten

![Ein neues Ticket mit Miras Antwort und den Buttons zum Schließen und Übernehmen](discord/ticket)

Das Team übernimmt ein Ticket mit seinem Button, damit alle wissen, wer sich kümmert. Im Ticket kann `/ticket` auch Leute hinzufügen und entfernen, es umbenennen, festlegen, wie dringend es ist, und ein Protokoll holen.

![Der Bot sagt, wer das Ticket übernommen hat](discord/ticket-claim)

Beim Schließen wird nach einem Grund gefragt, und das Ticket ist gesperrt. Es lässt sich wieder öffnen, bis sein Kanal gelöscht wird.

Du willst geschlossene Tickets lieber behalten? Wähl bei **Geschlossene Tickets kommen in** eine Kategorie, und ihre Kanäle ziehen dorthin um, weg von den offenen. Wird eins wieder geöffnet, zieht es zurück.

## Protokolle und Bewertungen

Mit einem **Log-Kanal** bekommst du von jedem geschlossenen Ticket ein Protokoll: eine Webseite, die wie Discord aussieht, mit den Bildern, und eine Textdatei. Mitglieder können auch eins per DM bekommen und die Hilfe mit 1 bis 5 Sternen bewerten.

`/ticket-stats` zeigt, wie viele Tickets es gab, wie schnell sie beantwortet und wie sie bewertet wurden.

> Discord erlaubt 500 Kanäle auf einem Server und 50 in einer Kategorie, geschlossene Tickets zählen mit. Ist kein Platz mehr, öffnet sich kein Ticket, und das Mitglied erfährt, warum. Tickets, die sich als **private Threads** öffnen, zählen bei beidem nicht mit.

## Befehle

```commands
tickets
```
