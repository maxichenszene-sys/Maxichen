const sites = [
  {
    host: 'maxichen.de',
    name: 'Startseite',
    url: 'https://maxichen.de/',
    eyebrow: 'Maxichen · Systemübersicht',
    title: 'Ein System. Fünf Bereiche.',
    lead: 'Die öffentliche Startseite für Maxichen. Die bestehenden, bestätigten Funktionen stammen derzeit aus einer WhatsApp-only Multi-Session-Bot-Basis.',
    cards: [
      {
        title: 'WhatsApp-Bot',
        text: 'Der bestehende Bot verarbeitet WhatsApp-Nachrichten und stellt Befehle für Profile, Gruppen, Welcome-Ereignisse und Sessions bereit.'
      },
      {
        title: 'Webbereiche in Vorbereitung',
        text: 'Admin, Privatebot, Code und World sind durch getrennte Rollen-Logins geschützt. Ihre Web-APIs sind noch nicht angebunden.'
      }
    ]
  },
  {
    host: 'admin.maxichen.de',
    name: 'Admin',
    url: 'https://admin.maxichen.de/',
    eyebrow: 'Verwaltung · Vorbereitung',
    title: 'Admin-Dashboard',
    lead: 'Der Owner-Login und die serverseitige Rollenprüfung schützen diesen Bereich. Admin-APIs sind noch nicht angebunden.',
    cards: [
      {
        title: 'Nicht verbunden',
        text: 'Es gibt derzeit keine HTTP-API für Benutzerverwaltung, Dienststatus, Logs oder Systemeinstellungen. Es werden daher keine Live-Werte oder Aktionen vorgetäuscht.'
      },
      {
        title: 'Rollenmodell geplant',
        text: 'Der Owner-Zugang wird serverseitig geprüft. Weitere Admin-Rollen und Verwaltungsfunktionen sind noch nicht angebunden.'
      }
    ],
    callout: 'Nicht als Admin-Konsole veröffentlichen, bis serverseitige Anmeldung, Autorisierung, Audit-Logging und echte Backend-Endpunkte implementiert und geprüft sind.'
  },
  {
    host: 'privatebot.maxichen.de',
    name: 'Privatebot',
    url: 'https://privatebot.maxichen.de/',
    eyebrow: 'Privatebot · Vorbereitung',
    title: 'Privatebot',
    lead: 'Die vorhandene Bot-Oberfläche ist WhatsApp. Eine Web-Chat-API und eine Web-Gesprächshistorie wurden im Code nicht gefunden.',
    cards: [
      {
        title: 'Vorhandene WhatsApp-Funktionen',
        items: ['Hilfe, Ping und Uptime', 'Profil und Registrierung', 'Welcome- und Gruppenfunktionen', 'Owner-gesteuerte Sessionverwaltung']
      },
      {
        title: 'Webzugriff nicht verfügbar',
        text: 'Es werden hier keine Chats, Nachrichten oder Benutzerkonten simuliert. Dafür ist zuerst eine authentifizierte Backend-API erforderlich.'
      }
    ]
  },
  {
    host: 'code.maxichen.de',
    name: 'Code',
    url: 'https://code.maxichen.de/',
    eyebrow: 'Entwicklung · Vorbereitung',
    title: 'Code-Bereich',
    lead: 'Eine sichere Entwickleroberfläche kann erst an ein bestätigtes Projekt- oder Git-Backend angebunden werden.',
    cards: [
      {
        title: 'Vorhandener Projektkern',
        items: ['maxichen.js: WhatsApp-Runtime und Commands', 'lib/: vorhandene Helper-Module', 'owner.json: Bot-Owner-Konfiguration', 'lowdb: lokale JSON-Datenhaltung']
      },
      {
        title: 'Keine Code-Ausführung',
        text: 'Im Bot gibt es keine Codeverwaltung, Git-API oder Web-Shell. Dieser Bereich führt keinen Code aus und bietet keinen ungeschützten Dateizugriff.'
      }
    ]
  },
  {
    host: 'world.maxichen.de',
    name: 'World',
    url: 'https://world.maxichen.de/',
    eyebrow: 'World · Vorbereitung',
    title: 'World-Bereich',
    lead: 'Im vorhandenen WhatsApp-Bot wurde keine World-Funktion oder dazugehörige API gefunden.',
    cards: [
      {
        title: 'Noch kein Backend',
        text: 'Inhalte, Benutzerbereiche und Einstellungen können erst umgesetzt werden, wenn die World-Funktionen und ihre Datenquelle festgelegt sind.'
      },
      {
        title: 'Keine Beispieldaten',
        text: 'Diese Vorschau zeigt keine erfundenen Welten, Nutzer oder Live-Statuswerte. Der Bereich ist bis zur Backend-Definition nicht betriebsbereit.'
      }
    ]
  }
]

const currentHost = window.location.hostname.toLowerCase()
const querySite = new URLSearchParams(window.location.search).get('site')
const localPreview = currentHost === 'localhost' || currentHost === '127.0.0.1'
const page = sites.find((site) => site.host === currentHost)
  || (localPreview && sites.find((site) => site.host === `${querySite || ''}.maxichen.de`))
  || sites[0]

document.title = `${page.name} · Maxichen`

const navigation = document.querySelector('#site-nav')
for (const site of sites) {
  const link = document.createElement('a')
  link.href = site.url
  link.textContent = site.name
  if (site === page) link.setAttribute('aria-current', 'page')
  navigation.append(link)
}

const app = document.querySelector('#app')
const logoutForm = document.querySelector('#logout-form')
if (logoutForm) logoutForm.hidden = page.host === 'maxichen.de'
const notice = document.createElement('div')
notice.className = 'notice'
const noticeIcon = document.createElement('span')
noticeIcon.setAttribute('aria-hidden', 'true')
noticeIcon.textContent = '!'
const noticeText = document.createElement('span')
const noticeTitle = document.createElement('strong')
noticeTitle.textContent = 'Vorbereitungsstand:'
noticeText.append(noticeTitle, document.createTextNode(page.host === 'maxichen.de'
  ? ' Geschützte Bereiche benötigen eine Anmeldung; ihre Backend-Dienste sind noch nicht verbunden.'
  : ' Du bist angemeldet. Backend-Dienste und Admin-Aktionen sind noch nicht verbunden.'))
notice.append(noticeIcon, noticeText)
app.replaceChildren(notice)

const hero = document.createElement('section')
hero.className = 'hero'
const eyebrow = document.createElement('p')
eyebrow.className = 'eyebrow'
eyebrow.textContent = page.eyebrow
const title = document.createElement('h1')
title.textContent = page.title
const lead = document.createElement('p')
lead.className = 'lead'
lead.textContent = page.lead
hero.append(eyebrow, title, lead)
app.append(hero)

const section = document.createElement('section')
const heading = document.createElement('h2')
heading.className = 'section-heading'
heading.textContent = page.host === 'maxichen.de' ? 'Überblick' : 'Bestätigter Stand'
section.append(heading)

const grid = document.createElement('div')
grid.className = 'card-grid'
for (const item of page.cards) {
  const card = document.createElement('article')
  card.className = 'card'
  const cardHeading = document.createElement('h3')
  cardHeading.textContent = item.title
  const content = document.createElement('p')
  content.textContent = item.text || ''
  card.append(cardHeading)
  if (item.text) card.append(content)
  if (item.items) {
    const list = document.createElement('ul')
    for (const value of item.items) {
      const listItem = document.createElement('li')
      listItem.textContent = value
      list.append(listItem)
    }
    card.append(list)
  }
  grid.append(card)
}
section.append(grid)
app.append(section)

if (page.callout) {
  const callout = document.createElement('aside')
  callout.className = 'callout'
  callout.textContent = page.callout
  app.append(callout)
}

if (page.host === 'maxichen.de') {
  const links = document.createElement('section')
  links.className = 'section-links'
  const linkHeading = document.createElement('h2')
  linkHeading.className = 'section-heading'
  linkHeading.textContent = 'Bereiche'
  links.append(linkHeading)
  const linkGrid = document.createElement('div')
  linkGrid.className = 'card-grid'
  for (const site of sites.slice(1)) {
    const card = document.createElement('article')
    card.className = 'card'
    const title = document.createElement('h3')
    title.textContent = site.name
    const text = document.createElement('p')
    text.textContent = site.lead
    const link = document.createElement('a')
    link.className = 'site-link'
    link.href = site.url
    link.textContent = `Zu ${site.name} →`
    card.append(title, text, link)
    linkGrid.append(card)
  }
  links.append(linkGrid)
  app.append(links)
}
