# Wichtelwolf

Ein deutschsprachiges Wichtelspiel für 2 bis 24 Personen. Jede Person hat schon ein Geschenk für jemanden vorbereitet. Erst legt ihr die Geschenke heimlich unter den Baum. Dann lost Wichtelwolf die Reihenfolge fürs Auspacken neu aus und deckt die Rollen einzeln auf.

## Auf dem Server starten

Das [Docker-Image](https://hub.docker.com/r/hartlco/wichtelwolf) unterstützt Linux auf AMD64 und ARM64. Es enthält alle Grafiken, Schriftarten, Ansagen und die Weihnachtsmusik. Mit Docker Compose könnt ihr direkt die [Compose-Datei des aktuellen Releases](https://github.com/hartlco/wichtelwolf/releases/latest/download/compose.yaml) verwenden.

```sh
mkdir -p wichtelwolf && cd wichtelwolf
curl -fL https://github.com/hartlco/wichtelwolf/releases/latest/download/compose.yaml -o compose.yaml
echo 'PORT=8080' > .env
docker compose up -d --wait
```

Öffnet `http://<Server-IP>:8080` über eine Adresse, die auch die Handys erreichen. Zum Ändern des Ports den Wert in `.env` anpassen und `docker compose up -d --wait` erneut ausführen. Ohne Einstellung gilt Port 3000.

Alternativ geht es direkt mit Docker. Die erste Zahl bei `-p` ist der frei wählbare Port am Server.

```sh
docker run -d --name wichtelwolf --restart unless-stopped \
  -p 8080:3000 -v wichtelwolf-data:/data hartlco/wichtelwolf:1.2.0
```

Das Image ist als `1.2.0` und `latest` verfügbar. Die Release-Datei verwendet die feste Versionsnummer. Zum Aktualisieren im selben Ordner die neue Compose-Datei herunterladen und `docker compose up -d --pull always --wait` ausführen. Die Wichtelrunden bleiben im Volume erhalten.

## Spielen

1. Öffnet die Seite über die LAN-Adresse des Rechners, etwa `http://192.168.1.42:3000`. Wenn ihr sie über `localhost` öffnet, zeigt der QR-Code ohne weitere Einstellung auf das jeweilige Handy selbst.
2. Prüft über das Lautsprechersymbol, ob alle die Stimme hören. Unter **So geht’s → Anleitung vorlesen** könnt ihr euch auf der Startseite oder bei der Spielleitung die Vorbereitung und die Spielregeln anhören. Tippt auf **Runde erstellen**.
3. Alle scannen den QR-Code mit der Handykamera, auch die Spielleitung. Alternativ gebt auf der Startseite unter **Runde beitreten** den sechsstelligen Code ein. Wer nur ein Gerät für Spielleitung und eigene Rolle hat, wählt **Auf diesem Gerät mitspielen**. Zeigt dann die eigene Karte niemandem.
4. Namen eingeben, Rolle ziehen und mit **Gemerkt & verdecken** bestätigen. Jede Person benutzt einen eigenen Browser auf ihrem Handy und bleibt darin angemeldet.
5. Sind alle bereit, tippt die Spielleitung auf **Bescherung starten**. Wichtelwolf erklärt euch automatisch den Ablauf und bittet euch am Ende der Einführung, die Augen zu schließen. Lasst die gemeinsame Seite im Vordergrund und den Lautsprecher an. Bei Bedarf die automatische Bildschirmsperre für die Runde ausschalten.
6. Nur die aufgerufene Rolle darf die Augen öffnen und ihr Geschenk unter den Baum legen. Auf dem Gerät der Spielleitung läuft Weihnachtsmusik, die während der Ansagen leiser wird. Mit dem Regler **Weihnachtsmusik** könnt ihr die Lautstärke anpassen oder die Musik ganz ausstellen.
7. Zurück am Platz tippt die aufgerufene Person auf **Ich bin bereit**. Wichtelwolf spricht sie direkt an, zum Beispiel mit „Schneemann, schließe nun wieder deine Augen.“ Alle anderen halten die Augen geschlossen.
8. Nach jeder solchen Ansage wartet Wichtelwolf drei Sekunden. Dann ruft er die nächste Rolle auf. Nach dem letzten Geschenk endet die Musik und Wichtelwolf sagt euch, dass alle die Augen wieder öffnen dürfen.
9. Die Spielleitung tippt auf **Auspacken starten**. Alle behalten ihre Rolle. Wichtelwolf mischt die Reihenfolge neu und ruft zum Beispiel „Weihnachtsmann, jetzt darfst du dein Geschenk öffnen.“ Auf allen Geräten erscheint dazu der Name der Person. Sie öffnet das Paket mit ihrem Namen.
10. Sobald ihr bereit seid, tippt die Spielleitung auf **Weiter**. Es gibt kein Zeitlimit fürs Auspacken. Nach dem letzten Paket führt **Weiter** zum Weihnachtsgruß.

Wichtelwolf ruft nur Rollen auf und nennt keine Namen. Nach einem Neuladen auf der gemeinsamen Seite **Ansagen fortsetzen** antippen. Auf den Handys genügt es, die Runde mit demselben Browser und derselben Adresse erneut zu öffnen. Ein falscher Eintrag lässt sich vor dem Start über das × neben dem Namen entfernen.

## Konfiguration

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT` | `3000` | In Compose der freigegebene Port des Rechners |
| `PUBLIC_URL` | Adresse des Browsers | Feste Basisadresse für QR-Code und Einladung mit Protokoll und ggf. Port |

Mit einer festen Basisadresse funktioniert der QR-Code auch bei lokalem Aufruf am Rechner. Die Beispieladresse durch die eigene Netzwerkadresse ersetzen. Die Werte lassen sich auch in einer lokalen `.env` hinterlegen.

```dotenv
PORT=8080
PUBLIC_URL=http://192.168.1.42:8080
```

Im Container lauscht Wichtelwolf auf Port 3000. Wer den internen Port ändern möchte, kann das mit `docker run -e PORT=8090 -p 8080:8090` tun. Der Healthcheck verwendet automatisch den internen Port.

Zum Stoppen `docker compose down` verwenden. Das benannte Volume `runden` bleibt erhalten. Bei einem Reverse-Proxy den Hostnamen als `PUBLIC_URL` setzen, HTTPS verwenden und die Server-Sent Events unter `/api/rounds/*/events` ohne Pufferung durchreichen. Der Dienst hat einen Statusendpunkt unter `/health`. Server und Spielzustand sind für eine einzelne Instanz ausgelegt.

Falls Handys die Seite nicht öffnen können, prüft die Adresse, das gemeinsame WLAN und den freigegebenen TCP-Port. In Gastnetzen können Geräte voneinander isoliert sein.

## Privatsphäre

- Die gemeinsame Seite zeigt in der Lobby nur Namen und Bereitschaft. Bis zum Auspacken erhält jede Person ausschließlich ihre eigene Rollenzuordnung. Beim Ablegen wird nur die Rolle aufgerufen. Erst beim Auspacken sehen die Teilnehmenden auch den Namen zur jeweils aufgerufenen Rolle. Die Reihenfolge bleibt auf dem Server.
- Der Server ordnet Browser über ein zufälliges HttpOnly-Cookie je Runde zu. Der Einladungslink enthält keine Rechte der Spielleitung. Wer den Code kennt, kann vor Spielbeginn beitreten. Prüft deshalb vor dem Start die Namensliste.
- SQLite speichert den Zustand samt Zuordnungen im Docker-Volume. Personen mit Zugriff auf diese Datenbank können die Zuordnungen einsehen. Die Spielleitung kann die Runde über **Runde beenden** löschen. Inaktive Runden verfallen nach 24 Stunden.
- Für den lokalen Betrieb über HTTP ein vertrautes Netzwerk verwenden. Die Seite benötigt zur Laufzeit keine externen Dienste.

## Entwicklung und Tests

Die [Compose-Datei im Repository](./compose.yaml) baut aus dem Quellcode mit `docker compose up -d --build --wait`. Die [Release-Variante](./compose.release.yaml) lädt das fertige Image.

Für die Entwicklung ohne Docker braucht ihr Node.js 24 oder neuer. Der Entwicklungsserver läuft standardmäßig auf Port 3000. Bei gleichzeitig laufendem Container einen anderen Port wählen.

```sh
npm ci
PORT=3180 npm run dev
```

Für den produktiven Build und die automatisierten Tests in einem weiteren Terminal ausführen.

```sh
npm run build
npm test
npx playwright install chromium webkit
npm run test:e2e
```

Die Browsertests starten einen eigenen Server auf Port 3191. Mit `TEST_URL` kann alternativ eine laufende Installation überprüft werden. Dafür dieselbe Adresse verwenden wie im QR-Code. Die Tests legen eigene Runden an, lesen den QR-Code aus und spielen die Bescherung mit getrennten Browsersitzungen durch.

## Inhalt und Technik

React, TypeScript und Vite für die Oberfläche, Node.js mit Express, SQLite und Server-Sent Events für die gemeinsame Runde. Die Schriften Nunito und Fraunces werden lokal ausgeliefert. Die [Illustrationen und Prompts](./ILLUSTRATIONEN.md) sind im Projekt dokumentiert.

Die deutschen MP3-Ansagen wurden offline mit Piper und dem Sprachmodell [Thorsten High](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/thorsten/high/MODEL_CARD) aus dem Projekt [Thorsten-Voice](https://www.thorsten-voice.de/) erzeugt. Alle Texte und die Reihenfolge der Audiodateien stehen in [shared.ts](./src/shared.ts). Die Sprachausgabe nennt keine Personennamen.

Die instrumentale Weihnachtsmusik wurde für Wichtelwolf mit Sound erzeugt und für die Wiedergabe in einer Schleife geschnitten. Musik und Sprache kommen direkt vom eigenen Server.
