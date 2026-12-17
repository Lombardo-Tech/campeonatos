(() => {
  const picker = document.querySelector('#tournamentPicker');
  const display = matchMedia('(display-mode: standalone)');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = !ios && (navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent));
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
      ${android
        ? '<a id="installApp" href="./downloads/Campeonatos-V1.5.1.apk" download aria-label="Instalar Campeonatos para Android, descargar APK de 4,6 MB">Instalar</a>'
        : '<button id="installApp" type="button">Instalar</button>'}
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
  const embedded = /WhatsApp|Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent)
    || (ios && !/Safari|CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent));
  let promptEvent;
  let prompting = false;
  let image;
  function remember() {
    const id = picker.dataset.tournament;
    if (!id) return;
    try { localStorage.setItem('campeonatos:last', id); } catch {}
  }
  new MutationObserver(remember).observe(picker, {attributes:true, attributeFilter:['data-tournament']});
  remember();
  function updateInstall() {
    install.hidden = window.Capacitor?.isNativePlatform?.() || (!android && (display.matches || navigator.standalone === true));
  }
  updateInstall();
  display.addEventListener('change', updateInstall);
  window.addEventListener('beforeinstallprompt', event => {
    if (ios) return;
    event.preventDefault();
    if (android) return;
    promptEvent = event;
    if (dialog.open && !help.hidden) {
      help.innerHTML = '<button type="button" class="install-now">Instalar ahora</button>';
      help.querySelector('button').onclick = () => {
        dialog.close();
        install.click();
      };
    }
  });
  window.addEventListener('appinstalled', () => {
    if (android) return;
    promptEvent = null;
    install.hidden = true;
    if (dialog.open && !help.hidden) dialog.close();
  });
  function showInstallSteps() {
    title.textContent = 'Instalar Campeonatos';
    panel.hidden = true;
    help.hidden = false;
    if (embedded) {
      help.innerHTML = '<p>Abre el menú de esta ventana y toca <b>Abrir en ' +
        (ios ? 'Safari' : 'Chrome') + '</b>. Allí, toca <b>Instalar</b>.</p>';
    } else if (ios) {
      help.innerHTML = `
        <ol>
          <li><div>Toca <b>Compartir</b>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 15V2m-4 4 4-4 4 4M7 10H4v12h16V10h-3"/>
            </svg><small>Si no lo ves, abre el menú de Safari.</small></div></li>
          <li><div>Elige <b>Añadir a pantalla de inicio</b>.</div></li>
          <li><div>Toca <b>Añadir</b>.<small>Si aparece «Abrir como app web», déjalo activado.</small></div></li>
        </ol>`;
    } else {
      help.innerHTML = '<ol><li><div>Abre el menú <b>⋮</b> del navegador.</div></li>' +
        '<li><div>Toca <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</div></li></ol>';
    }
    dialog.showModal();
  }
  install.onclick = async () => {
    if (prompting) return;
    remember();
    if (android) return; // Let the browser handle the download link.
    if (ios) {
      const home = new URL('./', location.href);
      const id = picker.dataset.tournament || new URLSearchParams(location.search).get('t');
      if (id) home.searchParams.set('t', id);
      history.replaceState(history.state, '', home);
      window.dispatchEvent(new Event('hashchange'));
      window.scrollTo(0, 0);
    }
    if (promptEvent) {
      prompting = true;
      const event = promptEvent;
      promptEvent = null;
      try {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'accepted') install.hidden = true;
        return;
      } catch { /* Offer the browser menu if the prompt expired. */ }
      finally { prompting = false; }
    }
    showInstallSteps();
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
