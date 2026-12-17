import { esc } from './common.js';
import { bronze, knockoutTies } from './knockout.js';
import { styleCrest } from './crests.js';

const shown = new Set();
let pending;
let current;

function alreadySeen(key) {
  if (shown.has(key)) return true;
  try { return localStorage.getItem(key) === '1'; }
  catch { return false; }
}

// Only consume the celebration in a visible window, including when the
// result arrives while the visitor has the app in the background.
function present() {
  if (!pending || document.hidden) return;
  const result = pending;
  const show = () => {
    if (document.hidden || result !== pending || alreadySeen(result.key)) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'cup-victory';
    dialog.setAttribute('aria-labelledby','victory-title');
    dialog.innerHTML = `<div class="cv-burst" aria-hidden="true"></div>
      <div class="cv-content">
        <div class="cv-tournament"></div>
        <div class="cv-emblem" aria-hidden="true">
          <svg class="cv-crown" viewBox="0 0 120 50" fill="currentColor">
            <path d="M15 13 40 26 60 4 80 26 105 13 94 39H26ZM28 43H92V48H28Z"/>
            <circle cx="12" cy="10" r="4"/><circle cx="108" cy="10" r="4"/>
          </svg>
          <div class="cv-medal"></div>
        </div>
        <h2 id="victory-title"><span>¡Campeón!</span><strong></strong></h2>
        <button type="button">Continuar</button>
      </div>`;
    dialog.querySelector('.cv-tournament').textContent = result.tournament;
    dialog.querySelector('strong').textContent = result.name;
    const medal = dialog.querySelector('.cv-medal');
    medal.textContent = '🏆';
    if (result.logo) {
      const img = new Image();
      img.alt = '';
      img.onload = async () => {
        await styleCrest(img);
        if (dialog.isConnected) medal.replaceChildren(img);
      };
      img.src = result.logo;
    }
    document.body.append(dialog);
    dialog.showModal();
    shown.add(result.key);
    try { localStorage.setItem(result.key, '1'); } catch { /* Session memory only. */ }
    current = dialog;
    const timer = setTimeout(() => dialog.close(), 6500);
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.onclose = () => {
      clearTimeout(timer);
      if (current === dialog) current = null;
      dialog.remove();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#fff6ca','#ffcd53','#69ebae','#e9a632'];
    for (let i=0; i<72; i++) {
      const piece = document.createElement('i');
      piece.style.background = colors[i % colors.length];
      const side = i%2 ? 1 : -1;
      const x = side*(14 + Math.random()*47);
      const y = 20 + Math.random()*58;
      dialog.append(piece);
      piece.animate([
        {transform:'translate(0, 0) scale(.4)', opacity:0},
        {opacity:1,offset:.07},
        {transform:`translate(${x}vw,-${y}vh) rotate(270deg)`,opacity:1,offset:.32,easing:'ease-in'},
        {transform:`translate(${x*1.3}vw,78vh) rotateX(720deg) rotate(620deg)`,opacity:0}
      ], {duration:3000 + Math.random()*2600, delay:Math.random()*450, easing:'ease-out'});
    }
  };
  // Serialize simultaneous opens of the same final in two browser tabs.
  if (navigator.locks) navigator.locks.request(result.key, show).catch(show);
  else show();
}

document.addEventListener('visibilitychange', present);

function decidedTie(stage, matches) {
  if (!stage?.id) return;
  const games = Object.entries(matches || {})
    .filter(([,m]) => m.stageId === stage.id || (!m.stageId && stage.name && m.phase === stage.name))
    .map(([id,m]) => ({...m,id}));
  const valid = n => n != null && String(n).trim() !== '' && Number.isInteger(+n) && +n >= 0;
  if (!games.length || !games.every(m => valid(m.homeScore) && valid(m.awayScore))) return;
  const ties = knockoutTies(stage, games);
  if (ties.length === 1 && ties[0].winner) return ties[0];
}

export function tournamentPodium(tournament, matches, teams) {
  const stage = tournament?.format?.stages?.find(s => s.type === 'final' || s.id === 'final');
  const final = decidedTie(stage, matches);
  if (!final || !final.teams.every(id => teams?.[id]?.name)) return null;
  const second = final.teams.find(id => id !== final.winner);
  const third = decidedTie(bronze, matches)?.winner;
  return {
    places: [final.winner, second, teams[third]?.name && !final.teams.includes(third) ? third : null],
    finalId: final.games.at(-1).id,
    games: final.games.map(m => m.id).sort()
  };
}

export function podiumHTML(podium, teams, logo) {
  const labels = ['Campeón', 'Subcampeón', 'Tercer lugar'];
  const places = podium.places.map((id, i) => `<li class="podium-place place-${i+1}">
    ${i === 0 ? '<svg aria-hidden="true" viewBox="0 0 100 40" fill="currentColor"><path d="M5 5 30 19 50 0 70 19 95 5 84 31H16ZM17 35H83V40H17Z"/></svg>' : ''}
    ${id ? logo(id, 'crest') : '<span class="crest undecided" aria-hidden="true">?</span>'}
    <strong>${id ? esc(teams[id].name) : 'Por definir'}</strong>
    <div class="podium-step"><span aria-hidden="true">${i+1}</span>${labels[i]}</div>
  </li>`).join('');
  return `<section class="podium" aria-label="Podio del campeonato">
    <div class="podium-head"><b>Podio del campeonato</b>
      <button type="button" data-featured-match="${esc(podium.finalId)}">Ver final <span aria-hidden="true">→</span></button>
    </div><ol>${places}</ol>
    ${podium.places.every(id => teams[id]?.name) ? '<button type="button" data-share-podium disabled><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8 11 15 6M8 13 15 18"/></svg>Compartir podio por WhatsApp</button><div data-podium-status role="status"></div>' : ''}
  </section>`;
}

export function updateChampion(id, tournament, matches, teams, podium = tournamentPodium(tournament, matches, teams)) {
  const winner = podium && teams[podium.places[0]];
  const key = winner && JSON.stringify(['campeonatos:champion',id,tournament.season,podium.games]);
  if (pending && pending.key === key) return;
  current?.close();
  pending = null;
  if (!winner?.name || alreadySeen(key)) return;
  pending = {
    key, name:winner.name, logo:winner.logoUrl,
    tournament:[tournament.name,tournament.season].filter(Boolean).join(' · ')
  };
  present();
}
