Begrüß alle, die dazukommen, verabschiede, wer geht, und gib neuen Mitgliedern ihre ersten Rollen.

![Die Willkommensnachricht, als Mira beitritt, mit ihrem Bild](discord/welcome)

## Im Dashboard

![Die Willkommensnachricht im Dashboard einrichten](guide/welcome)

1. Öffne deinen Server im [Dashboard](/dashboard) und wähl **Willkommen**.
2. Wähl den Kanal.
3. Ändere die Nachricht: bau sie aus Texten, Bildern und Buttons, oder fang mit einem Beispiel an. Du siehst sie so, wie Discord sie zeigt, mit dir als Mitglied.
4. Wähl unter **Beitrittsrollen** die Rollen, die neue Mitglieder bekommen, und die, die Bots stattdessen bekommen.
5. Speicher und klick dann auf **Beitritt simulieren**, um eine im Kanal zu posten. Niemand wird dabei gepingt.

**Abschied** hat die gleichen Einstellungen für die Nachricht, wenn jemand geht.

## In Discord

In `/welcome-config settings` findest du alles an einem Ort, und `/welcome-config test` postet eine Nachricht zum Ausprobieren.

```settings
welcome.settings.welcome
```

Abschiedsnachrichten haben die gleichen Einstellungen und einen eigenen Kanal. Sie pingen niemanden.

## Gezeichnete Karten

Eine gezeichnete Karte ist ein Bild, das für jedes Mitglied gemacht wird, mit seinem Avatar, seinem Namen und den Worten, die du wählst. Sie wird gezeichnet, wenn jemand beitritt oder geht. Level-Up-, Sieger- und Geburtstagsnachrichten können auch eine haben, und eine [eigene Nachricht](/docs/custom-messages) eine über deinen Server.

- **Im Dashboard** fügst du der Nachricht ein Bild hinzu und wählst **Gezeichnete Karte** als Quelle. **Karte gestalten** öffnet den Designer: Fang mit einem von 8 Looks an und ändere dann Form, Aufbau, Hintergrund, Muster, Fläche, Avatar und bis zu 4 Textzeilen, jede mit eigener Schrift, Farbe und eigenem Schatten. Zeilen können Platzhalter haben, etwa `{user.name}` oder `Mitglied #{memberCount}`.
- **In Discord** wählst du unter **Gezeichnete Karte** in `/welcome-config settings` einen der Looks, oder **Keine**, um sie herauszunehmen. Eine im Dashboard gestaltete Karte steht dort als deine eigene, und ein Look ersetzt sie.

Als Hintergrund kannst du das Banner oder den Avatar des Mitglieds nehmen, das Banner oder Icon des Servers, oder einen Link zu einem Bild. Lässt es sich nicht laden, wird die Karte ohne gezeichnet. Statt des Avatars geht auch das Icon des Servers oder ein Link.

Eine Karte kann außerdem haben:

- **Fortschrittsbalken:** der Weg des Mitglieds zum nächsten Level, oder zwei eigene Zahlen, etwa `{memberCount}` von 100.
- **Große Zahl:** etwas, das auffällt, etwa `{memberCount}` mit **MITGLIEDER** darunter.
- **Chips:** bis zu 4 kleine Schildchen in einer Reihe unter den Zeilen.
- **Bild in der Ecke:** das Icon des Servers, der Avatar des Mitglieds oder ein Link, klein in einer Ecke.

Der Bot braucht im Kanal **Dateien anhängen**. Ohne das Recht wird die Nachricht ohne ihre Karte gepostet.

## Platzhalter

Schreib einen in den Text, und er wird für jedes Mitglied ausgefüllt. Du kannst auch `#kanäle`, `@rollen` und `:emojis:` mit ihrem Namen schreiben, daraus werden echte.

```placeholders

```

Daten nehmen nach einem Doppelpunkt einen Stil, wie `{user.joinedAt:duration}`. Discord zeigt sie allen in ihrer eigenen Zeitzone und Sprache.

```styles

```

Zahlen können auch eine Reihenfolge zeigen: Aus `{memberCount:ordinal}` wird 1.284.

Auch Buttons können Platzhalter haben, in ihrer Beschriftung und ihrem Link, etwa ein Button **Profil von {user.name}**, der `https://example.com/?id={user.id}` öffnet. Discord zeigt Beschriftungen als einfachen Text, darum ist `{user}` dort der Name, und Daten werden ausgeschrieben, ohne Uhrzeit. Platzhalter, die nur eine Erwähnung sein können, wie `{user.roles}`, gehen in Buttons nicht. Ein Button, dessen Link ausgefüllt keiner ist, wie `{server.vanity}` auf einem Server ohne, wird weggelassen.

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
