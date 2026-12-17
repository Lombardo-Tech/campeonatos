import { knockoutTies } from './knockout.js';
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

export function updateChampion(id, tournament, matches, teams) {
  const stage = tournament?.format?.stages?.find(s => s.type === 'final' || s.id === 'final');
  const games = stage?.id ? Object.entries(matches)
    .filter(([,m]) => m.stageId === stage.id || (!m.stageId && stage.name && m.phase === stage.name))
    .map(([id,m]) => ({...m,id})) : [];
  const validScore = n => n != null && String(n).trim() !== "" && Number.isInteger(+n) && +n >= 0;
  const scored = games.every(m => validScore(m.homeScore) && validScore(m.awayScore));
  const ties = games.length && scored ? knockoutTies(stage,games) : [];
  const winner = ties.length === 1 && ties[0].winner && teams?.[ties[0].winner];
  const key = winner && JSON.stringify(['campeonatos:champion',id,tournament.season, games.map(m=>m.id).sort()]);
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
