# Web-System: Bestandsaufnahme und Umsetzungsplan

## Geprüfter Workspace

- Die Anwendung ist derzeit ein Node.js-ESM-WhatsApp-Bot mit `maxichen.js` als Runtime-Einstieg.
- Verwendet werden `@neelegirly/wa-api`, Baileys, libsignal und `lowdb`.
- `lowdb` speichert lokale JSON-Daten für Benutzer, Gruppen, Sessions, Einstellungen und Laufzeitstatistiken.
- Die vorhandene Runtime stellt keine HTTP-Routen, REST-/GraphQL-API oder WebSocket-API bereit.
- Bei der initialen Prüfung waren keine Website-Frontends, OpenAPI-Spezifikationen, Docker-Deployments oder Reverse-Proxy-Konfigurationen vorhanden.
- `owner.json` und die WhatsApp-JID-Allowlist steuern Bot-Berechtigungen. Das ist keine Web-Authentifizierung und kann nicht direkt als Browser-Login verwendet werden.
- Vorhandene Bot-Funktionen umfassen Menü/Hilfe, Ping/Uptime, About/Regeln/Support, Owner-Kontakt, Prefix-Verwaltung, Plugins/Stats, Registrierung/Profile, Gruppeninfo/Tag-all, Welcome-/Goodbye-/Kick-Einstellungen sowie QR-/Pairing- und Multi-Session-Verwaltung.
- `web/` enthält statische Oberflächen. Admin, Privatebot, Code und World sind zusätzlich serverseitig durch getrennte Logins geschützt; ihre APIs und Verwaltungsaktionen existieren weiterhin nicht.
- `server.js` bedient alle fünf Ports auf `127.0.0.1` und `10.0.5.112`. Host-Mismatches werden abgewiesen; belegte Ports führen zu einem sichtbaren Startfehler.
- `lib/web-auth.js` erzwingt bcrypt-Logins, rollen-/domaingebundene Sitzungen, Rate-Limits und einen Passwortwechsel beim ersten Login. HTTP-Logins sind ausschließlich für Loopback-Verbindungen mit lokalem Hostnamen erlaubt.
- Initiale Passwörter und Passwort-Hashes liegen außerhalb des Webroots in `D:\maxichen-private`. Die ACL lässt Administratoren, SYSTEM und das aktuelle Administratorkonto zu.
- Caddy ist installiert und `deploy/Caddyfile` leitet die Domains zu den fünf Loopback-Ports. Caddy wird erst nach DNS-/Router-Bestätigung und einer privaten Freigabedatei gestartet.
- Der Startup-Task `Maxichen Web Stack` startet die fünf lokalen Listener und prüft danach die Caddy-Freigabe. Die eingehenden Firewallregeln für TCP 80/443 sind für Caddy angelegt.

## Web-Vorschau starten

```sh
npm run web:start
```

Der Prozess startet für jede Website einen Listener auf `127.0.0.1` und einen auf `10.0.5.112`. Bei einem Portkonflikt beendet er den Teilstart wieder, statt stillschweigend nur einzelne Seiten zu starten. Die Portwerte können für lokale Tests mit `WEB_PORT_MAIN`, `WEB_PORT_ADMIN`, `WEB_PORT_PRIVATEBOT`, `WEB_PORT_CODE` und `WEB_PORT_WORLD` überschrieben werden. Geschützte Bereiche erlauben HTTP-Logins weiterhin nur über Loopback; externe Zugriffe müssen HTTPS über Caddy verwenden.

Die Zugangsdaten stehen in `D:\maxichen-private\logins.txt`. Sie werden hier absichtlich nicht wiedergegeben. Beim ersten Login muss für jeden Bereich ein neues Passwort mit mindestens 32 Zeichen gesetzt werden. Nach Übernahme der neuen Passwörter in einen Passwortmanager kann die Klartextdatei gelöscht werden.

## Lokale Adressen

Die lokalen Seiten sind unter folgenden Adressen erreichbar:

| Bereich | Lokale Adresse | Status |
| --- | --- | --- |
| Hauptseite | `http://localhost:7777` | HTTP 200 |
| Admin | `http://localhost:5663` | Login-Redirect |
| Privatebot | `http://localhost:1910` | Login-Redirect |
| Code | `http://localhost:2521` | Login-Redirect |
| World | `http://localhost:1716` | Login-Redirect |

## Netzwerkstatus

- Die Windows-Server-IP im LAN ist `10.0.5.112`; die angegebene WAN-IP am Router ist `193.111.249.190`.
- Alle fünf Webseiten binden an `127.0.0.1` und zusätzlich an `10.0.5.112`. Caddy bleibt der vorgesehene öffentliche HTTPS-Einstiegspunkt; direkte HTTP-Zugriffe auf geschützte Bereiche werden abgelehnt.
- Der Webserver wurde neu gestartet und alle fünf Adressen wurden lokal geprüft. Die vier geschützten Bereiche leiten zu ihrem Login weiter.
- Alle fünf DNS-A-Records zeigen aktuell auf `85.25.46.218`, nicht auf die angegebene WAN-IP. Über `193.111.249.190` liefert Port 80 eine HTTPS-Weiterleitung, Port 443 scheitert beim TLS-Handshake; die fünf App-Ports sind dort nicht erreichbar.
- Die Router-Konfiguration wurde nicht geändert. Die vorhandenen Direktweiterleitungen der App-Ports wurden weder hinzugefügt noch entfernt.
- Caddy bleibt gestoppt; die private Freigabedatei `D:\maxichen-private\caddy-public-ready` fehlt absichtlich. Der Task verweigert das Ersetzen belegter App- oder Proxy-Ports.
- Für die Aktivierung müssen alle A-Records auf `193.111.249.190` zeigen, es dürfen keine AAAA-Records existieren und der Router muss WAN TCP 80/443 an `10.0.5.112:80/443` weiterleiten. Erst nach externen HTTPS-Tests sollen die alten App-Port-Weiterleitungen entfernt werden.
- Danach kann die Freigabe mit `New-Item -ItemType File -Path D:\maxichen-private\caddy-public-ready` gesetzt und Caddy mit `D:\maxichen\deploy\start-caddy.ps1` gestartet werden. Die Freigabe wurde noch nicht gesetzt.
- Der Task startet `server.js` beim Windows-Start mit eingeschränktem Task-Level. Der WhatsApp-Bot wird nicht angefasst.

## Noch unbekannt

- Vorhandene Backend-Routen und API-Verträge für Verwaltungs- und Webfunktionen
- Konkrete Funktionen für Privatebot, Code und World; die vorhandenen Seiten bleiben Informationsvorschauen

## Lokale Prüfung unter Windows

```powershell
foreach ($port in @(7777, 5663, 1910, 2521, 1716)) {
  curl.exe -sS -I --max-time 3 "http://localhost:$port/"
}
```
