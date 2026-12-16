(() => {
  const picker = document.querySelector('#tournamentPicker');
  const display = matchMedia('(display-mode: standalone)');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const url = new URL(location.href);
  try {
    const last = localStorage.getItem('campeonatos:last');
    if (url.searchParams.has('app') && !url.searchParams.has('t') && last) {
      url.searchParams.set('t', last);
      history.replaceState(null, '', url);
    }
  } catch { /* Storage can be disabled. */ }

  picker.parentElement.insertAdjacentHTML('afterend', `
    <div class="cup-tools">
      <button id="installApp">Instalar aplicación</button>
      <button id="shareCup">Compartir QR</button>
    </div>
    <dialog id="cupDialog" aria-labelledby="cupTitle">
      <form method="dialog"><button aria-label="Cerrar">×</button></form>
      <h2 id="cupTitle"></h2>
      <div id="installHelp"></div>
      <div id="qrPanel">
        <canvas aria-label="Código QR del torneo"></canvas>
        <input readonly aria-label="Enlace del torneo">
        <div class="cup-tools">
          <a download="Campeonatos-QR.png">Descargar QR</a>
          <button id="copyCup">Copiar enlace</button>
        </div>
        <button id="sendCup">Compartir con equipos</button>
        <div role="status"></div>
      </div>
    </dialog>`);
  const dialog = document.querySelector('#cupDialog');
  const install = document.querySelector('#installApp');
  const title = dialog.querySelector('h2');
  const panel = dialog.querySelector('#qrPanel');
  const help = dialog.querySelector('#installHelp');
  const input = panel.querySelector('input');
  const status = panel.querySelector('[role=status]');
  const canvas = panel.querySelector('canvas');
  const send = panel.querySelector('#sendCup');
  const download = panel.querySelector('a');
  let promptEvent;
  let image;
  function remember() {
    const id = picker.dataset.tournament;
    if (!id) return;
    try { localStorage.setItem('campeonatos:last', id); } catch {}
  }
  new MutationObserver(remember).observe(picker, {attributes:true, attributeFilter:['data-tournament']});
  remember();
  function updateInstall() {
    install.hidden = display.matches || navigator.standalone === true;
  }
  updateInstall();
  display.addEventListener('change', updateInstall);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    install.hidden = true;
    dialog.close();
  });
  install.onclick = async () => {
    if (promptEvent) {
      const event = promptEvent;
      promptEvent = null;
      try {
        await event.prompt();
        await event.userChoice;
        return;
      } catch { /* Offer the browser menu if the prompt expired. */ }
    }
    title.textContent = 'Instalar Campeonatos';
    panel.hidden = true;
    help.hidden = false;
    help.innerHTML = ios
      ? '<p>Abre esta página en Safari y toca <b>Compartir</b>.</p><p>Elige <b>Añadir a pantalla de inicio</b>, activa <b>Abrir como app web</b> si aparece y toca <b>Añadir</b>.</p>'
      : '<p>En Chrome o Edge, abre el menú <b>⋮</b> y elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</p><p>Si abriste el enlace dentro de WhatsApp, ábrelo primero en el navegador.</p>';
    dialog.showModal();
  };

  document.querySelector('#shareCup').onclick = async () => {
    const link = new URL('./', location.href);
    const id = picker.dataset.tournament;
    if (id) link.searchParams.set('t', id);
    title.textContent = id ? picker.querySelector('.picker-current-text b').textContent : 'Campeonatos';
    input.value = link.href;
    help.hidden = true;
    panel.hidden = false;
    canvas.hidden = download.hidden = send.hidden = true;
    status.textContent = 'Generando QR…';
    dialog.showModal();
    try {
      const { default: qrcode } = await import('./qrcode.js');
      const code = qrcode(0, 'M');
      code.addData(link.href);
      code.make();
      const count = code.getModuleCount();
      const scale = 16;
      canvas.width = canvas.height = (count + 8) * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#073829';
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
          if (code.isDark(y, x)) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
        }
      }
      download.href = canvas.toDataURL('image/png');
      canvas.hidden = download.hidden = false;
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      image = new File([blob], 'Campeonatos-QR.png', {type:'image/png'});
      send.hidden = !navigator.share;
      status.textContent = '';
    } catch {
      status.textContent = 'No se pudo generar el QR. Puedes copiar el enlace.';
    }
  };
  send.onclick = async () => {
    const data = {title:title.textContent, text:title.textContent, url:input.value};
    if (navigator.canShare?.({files:[image]})) data.files = [image];
    try { await navigator.share(data); }
    catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Descarga el QR o copia el enlace para compartirlo.';
    }
  };
  panel.querySelector('#copyCup').onclick = async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Enlace copiado';
    } catch {
      input.select();
      status.textContent = 'Selecciona Copiar en el menú del navegador.';
    }
  };
})();
