import { auth, db } from './firebase.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js';
import { signInAnonymously, getAuth } from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js';
import { getDatabase, ref, onValue, query, orderByChild, equalTo } from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-database.js';
import { esc } from './common.js';
import { canPropose, setServerOffset } from './matchday.js';

onValue(ref(db, '.info/serverTimeOffset'), snap => setServerOffset(snap.val()));

// Keep the anonymous session separate from tournament administration.
const guestApp = initializeApp(db.app.options, 'invitaciones');
const guestAuth = getAuth(guestApp);
const guestDb = getDatabase(guestApp);
export let betDb = guestDb;
export async function betSession(create = false) {
  await Promise.all([auth.authStateReady(), guestAuth.authStateReady()]);
  if (guestAuth.currentUser) return guestAuth.currentUser;
  if (auth.currentUser?.emailVerified) {
    betDb = db;
    return auth.currentUser;
  }
  if (!create) return null;
  betDb = guestDb;
  return (await signInAnonymously(guestAuth)).user;
}

export function isParticipant(bet, user) {
  if (!user || !bet) return false;
  return bet.creatorUid === user.uid || bet.guestKey === 'uid:' + user.uid ||
    (bet.status === 'pendiente' && (bet.guestKey === 'link' ||
      (user.emailVerified && bet.guestKey === 'email:' + user.email)));
}

export function outcome(bet, match, user) {
  if (!isParticipant(bet, user)) return 'Sin acceso';
  if (bet.status === 'rechazada') return 'Rechazada';
  if (!match || match.local !== bet.localId || match.visitor !== bet.visitorId) return 'Partido no disponible';
  if (bet.status === 'pendiente') return canPropose(match) ? 'Pendiente' : 'Cerrada';
  if (match.status !== 'finalizado') return 'Aceptada';
  let difference = Number(match.homeScore ?? 0) - Number(match.awayScore ?? 0);
  if (!difference && bet.includePenalties && match.penaltyHome != null && match.penaltyAway != null) {
    difference = Number(match.penaltyHome) - Number(match.penaltyAway);
  }
  if (!difference) return 'Empate';
  const winner = difference > 0 ? match.local : match.visitor;
  return (bet.creatorUid === user.uid) === (winner === bet.teamId) ? 'Ganaste' : 'Perdiste';
}

export function watchHistory(tid, user, getMatch, hideShare) {
  const host = document.querySelector('#recentBets');
  const collection = ref(betDb, 'apuestasPrivadas/' + tid);
  const filters = [['creatorUid',user.uid], ['guestKey','uid:' + user.uid]];
  if (user.emailVerified) filters.push(['guestKey','email:' + user.email]);
  const groups = new Map();
  let active = true;
  function render() {
    if (!active) return;
    const bets = Object.values(Object.assign({}, ...groups.values()))
      .filter(bet => isParticipant(bet, user)).sort((a,b) => b.createdAt - a.createdAt);
    host.innerHTML = bets.length ? '<h3>Mis invitaciones</h3>' + bets.map(bet => {
      const mine = bet.creatorUid === user.uid;
      const result = outcome(bet, getMatch(bet.matchId), user);
      if (result !== 'Pendiente') hideShare(bet.id, result);
      const href = 'apuesta.html?t=' + encodeURIComponent(tid) + '&id=' + encodeURIComponent(bet.id);
      return '<a href="' + href + '"><span>' + (bet.amount === 0 ? 'Prueba · ' : '') + esc(bet.localName) + ' vs ' + esc(bet.visitorName) +
        ' · ' + (mine ? 'Para ' + esc(bet.opponent) : 'De ' + esc(bet.bettor)) +
        '</span><strong data-status="' + result.toLowerCase() + '">' + result + '</strong></a>';
    }).join('') : '';
  }
  const stops = filters.map(([field,value], index) =>
    onValue(query(collection, orderByChild(field), equalTo(value)), snapshot => {
      groups.set(index, snapshot.val() || {});
      render();
    }, () => {
      if (!active) return;
      active = false;
      host.textContent = 'No se pudo consultar tu historial privado.';
    }));
  return {render, stop() {
    active = false;
    stops.forEach(stop => stop());
    host.replaceChildren();
  }};
}
