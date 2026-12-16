const mobile = matchMedia('(max-width: 760px), (display-mode: standalone)');
const screens = [
  ['partidos', 'Partidos', 'M3 4h18v16H3z M12 4v16 M3 9h3v6H3 M21 9h-3v6h3 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['posiciones', 'Tabla', 'M3 5h18v14H3z M3 10h18 M3 15h18 M9 5v14'],
  ['apuestas', 'Apuestas', 'M5 6h15l-3-3 M20 6l-3 3 M19 18H4l3 3 M4 18l3-3 M3 12h2 M19 12h2 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['estadisticas', 'Estadísticas', 'M4 20V10h4v10z M10 20V4h4v16z M16 20v-7h4v7z'],
  ['ecosistema', 'Más', 'M4 6h16 M4 12h16 M4 18h16']
];

export function setupScreens() {
  if (document.body.classList.contains('mobile-app')) return;
  const menu = document.createElement('nav');
  menu.className = 'match-nav';
  menu.setAttribute('aria-label', 'Campeonato');
  menu.innerHTML = screens.map(([id, label, path]) =>
    '<a href="#' + id + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    path + '"/></svg>' + label + '</a>').join('');
  document.body.append(menu);
  const admin = document.querySelector('.nav-admin').cloneNode(true);
  admin.className = 'mobile-admin';
  document.querySelector('#ecosistema').prepend(admin);
  function navigate() {
    const requested = location.hash.slice(1);
    const current = requested === 'solicitar' ? 'ecosistema'
      : screens.find(([id]) => id === requested)?.[0] || 'partidos';
    document.body.dataset.screen = current;
    for (const item of menu.children) {
      if (item.hash === '#' + current) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    for (const section of document.querySelectorAll('main > section:not(.hero)')) {
      const group = !section.id || section.id === 'solicitar' ? 'ecosistema' : section.id;
      section.hidden = mobile.matches && group !== current;
    }
    if (mobile.matches) window.scrollTo({top:0, behavior:'instant'});
  }
  mobile.addEventListener('change', navigate);
  window.addEventListener('hashchange', navigate);
  navigate();
}

export function canPropose(match) {
  if (!match || (match.status || 'programado').toLowerCase() !== 'programado') return false;
  if (!match.dateValue) return true;
  const kickoff = Date.parse(match.dateValue + 'T' + (match.time || '23:59') + '-05:00');
  return Date.now() < kickoff;
}

export function recentBets(tid) {
  try {
    return JSON.parse(localStorage.getItem('bets:' + tid) || '[]');
  } catch { return []; }
}

export function rememberBet(bet) {
  const recent = recentBets(bet.tournamentId).filter(item => item.id !== bet.id);
  recent.unshift({id:bet.id, home:bet.localName, away:bet.visitorName, opponent:bet.opponent});
  try { localStorage.setItem('bets:' + bet.tournamentId, JSON.stringify(recent.slice(0,20))); }
  catch { /* The invitation remains available from the shared link. */ }
}

