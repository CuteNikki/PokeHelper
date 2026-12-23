# Changelog

Was es Neues bei Poke Helper gibt, das Neueste zuerst. Kleine Fehlerbehebungen stehen nicht dabei.

## 23. Dezember 2026

**[Modmail](/docs/modmail).** Mitglieder schreiben dem Team eines Servers, indem sie dem Bot eine DM schicken. Der Bot fragt erst, für welchen Server sie ist, dann bekommt jedes Gespräch seinen eigenen Thread in einem Kanal, den nur das Team sieht, und alles, was dort geschrieben wird, geht zurück. Änderungen, gelöschte Nachrichten, Antworten und Dateien kommen auf der anderen Seite an, Notizen mit `//` am Anfang bleiben im Team, und Gespräche lassen sich übernehmen, schließen, bewerten und als Protokoll behalten. Das Team kann mit `/modmail-staff write` auch zuerst schreiben oder jemanden blockieren. Eingerichtet wird es unter Modmail im Dashboard oder mit `/modmail-config settings`.

**Geschlossene [Tickets](/docs/tickets) in einer eigenen Kategorie behalten.** Wähl eine bei **Geschlossene Tickets kommen in**, und der Kanal eines Tickets zieht dorthin um, sobald es geschlossen ist, und zurück, wenn es wieder geöffnet wird. Und ist ein Server oder eine Kategorie voll, erfährt das, wer ein Ticket öffnen will.

**[Fehler melden und Funktionen wünschen](/docs/feedback).** Mit `/feedback` in Discord oder unter **Feedback** in deinen Einstellungen auf der Website sagst du den Entwicklern, was nicht klappt oder was du dir vom Bot wünschst. Du bekommst eine DM, wenn sie antworten oder wenn es behoben oder hinzugefügt ist, und kannst direkt dort zurückschreiben. Nur du und sie sehen es.

**[Blacklist und Einspruch](/docs/blacklist).** Nutzer und Server, die den Bot missbrauchen, können jetzt von ihm ausgeschlossen werden, für eine Weile oder für immer. Wer auf der Blacklist steht, erfährt warum und bis wann, und kann auf der Website einmal Einspruch einlegen. Für einen Server können das alle, die ihn verwalten. `/privacy` geht weiterhin für alle.

## 22. Dezember 2026

**[Bestenlisten](/docs/leveling), die neu anfangen, wann du willst.** Neben der wöchentlichen und der monatlichen kann ein Server jetzt eigene Runden haben, insgesamt bis zu 5, etwa alle 3 Tage oder alle 2 Wochen. Jede hat ihren eigenen Namen, eine Rolle für den Sieg und eine Ankündigung, und merkt sich, wer davor gewonnen hat. Du findest sie unter Leveling im Dashboard oder mit `/leveling-config rounds`.

**Sieh, wer [aktiv](/docs/leveling) war, in jedem Zeitraum.** Die neue Seite **Aktivität** unter Leveling im Dashboard zeigt Nachrichten, Zeit im Voice und XP der letzten 24 Stunden bis 30 Tage, oder zwischen zwei beliebigen Tagen, mit den aktivsten Mitgliedern. Öffne jemanden, um jede Nachricht zu sehen, und ob sie XP gebracht hat, zu schnell kam oder in einem ignorierten Kanal war. Was in Nachrichten steht, wird nie gespeichert.

**Tags mit eigenem Befehl.** Schalte bei einem [Tag](/docs/tags) **Eigener Befehl** ein, und Mitglieder können direkt `/regeln` statt `/tag regeln` tippen. Wer ihn nutzen darf, stellst du unter **Berechtigungen** ein, wie bei jedem anderen Befehl.

**Eine kurze Adresse für deine Bestenliste.** Wähl einen Namen für den Link, wie `/leaderboard/alabastia`, statt einer langen Zahl. Du findest sie unter **Kurze Adresse** auf den Seiten Leveling und Zählen im Dashboard, und Links mit der Zahl gehen weiterhin.

**Finde einen Server in den [Bestenlisten](/leaderboard).** Such alle Server mit einer öffentlichen Bestenliste nach Namen, und spring in einer langen direkt zu einer Seite.

**Was am meisten genutzt wird, auf der [Statusseite](/status).** Befehle, Buttons und Menüs auf allen Servern zusammen, von den letzten 24 Stunden bis zu den letzten 12 Monaten, mit den meistgenutzten Befehlen und Funktionen. Verfügbarkeit und Ping stehen jetzt zuerst.

**Eine aufgeräumtere Website.** Auf der Startseite kannst du gleich eine Runde "Wer ist dieses Pokémon?" spielen, und an ihrem Ende wechselt der Himmel, dieser Changelog hat Karten, die [Fragen und Antworten](/faq) klappen auf, und die [Anleitungen](/docs) beginnen mit den ersten Schritten.

**Steuerung für die Videos in den [Anleitungen](/docs).** Zieh an der Zeitleiste, ändere das Tempo oder schau im Vollbild. Die Farben sehen jetzt aus wie im Dashboard, im dunklen Design nicht mehr fast schwarz.

## 21. Dezember 2026

**[Rollen-Werkzeuge](/docs/role-tools).** Ändere eine Rolle für viele Mitglieder auf einmal: `/rolle vergeben` und `/rolle wegnehmen` gehen für alle, Menschen, Bots, Mitglieder mit einer anderen Rolle oder Mitglieder ohne Rollen. Der Bot sagt, um wie viele es geht, und fragt erst nach. Dann läuft es im Hintergrund, mit Fortschritt und einem Button zum Abbrechen. `/rolle auslosen` lost Mitglieder mit einer Rolle aus und kann ihnen eine andere geben, zum Beispiel für einen kleinen Preis. Das alles geht auch im Dashboard.

## 20. Dezember 2026

**[Social-Benachrichtigungen](/docs/social-alerts).** Poste in einem Kanal, wenn ein YouTube- oder Twitch-Kanal ein Video hochlädt oder live geht, ein Kick-Kanal live geht, ein Bluesky-Konto postet, es neue Musik gibt, ein Podcast eine neue Folge hat oder ein RSS- oder Atom-Feed etwas Neues hat, wie ein Blog oder eine Nachrichtenseite. Musik-Posts verlinken eine Seite mit dem Release in jeder Musik-App, auch Spotify. Jede Benachrichtigung hat ihre eigene Seite im Dashboard, auf der ihre Nachrichten wie jede andere Nachricht des Bots gemacht werden, mit Boxen, Bildern, Buttons und Platzhaltern wie `{alert.title}`, und einer Vorschau mit dem neuesten Video oder Stream. YouTube- und Twitch-Benachrichtigungen haben eine Nachricht für neue Videos und eine fürs Live-Gehen, und du wählst, ob sie Videos, Streams oder beides teilen. Twitch und Kick werden alle 2 Minuten geprüft, YouTube alle 5. Richte sie mit `/social-einstellungen` oder im Dashboard ein.

**[Statistik-Kanäle](/docs/stats-channels).** Zeig Zahlen deines Servers in deiner Kanalliste, wie `Mitglieder: 269`. Wähl Mitglieder, Menschen, Bots, Boosts oder die Mitglieder einer Rolle, und schreib den Namen selbst, mit `{count}` dort, wo die Zahl steht. Der Bot erstellt einen Sprachkanal, dem niemand beitreten kann, und hält seinen Namen alle paar Minuten aktuell. Richte sie mit `/statistik-einstellungen` oder im Dashboard ein.

**[Tags](/docs/tags).** Speicher Antworten, die du oft gibst, wie die Regeln oder wie man beitritt, und lass Mitglieder sie mit `/tag` und einem Namen posten. Gib mit `für` jemanden an, um ihn zu pingen. Erstell sie mit `/tag-einstellungen` oder im Dashboard, wo ein Tag Bilder, Buttons und Boxen haben kann wie eine eigene Nachricht.

**[Das eigene Aussehen des Bots auf deinem Server](/docs/bot-look).** Gib Poke Helper auf deinem Server ein eigenes Profilbild, Banner, einen Nickname und ein Über mich, mit `/bot-aussehen-einstellungen` oder im Dashboard, das eine Vorschau seines Profils zeigt.

**Alles in derselben Reihenfolge.** `/hilfe`, die Anleitungen, das Menü Funktionen und das Dashboard zeigen jetzt alles, was der Bot kann, in denselben fünf Gruppen mit denselben Namen: Pokémon und Spaß, Community, Nachrichten, Server und Persönlich.

## 19. Dezember 2026

**Eine hilfreichere Übersicht.** Die Übersicht eines Servers im Dashboard beginnt mit dem, was dich braucht: Vorschläge, die auf eine Antwort warten, Tickets, die niemand übernommen hat, Gewinnspiele, die nie gestartet wurden, und Funktionen, die an sind, aber nichts tun. Darunter siehst du die letzten 7 Tage auf einen Blick, die neuesten Fälle und Änderungen, und Buttons, mit denen du direkt ein Gewinnspiel startest oder eine Nachricht schreibst. Die Funktionen darunter brauchen weniger Platz, eine Zeile pro Funktion.

**[Insights](/docs/dashboard) für deinen Server.** Sieh, wie viele Befehle, Buttons und Menüs genutzt wurden, wie viele Nachrichten geschrieben wurden und wie viele Mitglieder beigetreten und gegangen sind, von den letzten 24 Stunden bis zu den letzten 12 Monaten, jeweils verglichen mit der Zeit davor. Listen zeigen die meistgenutzten Befehle und Funktionen und die aktivsten Mitglieder und Kanäle.

**[Moderationsfälle](/docs/moderation) im Dashboard.** Alle Verwarnungen, Timeouts, Kicks und Banns eines Servers, nach Art gefiltert oder nach Mitglied gesucht. Jeder Fall hat seine eigene Seite, auf der du den Grund ändern, das Ende eines Timeouts oder Banns verschieben, ihn vorzeitig aufheben oder den Fall löschen kannst. Nur Mitglieder, die andere moderieren dürfen, sehen sie.

**[Wer welchen Befehl nutzen darf](/docs/dashboard), im Dashboard.** Wähl die Rollen, Mitglieder und Kanäle für alle Befehle auf einmal, oder gib einem Befehl eigene Einstellungen. Das ist dasselbe wie Servereinstellungen > Integrationen in Discord, nur leichter zu finden. Melde dich einmal ab und wieder an, damit das Dashboard sie für dich ändern darf.

**[Sehen, wer was geändert hat](/docs/dashboard).** Die neue Seite **Verlauf** zeigt jede Änderung an den Einstellungen deines Servers aus den letzten 90 Tagen, ob im Dashboard oder in Discord, mit wer sie gemacht hat und wie jede Einstellung vorher und nachher war. Filtern kannst du nach Seite oder Person.

**Vorschläge im Dashboard beantworten.** Geh alle Vorschläge deines Servers durch, gib jedem einen Status und einen Grund, oder lösch die, die du nicht mehr brauchst, auch alle mit einem Status auf einmal. In Discord macht `/suggestion-config list` dasselbe.

**[Gewinnspiele auf jeder Nachricht](/docs/giveaways).** Ein Gewinnspiel kann auf einer Nachricht laufen, die schon da ist, etwa einer Ankündigung, und Mitglieder machen mit, indem sie mit dem Emoji reagieren, das du aussuchst.

**Festlegen, wann ein Gewinnspiel endet.** Statt wie lange es läuft, kann ein Gewinnspiel auch zu einem Datum und einer Uhrzeit enden, die du aussuchst. Dauern gibst du im Dashboard in Tagen, Stunden und Minuten ein, und ein Entwurf behält sein geplantes Ende, bis er gestartet wird.

**Wie viel Poke Helper genutzt wird, auf der [Startseite](/) und der [Statusseite](/status).** Wie viele Server es sind und wie viele Mitglieder sie haben, und wie viele Befehle und Nutzungen es gab, heute und insgesamt. Große öffentliche Server, die den Bot nutzen, stehen auch auf der Startseite.

**Die Anleitung zu jeder Seite.** Der Button **Doku** oben auf jeder Dashboard-Seite öffnet ihre Anleitung in einem neuen Tab.

**Ein Menü auf dem Handy.** Auf der Website öffnet dein Bild rechts alles an einem Ort: dein Konto, die Anleitungen, die Sprache und das Design.

## 17. Dezember 2026

**Bestenlisten stehen für jeden Server auf der Website.** Bestenlisten für Leveling und Zählen sind jetzt von Anfang an öffentlich, damit dein Server in den [Bestenlisten](/leaderboard) steht und mit den anderen verglichen wird. Ausschalten kannst du sie mit **Öffentliche Bestenliste** und **Öffentliche Zählseite** im Dashboard. Mitglieder können sich weiterhin mit `/privacy` verstecken.

**Gezeichnete Karten.** Ein Bild, das für jedes Mitglied gemacht wird, mit seinem Avatar und Namen darauf, für Willkommens-, Abschieds-, Level-Up-, Sieger- und Geburtstagsnachrichten. Eigene Nachrichten können eine über deinen Server haben. Fang mit einem von 8 Looks an und ändere im [Karten-Designer](/docs/welcome) des Dashboards alles: Form, Aufbau, Hintergrund, Muster, Schriften, Farben und Schatten, dazu einen Fortschrittsbalken, eine große Zahl, Chips und ein Bild in der Ecke, wenn du magst. In Discord wählt `/welcome-config settings` einen Look.

**Gesperrte Emojis machen keine Nachrichten mehr kaputt.** Verliert ein Server die Boosts, die ein Emoji braucht, sperrt Discord es und nimmt es weder auf Buttons noch als Reaktion. Poke Helper postet dann ohne es, bis die Boosts zurück sind: Ein Button behält seine Beschriftung oder zeigt den Namen des Emojis, Rollenmenüs nehmen stattdessen eine Zahl oder einen Buchstaben, und das Starboard nimmt ⭐. Deine Einstellungen behalten das Emoji, und das Dashboard markiert es mit einem Schloss.

**Platzhalter in Buttons.** Buttons in Willkommens-, Abschieds-, Level-Up-, Geburtstags- und Ticket-Nachrichten können Platzhalter in Beschriftung und Link haben, etwa **Profil von {user.name}**. Das Dashboard zeigt sie ausgefüllt und warnt vor denen, die ein Button nicht zeigen kann.

**Verfügbarkeit und Ping-Verlauf auf der [Statusseite](/status).** Neben dem, ob der Bot gerade online ist, zeigt sie, wie viel von jedem der letzten 90 Tage er online war, und seinen Ping über den letzten Tag. Zeig auf einen Tag oder Zeitpunkt oder tippe ihn an, um ihn zu sehen.

**Ein neuer Look für das Maskottchen.** Weicher und runder, mit hellerem Bauch und größeren Augen, im Profilbild des Bots und auf der Website.

**Videoanleitungen in der [Doku](/docs/welcome).** Jede Funktion, die du im Dashboard einrichtest, hat auf ihrer Seite ein kurzes Video mit Untertiteln, das zeigt, wie es geht, in deiner Sprache und im Design der Seite. Es läuft wie ein GIF, solange du hinschaust, und lässt sich anhalten.

**Die Website geht mit den Jahreszeiten.** Wie beim Profilbild des Bots ändern sich Himmel und Hügel mit der Jahreszeit, mit Schnee, fallendem Laub, Fledermäusen oder Herzen, und das Maskottchen trägt den gleichen Hut.

**[Deine eigenen Einstellungen](/docs/dashboard) auf der Website.** Alles, was dir gehört und nicht einem Server, hat seinen eigenen Platz im Dashboard: Erinnerungen setzen und ändern, deinen Geburtstag eintragen und aussuchen, wo gratuliert wird, Freundescodes speichern und weggehen oder zurückkommen. Du öffnest es mit **Deine Einstellungen** in der Serverliste oder im Menü hinter deinem Bild.

**Deine Daten auf der Website.** Unter **Datenschutz & Daten** kannst du dich in den Bestenlisten verstecken, alles herunterladen, was der Bot über dich gespeichert hat, oder alles löschen, ohne `/privacy`.

**Vorschauen für geteilte Links.** Ein Link zur Website zeigt beim Teilen ein Bild davon, was auf der Seite ist, etwa die Bestenliste eines Servers mit den besten Mitgliedern, den Status des Bots oder eine Anleitung.

## 16. Dezember 2026

**[Giveaways](/docs/giveaways) im Dashboard.** Richte ein Giveaway mit Regeln, Extra-Losen und Preisen nach Platz ein, sieh seinen Post so, wie Discord ihn zeigt, und starte es, wenn es fertig ist. Laufende kannst du ändern, beenden oder abbrechen, und für beendete neu ziehen.

**Bestenlisten von der Übersicht aus.** Unter dem Server oben in der Übersicht findest du die Leveling- und Zähl-Bestenlisten des Servers auf der Website, sobald sie öffentlich sind.

**Alle Emojis des Bots, in einer Auswahl wie bei Discord.** Neben den blauen Icons kannst du jetzt auch die grauen für Buttons, die Typ-Icons und die Schalter auswählen, und Buttons und Rollenmenüs können sie haben. Die Emoji-Auswahl zeigt alles in einer Liste, mit einer Leiste an der Seite, um zwischen den Bereichen zu springen, und dem Namen des Emojis, auf das du zeigst, darunter.

**[Eigene Nachrichten](/docs/custom-messages) im Dashboard.** Schreib Regeln, Ankündigungen oder Infos mit hochgeladenen Bildern und Buttons, sieh sie so, wie Discord sie zeigt, und poste oder aktualisier sie, wenn sie fertig sind. Beim Löschen kann ihr Post jetzt im Kanal bleiben, was Platz für neue schafft.

**[Rollenmenüs](/docs/role-menus) im Dashboard.** Erstell Menüs mit Buttons oder Reaktionen, zieh ihre Rollen in die richtige Reihenfolge und gestalte ihre Nachricht selbst, mit Texten, Bildern und weiteren Buttons, wo du willst. Menüs mit Reaktionen brauchen keine Nachricht von dir mehr, der Bot kann selbst eine posten.

**[Tickets](/docs/tickets) im Dashboard.** Richte Panels und ihre Ticket-Typen ein, zieh die Typen in die richtige Reihenfolge, wähl Team und Fragen, und gestalte das Panel und die erste Nachricht eines Tickets selbst, mit Texten, Bildern und weiteren Buttons, wo du willst.

**[Zählen](/docs/counting) im Dashboard.** Starte ein Spiel, indem du einen Kanal aussuchst, und stell Leben, Regeln und seine Seite auf der Website ein.

**[Leveling](/docs/leveling) im Dashboard.** Schalte es ein und wähl Belohnungsrollen, Multiplikatoren, Siegerrollen und welche Kanäle und Rollen XP geben. Auch die Nachrichten für Level-Ups und für den Wochen- und Monatssieg kannst du selbst gestalten, mit Bildern und Buttons.

**[Bestenlisten auf der Website.](/docs/leveling)** Server können ihrer Leveling-Bestenliste eine eigene Seite geben, die alle sehen können. Sie ist aus, bis du sie einschaltest, und Mitglieder können sich mit `/privacy` verstecken.

**[Welcher Server hat am weitesten gezählt?](/leaderboard)** Server können auch ihr [Zählspiel](/docs/counting) auf die Website stellen, mit ihren Rekorden und wer am meisten gezählt hat, und stehen dort mit allen anderen in der Rangliste. Öffentliche Leveling-Bestenlisten sind [nach XP sortiert](/leaderboard/leveling), ohne Multiplikatoren, damit es für alle Server fair ist.

**[Server-Logs](/docs/logs) im Dashboard.** Such aus, was wohin geloggt wird, jedes mit eigenem Schalter.

**[Starboard](/docs/starboard) im Dashboard.** Such den Kanal, das Emoji und die Zahl der Sterne aus.

**[Vorschläge](/docs/suggestions) im Dashboard.** Such ihren Kanal aus, wer sie beantwortet und wie viele jedes Mitglied machen kann.

**[Geburtstage](/docs/birthdays) im Dashboard.** Such den Kanal und die Rolle für den Tag aus, und schreib deine eigene Geburtstagsnachricht, mit Bildern und Buttons.

**[Temporäre Sprachkanäle](/docs/temporary-voice) im Dashboard.** Ändere alle Beitrittskanäle an einem Ort, und sieh gleich, wie die neuen Kanäle heißen.

**[Sticky-Nachrichten](/docs/sticky-messages) im Dashboard.** Füg die Nachrichten hinzu, die unten im Kanal bleiben, ändere oder entferne sie, mit einer Vorschau von jeder.

**Mehrere Rollen.** Den Satz über die Rollen eines Levels kannst du für eine Rolle und für mehrere unterschiedlich schreiben.

**Mehr Beispiele.** Jede Nachricht im Dashboard hat mehr Beispiele zum Anfangen, von einer leisen Zeile bis zur Trainerkarte, und die Zeilen von Ranglisten, Level-Belohnungen und dem Alter haben eigene, wie Medaillen für die besten 3.

**Willkommen und Abschied getrennt.** [Willkommens- und Abschiedsnachrichten](/docs/welcome) haben im Dashboard eigene Seiten und Schalter, und die Beitrittsrollen stellst du auf der Seite Willkommen ein.

**Schalter auf der Übersicht.** Schalte jede Funktion direkt auf ihrer Karte im Dashboard aus und wieder ein, und öffne von dort ihre Anleitung.

Im Nachrichten-Editor schreibt es sich leichter:

- Formatierungen, Emojis, Erwähnungen und Daten aus der Leiste über dem Text, und Vorschläge beim Tippen von `#`, `@`, `:` oder `{`.
- Listen gehen mit Enter weiter und werden mit Tab eingerückt.
- Buttons können eine deiner eigenen Nachrichten zeigen, nur für die Person, die klickt, und ein Emoji haben.

## 15. Dezember 2026

**Eine Website und ein Dashboard.** Poke Helper hat jetzt eine eigene Seite, mit einer [Anleitung](/docs) für jede Funktion, allen Befehlen, einer Suche, diesem Changelog, [häufigen Fragen](/faq) und einer [Statusseite](/status).

- Melde dich im [Dashboard](/dashboard) mit Discord an, um Willkommens- und Abschiedsnachrichten ohne Befehle zu ändern. Weitere Einstellungen folgen.
- Der neue Nachrichten-Editor zeigt die Nachricht schon beim Tippen so, wie Discord sie zeigen wird. Ihre Teile sind eine Liste, die du verschieben kannst.
- Nachrichten können mehrere Boxen haben, jede mit eigener Farbe und eigenem Spoiler, und Texte, Bilder und Buttons außerhalb davon, wie in Discord selbst.
- Kopier jede Nachricht in eine neue eigene Nachricht, über **Apps > Nachricht bearbeiten** oder mit `/message-config create`.

## 11. Dezember 2026

**[Eigene Nachrichten](/docs/custom-messages).** Das Team baut mit `/message-config` Nachrichten aus Texten, Bildern, Trennlinien und Buttons, postet sie und bearbeitet sie später. Buttons können Links öffnen, Rollen geben oder nehmen oder eine andere Nachricht zeigen.

## 10. Dezember 2026

**[Rollenmenüs](/docs/role-menus) mit Reaktionen.** Ein Rollenmenü kann jetzt Reaktionen auf einer Nachricht nutzen, die es schon gibt, wie einem Regel-Post, und wer seine Reaktion zurücknimmt, kann die Rolle wieder verlieren. Beschreibungen dürfen bis zu 3.000 Zeichen lang sein, für Regeln.

## 8. Dezember 2026

**Beitrittsrollen.** Neue Mitglieder und Bots bekommen Rollen, wenn sie beitreten, auch die, die beigetreten sind, während der Bot offline war. Das Team kann sie auch allen geben, die schon da waren.

## 5. Dezember 2026

**Übersichtlichere Nachrichten.** Die Nachrichten des Bots listen ihre Angaben als Name und Wert, Befehle in seinen Texten lassen sich anklicken, und `/help` zeigt jede Kategorie mit ihren Befehlen. `/counting info` zeigt die letzten Meilensteine und das Tempo einer Runde, und Giveaways, Fälle und `/botinfo` sehen neu aus.

## 4. Dezember 2026

- **[Vorschläge](/docs/suggestions).** `/suggest` postet eine Idee zum Abstimmen, mit Thread und auf Wunsch anonym. Das Team gibt ihr einen Status mit Begründung, sieht, wer abgestimmt hat, und kann begrenzen, wie viele Vorschläge jedes Mitglied macht.
- **[Abwesend](/docs/away).** `/afk` sagt allen, die dich erwähnen, dass du nicht da bist, auf jedem Server. Deine nächste Nachricht meldet dich zurück und zeigt, wer dich inzwischen erwähnt hat.

## 2. Dezember 2026

- **[Tickets](/docs/tickets).** Mitglieder öffnen Tickets über ein Panel und beantworten vorher ein paar Fragen, als privaten Kanal oder Thread mit dem Team. Tickets lassen sich übernehmen, schließen, wieder öffnen und bewerten, haben ein Protokoll und schließen sich von selbst, wenn niemand schreibt. `/ticket-stats` zeigt Antwortzeiten, Bewertungen und wer im Team am meisten zu tun hat.
- **[Willkommens- und Abschiedsnachrichten](/docs/welcome)**, mit Platzhaltern wie dem Namen des Mitglieds und der Mitgliederzahl, eingerichtet mit `/welcome-config`.

## 1. Dezember 2026

**Pokédex.** Listen mit mehr als 25 Spielen, wie die Attacken von Pikachu, haben Seiten.

## 29. November 2026

**[Aktionen](/docs/actions).** `/react` zeigt, wie du dich fühlst, und `/interact` macht etwas mit jemandem, wie eine Umarmung, mit einem GIF, einem Button zum Zurückgeben und wie oft es schon passiert ist. Beides gibt es auch im **Apps**-Menü eines Namens oder einer Nachricht.

## 10. November 2026

**Nutzer- und Serverinfo.** `/userinfo` zeigt das Konto, die Rollen und Abzeichen von jemandem und dem Team auch die Fälle, auch über das Menü **Nutzerinfo** an einem Namen. `/serverinfo` zeigt die Mitglieder, Boosts, Kanäle, Rollen und Emojis des Servers und welche Funktionen des Bots er nutzt.

## 9. November 2026

**Preise nach Platz bei Giveaways**, wie ein großer Preis für den ersten Gewinner und kleinere für die nächsten. Gewinner bekommen eine DM mit Link zum Giveaway.

## 8. November 2026

- **[Giveaways](/docs/giveaways).** `/giveaway start` richtet eins mit Vorschau ein, mit wer mitmachen darf und Extra-Losen nach Rolle. Die Gewinner werden pünktlich gezogen, auch wenn der Bot offline war, können eine Gewinnerrolle bekommen und müssen ihren Preis auf Wunsch abholen. Laufende Giveaways lassen sich bearbeiten, beenden, abbrechen und neu ziehen.
- **XP im Sprachkanal.** Wer mit anderen im Sprachkanal ist, bekommt XP wie beim Schreiben.

## 7. November 2026

**[Moderation](/docs/moderation).** `/warn`, `/timeout`, `/kick`, `/ban` (auch auf Zeit) und `/purge`, mit nummerierten Fällen. Banns, Kicks und Timeouts direkt in Discord oder durch AutoMod werden auch zu Fällen. `/cases` und das Menü **Moderation** an einem Namen zeigen die Fälle von jemandem, und Grund und Dauer eines Falls lassen sich später ändern.

## 6. November 2026

- **[Pokédex](/docs/pokedex)-Suchen** für Attacken, Items, Fähigkeiten, Beeren, Wesen und Orte, `/dex`, um alles auf einmal zu durchsuchen, Typ-Seiten, eine Typentabelle und ein Team-Check. Einträge zeigen, wie sich ein Pokémon entwickelt, wo man es findet und welche Attacken es lernt, Spiel für Spiel.
- **[Erinnerungen](/docs/reminders).** `/remind` erinnert dich einmal oder immer wieder, per DM oder im Kanal, getippt wie "am Freitag um 18 Uhr".
- **[Sticky-Nachrichten](/docs/sticky-messages).** `/sticky` hält eine Nachricht unten in einem Kanal.
- **[Leveling](/docs/leveling).** Eine Monats-Bestenliste mit Gewinner, eine Rangkarte pro Zeitraum und **Rang** im Menü eines Namens.
- Der Bot nutzt seine eigenen Icons auf Buttons und in seinen Texten, die auch im hellen Design von Discord gut zu sehen sind.

## 5. November 2026

- **[Freundescodes](/docs/friend-codes).** Speicher deinen mit `/friendcode` und teil ihn im Chat oder über das Menü eines Mitglieds.
- **[Starboard](/docs/starboard).** Nachrichten mit genug Reaktionen landen auf einem Starboard, wo man sie mit einem Button mit Sternen versehen kann.
- **Schwächen** im Pokédex: wogegen ein Pokémon schwach und resistent ist, mit Pokémon und Attacken, die dagegen helfen.
- Bestenlisten, Rangkarten und Pokédex-Einträge wechseln mit einem Button zwischen Bild und Text, und Bestenlisten haben einen Button, der dich findet.

## 4. November 2026

- **[Pokédex](/docs/pokedex).** `/pokedex` schlägt jedes Pokémon nach, als Karte mit Artwork, Typen, Werten und Entwicklungen.
- **[Wer ist dieses Pokémon?](/docs/guess)** `/guess` zeigt einen Umriss zum Raten, mit Tipps.
- **[Temporäre Sprachkanäle](/docs/temporary-voice)**, die entstehen, wenn man einem Beitrittskanal beitritt, mit einem Besitzer, der sie abschließen und Leute reinlassen kann.
- **[Server-Logs](/docs/logs)**, eingerichtet mit `/logs-config`.
- **`/help`** listet die Befehle, die du nutzen kannst, nach Kategorie.
- **`/privacy`** lädt deine Daten und die eines Servers herunter oder löscht sie.
- Avatar und Banner des Bots wechseln mit den Jahreszeiten und Feiertagen.

## 1. November 2026

**Einstellungs-Panels und Deutsch.** Jede Funktion wird in einem Panel eingerichtet, wie `/counting-config` oder `/leveling-config`, statt mit vielen Befehlen. Der Bot antwortet jedem Mitglied in seiner Sprache und postet in der des Servers, mit Deutsch als erster Übersetzung.

- [Zählen](/docs/counting) holt Zahlen nach, die geschrieben wurden, während der Bot offline war, hat auf Wunsch Rechenaufgaben, Leben und Statistiken und postet gelöschte Zahlen neu.
- Leveling hat XP-Multiplikatoren, Filter für Kanäle und Rollen und Belohnungsrollen, die immer stimmen.
- Geburtstage und das wöchentliche Zurücksetzen der XP werden nachgeholt, wenn der Bot offline war, und Geburtstage am 29. Februar werden gefeiert.
- Die Daten eines Servers werden 30 Tage nach dem Entfernen des Bots gelöscht, außer er wird wieder hinzugefügt.

## August 2026

Die Bestenliste zeigt die Avatare der Mitglieder, die Rangkarte wurde neu gemacht, und `/botinfo` zeigt, wie es dem Bot geht.

## April 2026

- **[Rollenmenüs](/docs/role-menus)** mit Buttons.
- **[Leveling](/docs/leveling)** mit Rangkarten, einer Bestenliste und einer Wochen-Bestenliste, die jede Woche neu beginnt und ihre besten Mitglieder verkündet.
- **[Geburtstage](/docs/birthdays)** werden am Tag selbst verkündet und können eine Rolle mitbringen.

## September 2025

**Geburtstage.** Mitglieder speichern ihren Geburtstag mit `/birthday`.

## Juli 2025

**Der Anfang.** Poke Helper hat mit dem [Zählspiel](/docs/counting) angefangen.
