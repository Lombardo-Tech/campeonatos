import { styleCrest } from './crests.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const safe = value => String(value).replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 45);
const valid = n => n != null && String(n).trim() !== '' && Number.isInteger(+n) && +n >= 0;
const css = `
@page { size:A4 portrait; margin:0 }
* { box-sizing:border-box }
body,h1,h2,p { margin:0 }
body { -webkit-text-size-adjust:100%; font: 10pt/1.32 Arial, sans-serif; color:#142e33; background:white; print-color-adjust:exact; -webkit-print-color-adjust:exact }
.page { width:210mm; height:296mm; padding:12mm 14mm 10mm; display:flex; flex-direction:column; overflow-wrap:anywhere }
.page + .page { break-before:page }
header,footer,.line,.identity,.club,.result,.signs {display:flex; align-items:center}
header,footer,.line {justify-content:space-between;gap:5mm}
header {border-top:1.6mm solid #006449;padding:5mm 0;border-bottom:1px solid #afc5bf}
.identity {gap:3mm;min-width:0}
.logo {width:14mm;height:14mm;object-fit:contain;flex:none}
.label,th {font-size:8pt;letter-spacing:1.1px;text-transform:uppercase;font-weight:bold;color:#43645d}
.issue {text-align:right;flex:none}
.issue strong {display:block;font-size:12pt;margin-top:1mm}
h1 {font-size:20pt;letter-spacing:-.8px;line-height:1.15}
h2 {font-size:13pt;letter-spacing:-.2px}
.green,.number {color:#006449}
.info {display:flex;gap:5mm;padding:4mm 0}
.info div {flex:1}
.info div:first-child,.info div:last-child {flex:1.45}
.info b {display:block;margin-top:1mm;font-size:10pt}
.result {padding:6mm 2mm 5mm;background:#eff7f3;border-block:1px solid #b5d4c6;justify-content:center}
.club {flex:1;min-width:0;flex-direction:column;gap:1.6mm;text-align:center}
.club .logo {width:19mm;height:19mm}
.club strong {font-size:14pt;line-height:1.12}
.total {width:51mm;text-align:center}
.score {font-size:34pt;font-weight:800;line-height:1.25;letter-spacing:-1px}
.score span {font-weight:400;color:#648379}
.pens {margin:1mm auto 0;color:#005e43;font-size:11pt;font-weight:bold}
.line {margin:5mm 0 2.5mm}
.number {margin-right:2mm;font-size:9pt}
table {border-collapse:collapse;width:100%;table-layout:fixed}
th,td {padding:1.8mm 2mm;text-align:left;border-bottom:1px solid #d5e1dd}
th {background:#e9f1ee;border-top:1px solid #b5ccc4;letter-spacing:.6px;font-size:7.8pt}
.stats :not(:first-child) {text-align:center}
.stats td:not(:first-child),.minute {font-weight:bold;font-variant-numeric:tabular-nums}
.stats td:first-child {font-weight:bold}
.event {font-weight:bold;color:#006449}
.amarilla {color:#835800}
.roja {color:#ad2e2e}
.blank {color:#516961;padding:4mm 2mm}
.notes {height:8mm;border-bottom:1px solid #a8bdb5}
.signs {gap:7mm;margin:21mm 0 4mm}
.signs div {flex:1;text-align:center;border-top:1px solid #3d6059;padding-top:2mm;font-size:9pt;font-weight:bold}
.signs small {display:block;margin-top:1mm;font-weight:normal;color:#526866;font-size:8pt}
footer {margin-top:auto;border-top:1px solid #94afa6;padding-top:3mm;font-size:8pt;color:#425f58}
footer b {color:#006449;letter-spacing:.8px}
footer span {flex:none}
main,footer {flex-shrink:0}
`;

function crest(src) {
  if (!/^(https:\/\/|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(src || '')) return '';
  const cors = window.Capacitor?.Plugins?.ActaPrinter && /^https:/i.test(src) ? 'crossorigin="anonymous"' : "";
  return `<img ${cors} class="logo" alt="" referrerpolicy="no-referrer" src="${esc(src)}">`;
}

function matchData({tournament:t={}, match:m, teams={}, events={}}) {
  const ids = [m.local, m.visitor];
  const names = ids.map((id,i) => teams[id]?.name || (i ? 'Visitante' : 'Local'));
  const scores = [m.homeScore, m.awayScore].map(n => valid(n) ? +n : '—');
  const date = new Date(m.dateValue + 'T12:00:00Z');
  const day = Number.isNaN(+date) ? 'Por definir' : date.toLocaleDateString('es-EC',
    {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  const half = Number(m.liveHalfMinutes ?? t.format?.halfMinutes);
  const stage = [m.roundLabel || m.phase || 'Partido', m.group && 'Grupo ' + m.group].filter(Boolean).join(' · ');
  const log = Object.values(events || {}).filter(Boolean).map(e => ({...e, type:String(e.type || '').toLowerCase()}))
    .sort((a,b) => (parseFloat(a.minute) || 0) - (parseFloat(b.minute) || 0));
  const header = `<header><div class="identity">${crest(t.logoUrl)}<div>
    <div class="label green">Acta de partido · ${esc(t.season || date.getUTCFullYear() || 'Torneo')}</div>
    <h1>${esc(t.name || 'Campeonato')}</h1></div></div>
    <div class="issue"><div class="label green">Finalizado</div><strong>${esc(stage)}</strong></div></header>`;
  const info = [['Fecha',day],['Hora',m.time || 'Sin registro'],['Duración',half > 0 ? `2 × ${half} min` : 'Sin registro'],
    [m.venue || m.location ? 'Sede' : 'Localidad', m.venue || m.location || t.location || 'Sin registro']];
  const club = i => `<div class="club">${crest(teams[ids[i]]?.logoUrl)}<strong>${esc(names[i])}</strong>
    <span class="label">${i ? 'Visitante' : 'Local'}</span></div>`;
  const pens = valid(m.penaltyHome) && valid(m.penaltyAway) && +m.penaltyHome !== +m.penaltyAway
    ? `<div class="pens">Penales &nbsp;${+m.penaltyHome} – ${+m.penaltyAway}</div>` : '';
  const stats = ids.map((id,i) => {
    const count = type => log.filter(e => e.team === id && e.type === type).length;
    return `<tr><td>${esc(names[i])}</td><td>${scores[i]}</td><td>${count('amarilla')}</td><td>${count('roja')}</td></tr>`;
  }).join('');
  const summary = `<div class="info">${info.map(([k,v]) => `<div><span class="label">${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
    <div class="result">${club(0)}<div class="total"><div class="label">Marcador final</div>
    <div class="score">${scores[0]} <span>–</span> ${scores[1]}</div>${pens}</div>${club(1)}</div>
    <div class="line"><h2><span class="number">01</span>Resumen por equipo</h2></div>
    <table class="stats"><thead><tr><th style="width:43%">Equipo</th><th>Goles</th><th>Amarillas</th><th>Rojas</th></tr></thead>
    <tbody>${stats}</tbody></table>`;
  const row = e => {
    const type = new Map([['gol','Gol'],['amarilla','Amarilla'],['roja','Roja']]).get(e.type);
    return `<tr><td class="minute">${e.minute != null && e.minute !== '' ? esc(e.minute)+'′' : '—'}</td>
      <td class="event ${type ? e.type : ''}">${esc(type || e.type || 'Incidencia')}</td>
      <td>${esc(e.player || '—')}</td><td>${esc(names[ids.indexOf(e.team)] || '—')}</td></tr>`;
  };
  const rows = log.length ? log.map(row) : ['<tr><td class="blank" colspan="4">Sin incidencias registradas.</td></tr>'];
  const end = `<div class="line"><h2><span class="number">03</span>Observaciones del árbitro</h2></div>
    <div class="notes"></div><div class="notes"></div><div class="notes"></div>
    <div class="signs">${['Delegado local','Árbitro principal','Delegado visitante'].map(role =>
      `<div>${role}<small>Nombre y firma</small></div>`).join('')}</div>`;
  const title = `Acta-${safe(names[0])}-vs-${safe(names[1])}-${safe(m.dateValue || stage)}`;
  return {header,summary,rows,end,title,caption:esc(names.join('  /  ') + '  ·  ' + day)};
}

// Measure using the same A4 dimensions as the print document, including the
// footer. Repeat table headers and keep the three signatures together.
function paginate(doc, data) {
  const pages = [];
  function page(first) {
    const el = doc.createElement('section');
    el.className = 'page';
    el.innerHTML = `<main>${data.header}${first ? data.summary : ''}</main>
      <footer><b>CAMPEONATOS</b>${data.caption}<span>00 / 00</span></footer>`;
    doc.body.append(el);
    pages.push(el);
    return el.querySelector('main');
  }
  const fits = main => main.offsetHeight + main.nextElementSibling.offsetHeight + 16 < main.parentElement.clientHeight - 22 * 96 / 25.4;
  function table(main) {
    main.insertAdjacentHTML('beforeend', `<div class="line"><h2><span class="number">02</span>Incidencias${pages.length > 1 ? ' · continuación' : ''}</h2></div>
      <table><thead><tr><th style="width:10%">Min.</th><th style="width:20%">Acción</th><th style="width:39%">Jugador</th><th>Equipo</th></tr></thead><tbody></tbody></table>`);
    return main.lastElementChild.tBodies[0];
  }
  let main = page(true);
  let body = table(main);
  for (const html of data.rows) {
    body.insertAdjacentHTML('beforeend', html);
    if (!fits(main)) {
      const row = body.lastElementChild;
      main = page(false);
      body = table(main);
      body.append(row);
    }
  }
  main.insertAdjacentHTML('beforeend', '<section>' + data.end + '</section>');
  if (!fits(main)) {
    const closing = main.lastElementChild;
    const last = page(false);
    if (body.rows.length > 1) table(last).append(body.lastElementChild);
    last.append(closing);
  }
  const closingPage = pages.at(-1).querySelector("main");
  for (let i = 0; i < 3; i++) {
    const line = closingPage.querySelector(".notes");
    const extra = line.cloneNode();
    line.after(extra);
    if (!fits(closingPage)) { extra.remove(); break; }
  }
  pages.forEach((el,i) => el.querySelector('footer span').textContent = `Página ${i+1} de ${pages.length}`);
}

export async function downloadMatchActPDF(input) {
  if (input.match?.status?.toLowerCase() !== 'finalizado')
    throw new Error('El acta solo puede descargarse cuando el partido está finalizado.');
  const data = matchData(input);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden','true');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:none;pointer-events:none';
  document.body.append(frame);
  try {
    const doc = frame.contentDocument;
    doc.open();
    doc.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(data.title)}</title>
      <style>${css}</style></head><body></body></html>`);
    doc.close();
    paginate(doc, data);
    await Promise.all([...doc.images].map(async img => {
      try {
        await Promise.race([img.decode(),new Promise((_,fail) => setTimeout(fail,5000))]);
      } catch { img.remove(); }
    }));
    await Promise.all([...doc.querySelectorAll('.club img')].map(img => styleCrest(img, true)));
    const printer = window.Capacitor?.Plugins?.ActaPrinter;
    if (printer) {
      // Embed public HTTPS crests before passing the offline document to Android.
      for (const img of [...doc.images]) {
        if (img.src.startsWith("data:")) continue;
        try {
          const canvas = doc.createElement("canvas");
          const factor = Math.min(1, 512 / Math.max(img.naturalWidth,img.naturalHeight));
          canvas.width = img.naturalWidth * factor; canvas.height = img.naturalHeight * factor;
          canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
          img.src = canvas.toDataURL();
        } catch { img.remove(); }
      }
      await printer.print({title:data.title, html:'<!doctype html>' + doc.documentElement.outerHTML});
    } else {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    }
    return data.title + '.pdf';
  } finally {
    setTimeout(() => frame.remove(), 60000);
  }
}
