const menu = document.createElement('nav');
menu.className = 'app-tabs';
const screens = [
  ['partidos', 'Resultados'],
  ['posiciones', 'Clasificación'],
  ['estadisticas', 'Estadísticas'],
  ['ecosistema', 'Más']
];
const sections = document.querySelectorAll('main > section');
function openScreen(id) {
  for (const section of sections) {
    section.hidden = section.id !== id && !(id === 'partidos' && section.classList.contains('hero'))
      && !(id === 'ecosistema' && (section.id === 'solicitar' || section.querySelector('#formatInfo')));
  }
  for (const button of menu.children) {
    button.setAttribute('aria-pressed', button.dataset.screen === id);
  }
  window.scrollTo({top: 0, behavior: 'instant'});
}
for (const [id, title] of screens) {
  const button = document.createElement('button');
  button.textContent = title;
  button.dataset.screen = id;
  button.onclick = () => openScreen(id);
  menu.append(button);
}
document.querySelector('.topbar').after(menu);
openScreen('partidos');
const offline = document.createElement('div');
offline.className = 'offline';
offline.textContent = 'Sin conexión. Esperando que vuelva la red…';
menu.after(offline);
offline.hidden = navigator.onLine;
window.addEventListener('offline', () => { offline.hidden = false; });
window.addEventListener('online', () => location.reload());

