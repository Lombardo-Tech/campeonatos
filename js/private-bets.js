import { auth, db } from './firebase.js';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendEmailVerification, reload, getIdToken } from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js';
import { ref, onValue, query, orderByChild, equalTo } from 'https://www.gstatic.com/firebasejs/12.1.0/firebase-database.js';
import { esc } from './common.js';
import { canPropose } from './matchday.js';

export function betAccount(host, change) {
  // Older versions cached participants' names under tournament-wide keys.
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('bets:')) localStorage.removeItem(key);
    }
  } catch { /* Storage may be disabled. */ }
  host.innerHTML = `
    <form class="bet-login">
      <label>Correo electrónico<input type="email" autocomplete="username" required></label>
      <label>Contraseña<input type="password" autocomplete="current-password" minlength="6" required></label>
      <button class="btn primary" type="submit">Entrar</button>
      <button class="btn" type="submit" value="register">Crear cuenta</button>
    </form>
    <div class="bet-session" hidden>
      <svg class="mail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="3"/>
        <path d="m3 7 8 6q1 1 2 0l8-6"/>
      </svg>
      <h3>Verifica tu correo</h3>
      <b dir="auto"></b>
      <p role="status"></p>
      <button class="btn verify" type="button">Enviar verificación</button>
      <button class="btn refresh" type="button">Ya verifiqué mi correo</button>
      <button class="btn exit" type="button">Cerrar sesión</button>
    </div>
    <p class="login-status" role="status"></p>`;
  const login = host.querySelector('form');
  const session = host.querySelector('.bet-session');
  const loginStatus = host.querySelector('.login-status');
  const sessionStatus = session.querySelector('p');
  let info = loginStatus;
  const verify = host.querySelector('.verify');
  const refresh = host.querySelector('.refresh');
  function show(user) {
    login.hidden = !!user;
    session.hidden = !user;
    loginStatus.hidden = !!user;
    info = user ? sessionStatus : loginStatus;
    session.classList.toggle('verified', !!user?.emailVerified);
    session.querySelector('b').textContent = user?.email || '';
    verify.hidden = refresh.hidden = !!user?.emailVerified;
    info.textContent = !user ? 'Inicia sesión con tu correo para consultar tus invitaciones.'
      : user.emailVerified ? '' : 'Abre el enlace de verificación que recibiste y vuelve aquí para continuar.';
    change(user?.emailVerified ? user : null);
  }
  onAuthStateChanged(auth, show);
  async function perform(action) {
    const buttons = host.querySelectorAll('button');
    buttons.forEach(button => button.disabled = true);
    try { await action(); }
    catch (error) {
      info.textContent = error.code === 'auth/too-many-requests' ? 'Espera un momento antes de reintentar.'
        : 'No se pudo completar la solicitud. Revisa tus datos y tu conexión.';
    } finally { buttons.forEach(button => button.disabled = false); }
  }
  async function sendVerification() {
    await sendEmailVerification(auth.currentUser);
    info.textContent = 'Correo enviado. Abre el enlace y vuelve aquí para continuar. Si no lo ves, revisa el correo no deseado.';
    verify.textContent = 'Reenviar verificación';
  }
  login.onsubmit = event => {
    event.preventDefault();
    const register = event.submitter?.value === 'register';
    perform(async () => {
      const method = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await method(auth, login.elements[0].value.trim(), login.elements[1].value);
      login.reset();
      if (register) await sendVerification();
    });
  };
  verify.onclick = () => perform(sendVerification);
  refresh.onclick = () => perform(async () => {
    await reload(auth.currentUser);
    await getIdToken(auth.currentUser, true);
    show(auth.currentUser);
  });
  host.querySelector('.exit').onclick = () => perform(() => signOut(auth));
}

export function isParticipant(bet, user) {
  if (!user?.emailVerified || !bet) return false;
  return bet.creatorUid === user.uid || bet.guestKey === 'uid:' + user.uid ||
    (bet.status === 'pendiente' && bet.guestKey === 'email:' + user.email);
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
  const collection = ref(db, 'apuestasPrivadas/' + tid);
  const filters = [['creatorUid',user.uid], ['guestKey','email:' + user.email], ['guestKey','uid:' + user.uid]];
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
      return '<a href="' + href + '"><span>' + esc(bet.localName) + ' vs ' + esc(bet.visitorName) +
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
