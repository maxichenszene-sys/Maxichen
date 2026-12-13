<p align="center">
  <a href="https://github.com/neelegirly/OnimaiBot">
    <img src="./docs/assets/readme-hero.jpg" alt="OnimaiBot Hero" width="520" />
  </a>
</p>

## Kurz erklärt

`OnimaiBot` bzw. diese `OnimaiBase` ist eine **WhatsApp-only** Bot-Basis mit einer bewusst einfachen Struktur:
Der Kern lebt in **`maxichn.js`** und nicht verteilt über viele halbfertige Loader, Events und Demo-Ordner.

Das heißt in der Praxis:

- du findest die Hauptlogik schneller
- du verstehst den Nachrichtenfluss leichter
- du kannst Commands direkter anpassen
- du musst nicht erst eine Plugin-Architektur auseinandernehmen, um kleine Änderungen zu machen

## Warum diese Base?

`OnimaiBase` ist keine verstreute Plugin-Wüste, sondern eine bewusst zentral gehaltene WhatsApp-Basis.
Die Kernlogik lebt in **`maxichn.js`**. Genau das macht die Base leichter zu verstehen, schneller zu warten und einfacher auf GitHub sauber zu halten.

Das Ziel ist simpel:

- **WhatsApp-only** statt Mischbetrieb mit Discord oder Fremd-Bridge-Logik
- **eine zentrale Runtime** statt zehn verstreuter Einstiegspunkte
- **moderne Neelegirly-Pakete** statt halb-alter Legacy-Abhängigkeiten
- **direkt nutzbare Commands** für Alltag, Gruppen, Owner und Sessions

## So funktioniert die Base

Wenn du wissen willst, *wie es geht*, dann ist das hier der kurze Ablauf von oben nach unten:

1. **`maxichn.js` lädt die Konfiguration**  
  Beim Start werden `.env`, `owner.json` und die internen Runtime-Werte geladen.

2. **Die lokale Datenbasis wird vorbereitet**  
  Einstellungen wie Prefix, Nutzerdaten, Welcome-Status und Statistikwerte werden aus der Datenbank bzw. JSON-Struktur gelesen.

3. **Sessions werden hochgezogen**  
  Über `WA_API_BOOTSTRAP_SESSIONS` können Sessions automatisch gestartet werden. Alternativ geht das später auch per Chat-Command.

4. **Nachrichten werden normalisiert**  
  Eingehende WhatsApp-Nachrichten werden in eine Form gebracht, mit der Text, Medien, Buttons, Listen und Gruppenereignisse einheitlich verarbeitet werden können.

5. **Commands werden über Prefix + Alias erkannt**  
  Der Bot prüft den Prefix, ordnet Aliase zu und landet dann im passenden Case der Command-Logik.

6. **Antwort, Gruppenaktion oder Session-Aktion wird ausgeführt**  
  Je nach Command antwortet der Bot mit Text, sendet Medien, markiert Gruppenmitglieder, ändert Welcome-Einstellungen oder verwaltet Sessions.

Kurz: **Start → Config → Session → Nachricht → Command → Antwort**.

## Was du direkt bekommst

| Bereich | Inhalt |
| --- | --- |
| Runtime | zentrale Bot-Logik in `maxichn.js` |
| Sessions | Start, Pairing, Pause, Resume, Stop, Delete per Command |
| Gruppen | `tagall`, `groupinfo`, Welcome-/Goodbye-/Kick-Steuerung |
| Buttons | Menübuttons für `Info`, `Regeln`, `Support` direkt in `maxichn.js` |
| User | `register`, `me`, XP/Level-Basis |
| Owner | `owner`, `ownercontact`, `setprefix` |
| Diagnose | `ping`, `uptime`, `stats`, `session-info` |
| Betrieb | PM2-Ecosystem `OnimaiBaseV3` mit Logs in `./logs` |
| Qualität | `smoke.test.js`, `node --check`, `.env.example`, `.gitignore` |

## Aktueller Stack

Diese Base ist auf den aktuellen WhatsApp-Flow mit dem **@neelegirly**-Ökosystem ausgelegt:

- `@neelegirly/wa-api`
- `@neelegirly/baileys`
- `@neelegirly/libsignal`
- `lowdb`
- `dotenv`
- `chalk`
- `boxen`
- `pm2`
- `qrcode`

## Schnellstart Schritt für Schritt

### 1. Abhängigkeiten installieren

```bash
npm install
```

### 2. `.env` vorbereiten

Nimm die Datei `.env.example` als Vorlage und passe die Werte an deine Umgebung an.

Wichtige Umgebungsvariablen:

- `APP_NAME`
- `BOT_PREFIX`
- `WHATSAPP_PRINT_QR`
- `BOT_OWNER_NUMBERS`
- `WA_API_BOOTSTRAP_SESSIONS`
- `WA_API_RETRY_LIMIT`
- `ONIMAIBOT_DRY_RUN`
- `WELCOME_BANNER_URL` / `WELCOME_BANNER_PATH`
- `LEAVE_BANNER_URL` / `LEAVE_BANNER_PATH`
- `KICK_BANNER_URL` / `KICK_BANNER_PATH`

Die Discord-Platzhalter `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, `WELCOME_CHANNEL_ID`, `LEAVE_CHANNEL_ID` und `KICK_LOG_CHANNEL_ID` sind in `.env.example` enthalten, damit die Datei kompatibel bleibt. Diese Base nutzt sie nicht, solange kein Discord-Client eingebaut wird.

### 3. `owner.json` prüfen

In `owner.json` legst du Name, Nummer, Anzeige-Tag und Kontakt-Link für den Owner fest.
Weitere Owner-Identitäten können im Feld `ownerNumbers` als Array aus JID- und LID-Werten eingetragen werden. Diese werden ebenfalls für Owner-Berechtigungen verwendet.

### 4. Erstmal sicher testen

Wenn du nur sehen willst, ob alles sauber startet, nutze den Dry-Run:

```bash
ONIMAIBOT_DRY_RUN=true npm start
```

Dann wird **keine echte WhatsApp-Session** geöffnet, aber du siehst, ob Config und Runtime korrekt laden.

### 5. Normal starten

```bash
npm start
```

Wenn `WHATSAPP_PRINT_QR=true` gesetzt ist und noch keine Session verbunden wurde, bekommst du den QR-Flow direkt im Terminal. Startest du später per Chat eine weitere Session mit `!session-start <id>`, sendet Onimai den QR-Code zusätzlich als pinkes Bild in den Chat, sofern bereits eine verbundene Session zum Senden verfügbar ist.

### 6. Mit PM2 starten

```bash
npm run pm2:start
npm run pm2:restart
npm run pm2:stop
```

Die PM2-App heißt `OnimaiBaseV3`, nutzt `./maxichn.js` und schreibt Ausgaben nach `./logs`.

## Channel-Weiterleitung

Alle ausgehenden Bot-Nachrichten erhalten Weiterleitungs-Metadaten mit Score 999 sowie Channel-JID und -Name von `୨ৎ 𝟗𝟏𝟎𝓜𝓪𝔁𝓲’𝓼 𝓦𝓸𝓻𝓵𝓭 ୨ৎ`. Der Bot postet dabei nichts in den Channel.

## Wenn du etwas ändern willst

Die Base ist extra so gebaut, dass du nicht lange suchen musst:

- **neuer Command** → meistens direkt in `maxichn.js`
- **Owner-/Branding-Werte** → `owner.json`
- **Startverhalten / Prefix / Sessions** → `.env`
- **kleine Helper** → `lib/`

Wenn du zum Beispiel einen neuen simplen Command willst, ist der typische Weg:

1. Alias ergänzen
2. Command in die Menü-/Help-Listen aufnehmen
3. den passenden `case` in `maxichn.js` ergänzen
4. testen mit `node --check maxichn.js` und `node --test smoke.test.js`

Dadurch bleibt die Base verständlich, auch wenn du später mehr Features einbaust.

## Commands im Alltag

### Allgemein

- `!menu` – Menü
- `!help` – ausführliche Hilfe
- `!ping` – schneller Lebenszeichen-Check
- `!uptime` – Laufzeit, Bootzeit, Counter
- `!about` – Stack- und Projektinfo
- `!rules` – Regeln anzeigen
- `!support` – Supportinfos anzeigen
- `!plugins` – eingebaute Features
- `!stats` – Runtime-Zahlen
- `!prefix` – aktiven Prefix anzeigen
- `!bancheck <Nummer>` – prüft, ob die Nummer in der lokalen Bot-Sperrliste steht

### Profil & Owner

- `!register <Name>` – registriert den Nutzer
- `!me` – zeigt dein Profil
- `!owner` – Owner-Hilfe
- `!ownercontact` – Owner-Kontakt anzeigen
- `!setprefix <neu>` – Prefix ändern *(Owner-only)*
- Alle anderen Befehle setzen eine vorherige Registrierung voraus.

### Gruppen

- `!tagall [Text]` / `!everyone [Text]` – markiert alle Gruppenmitglieder *(nur Gruppen-Admins)*
- `!groupinfo` – zeigt Gruppeninfos und wenn möglich Gruppenbild
- `!welcome on|off|status|preview` – Welcome-System steuern
- `!welcome set <Text>` – eigenen Welcome-Text setzen
- `!welcome setbye <Text>` – Goodbye-Text setzen
- `!welcome setkick <Text>` – Kick-Text setzen
- `!welcome reset` – Welcome-, Goodbye- und Kick-Texte zurücksetzen

Der lokale Bancheck vergleicht nur mit `bannedNumbers` in `database.json`; er fragt keinen WhatsApp-Accountstatus ab. Beispiel:

```json
"bannedNumbers": ["49123456789"]
```

### Multi-Session

- `!sessions`
- `!session-info`
- `!session-start <sessionId>`
- `!session-pair <sessionId> <nummer>`
- `!session-pause <sessionId>`
- `!session-resume <sessionId>`
- `!session-stop <sessionId>`
- `!session-delete <sessionId>`

> Der Prefix ist standardmäßig `!`, kann aber per Config oder mit `setprefix` geändert werden.

## Was in dieser Version modernisiert wurde

- Einstieg von **`Mainmaxichn.js`** auf **`maxichn.js`** umgestellt
- Hilfetexte und Menüs an den neuen Einstieg angepasst
- neue eingebaute Commands: **`uptime`**, **`ownercontact`**, **`prefix`**, **`setprefix`**, **`groupinfo`**, **`rules`**, **`support`**
- Welcome-System erweitert: zufällige Join-/Leave-/Kick-Sprüche, Banner aus URL oder lokaler Datei, Kick-Moderator aus WhatsApp-Stubs wenn verfügbar
- Menübuttons direkt in `maxichn.js`: Info, Regeln, Support und Menü
- QR-Flow erweitert: neue QR-Codes werden als pinkes PNG in den Owner- oder Anfrage-Chat gesendet, wenn eine aktive Sendesession vorhanden ist
- `sendTextMessage` wurde durch `sendOnimai` ersetzt
- PM2-Konfiguration für `OnimaiBaseV3` ergänzt
- zentrale WhatsApp-Architektur beibehalten statt neue Extra-Ordner einzuführen
- Tests und Scripts auf den neuen Einstieg synchronisiert

Kurz gesagt: weniger Chaos, mehr nutzbare Base. Der Bot hat jetzt weniger „wo war das nochmal?“-Energie. 😄

## Projektstruktur

```text
OnimaiBase/
├── maxichn.js
├── package.json
├── ecosystem.config.js
├── smoke.test.js
├── owner.json
├── .env.example
├── .gitignore
├── logs/
├── lib/
└── docs/assets/
```

## Wo liegt was?

- `maxichn.js` → zentrale Runtime, Commands, Events, Session-Handling
- `lib/` → kleine Helfer und Kompatibilitätsfunktionen
- `owner.json` → Branding, Owner-Infos
- `.env.example` → Startkonfiguration
- `ecosystem.config.js` → PM2-App `OnimaiBaseV3` mit Logdateien in `./logs`
- `smoke.test.js` → schneller Syntax-/README-/Package-Check

## Wie du die wichtigsten Sachen benutzt

### Prefix ändern

Wenn du den Prefix dauerhaft anders haben willst, hast du zwei Wege:

- direkt über `BOT_PREFIX` in der `.env`
- oder live per Chat über `setprefix`, wenn du die nötigen Rechte hast

### Neue Session starten

Für neue Sessions kannst du entweder Bootstrapping über die `.env` nutzen oder direkt im Chat mit den Session-Commands arbeiten.
Das ist praktisch, wenn du mehr als eine Nummer oder mehr als einen Einsatzzweck parallel brauchst.

Wenn du `!session-start <sessionId>` aus einem WhatsApp-Chat heraus nutzt, merkt sich Onimai den Chat kurzzeitig als QR-Ziel. Sobald die wa-api den QR-Code liefert, wird daraus ein pinkes QR-Bild gebaut und direkt in diesen Chat geschickt. Falls kein Anfrage-Chat existiert, versucht die Base den QR an die Owner-Nummern zu senden. Beim allerersten Login gibt es naturgemäß noch keine verbundene Sendesession; dann bleibt der Terminal-QR der sichere Fallback.

### Welcome-System nutzen

Das Welcome-System reagiert auf Gruppenereignisse von WhatsApp.
Du kannst es aktivieren, deaktivieren, den Status prüfen und eigene Texte setzen. Join/Add wird als Welcome behandelt, Leave bekommt eigene zufällige Texte und Kick nutzt eine eigene Nachricht. Wenn WhatsApp den Ausführer im Gruppen-Stub mitliefert, wird der Moderator erwähnt; einen echten Audit-Log-Grund liefert WhatsApp nicht mit.

Banner funktionieren über `WELCOME_BANNER_URL`, `LEAVE_BANNER_URL`, `KICK_BANNER_URL` oder die passenden `*_BANNER_PATH`-Werte. Wenn nichts gesetzt ist, versucht die Base das lokale Hero-Bild aus `docs/assets/readme-hero.jpg`; danach fällt sie auf das Gruppenbild und zuletzt auf reinen Text zurück.

### Gruppen verwalten

Mit `tagall` und `groupinfo` hast du direkt zwei nützliche Gruppenwerkzeuge eingebaut, ohne erst weitere Dateien oder Plugins anlegen zu müssen.

## Entwicklung & Checks

Vor einem Push sollten mindestens diese Checks grün sein:

- Syntaxprüfung für `maxichn.js`
- Smoke-Tests über `smoke.test.js`
- optionaler Dry-Run mit `ONIMAIBOT_DRY_RUN=true`

## Troubleshooting

### QR wird nicht angezeigt

Prüfe `WHATSAPP_PRINT_QR` in der `.env` und ob die Session sauber neu gestartet wurde.
Für QR-Versand in den Chat muss mindestens eine andere WhatsApp-Session bereits verbunden sein, sonst kann der Bot noch keine Nachricht senden.

### Pairing klappt nicht

Kontrolliere die übergebene Nummer im internationalen Format und ob die Session-ID korrekt ist.

### Welcome reagiert nicht

Das Welcome-System nutzt WhatsApp-Gruppenereignisse. Teste in einer echten Gruppe und prüfe, ob `!welcome status` aktiviert ist.

### Prefix reagiert nicht

Mit `!prefix` siehst du den aktiven Wert. Wenn du ihn geändert hast, teste direkt mit dem neuen Prefix weiter.

## Sicherheit & Hinweise

- Committe keine echten Session-Daten.
- Lass `.env`, Datenbanken und Session-Artefakte im Ignore.
- Wenn du öffentlich pushst, prüfe vorher Owner-Nummern und Branding.

## Credits

Powered by **maxichen** 💜

Wenn du eine kompakte, moderne und GitHub-taugliche WhatsApp-Basis willst, ist diese Variante genau darauf zugeschnitten: **eine Datei für die Kernlogik, klare Commands und weniger Legacy-Gepäck**.
#   M a x i c h e n  
 #   M a x i c h e n  
 