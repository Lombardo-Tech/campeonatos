import { styleCrest } from './crests.js';

async function crest(team) {
  if (!team.logoUrl) return null;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.src = team.logoUrl;
  await img.decode();
  await styleCrest(img, true);
  return img;
}

export async function podiumImage(tournament, clubs) {
  const images = await Promise.all(clubs.map(crest));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1080;
  const c = canvas.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const text = (label,x,y,size,width,color,weight=800) => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px Arial, sans-serif`;
    c.fillText(label,x,y,width);
  };
  const gold = '#ffe194';
  const bg = c.createRadialGradient(540,430,35,540,470,780);
  bg.addColorStop(0,'#227753');
  bg.addColorStop(.55,'#054536');
  bg.addColorStop(1,'#011f20');
  c.fillStyle = bg;
  c.fillRect(0,0,1080,1080);
  c.save();
  c.translate(540,445);
  for (let i=0;i<36;i++) {
    c.rotate(Math.PI/18);
    c.fillStyle = 'rgba(255,235,160,.035)';
    c.beginPath(); c.moveTo(0,0); c.lineTo(900,-36); c.lineTo(900,36); c.fill();
  }
  c.restore();
  for (let i=0;i<96;i++) {
    const x = (i*439+89)%1080, y = (i*i*37+28)%960;
    if (x>75 && x<1005 && (y<230 || y>480 || Math.abs(x-540)<172)) continue;
    c.save(); c.translate(x,y); c.rotate(i*2.4);
    c.fillStyle = [gold,'#52ce94','#fff8d5'][i%3]; c.globalAlpha = .48 + (i%5)*.1;
    c.fillRect(-4,-9,6+i%4,13+i%8); c.restore();
  }
  text('P O D I O   D E L   C A M P E O N A T O',540,79,28,885,gold);
  text(tournament.name || 'Campeonato',540,155,62,950,'white',900);
  const subtitle = [tournament.location,tournament.season].filter(Boolean).join('   ·   ');
  if (subtitle) text(subtitle,540,221,31,915,'#d0ebda',600);
  const colors = [['#fff1b3','#eeb441'],['#eff7ff','#a6bbcb'],['#ffd3a6','#d38b56']];
  const labels = ['CAMPEÓN','SUBCAMPEÓN','TERCER LUGAR'];
  clubs.forEach((team,i) => {
    const x = [540,208,872][i], top = [678,772,826][i];
    const size = i ? 192 : 234;
    const y = top - 120 - size/2;
    const [light,dark] = colors[i];
    if (!i) {
      c.save(); c.translate(x-50,y-size/2-75);
      c.fillStyle = gold;
      c.fill(new Path2D('M5 5 30 19 50 0 70 19 95 5 84 31H16ZM17 35H83V40H17Z'));
      c.restore();
    }
    const img = images[i];
    if (img) {
      const scale = size/Math.max(img.naturalWidth,img.naturalHeight);
      const w = img.naturalWidth*scale, h = img.naturalHeight*scale;
      c.save(); c.shadowColor = '#001c1c90'; c.shadowBlur = 24; c.shadowOffsetY = 10;
      c.drawImage(img,x-w/2,y-h/2,w,h); c.restore();
    } else {
      c.fillStyle = light; c.beginPath(); c.arc(x,y,size*.42,0,Math.PI*2); c.fill();
      text(team.name.slice(0,2).toUpperCase(),x,y,60,118,'#063728');
    }
    const name = team.name.toUpperCase();
    c.font = '900 42px Arial, sans-serif';
    const words = name.split(/\s+/);
    if (c.measureText(name).width>305 && words.length>1) {
      let split = 1;
      for(let j=2;j<words.length;j++) {
        if (Math.abs(words.slice(0,j).join(' ').length-name.length/2) <
            Math.abs(words.slice(0,split).join(' ').length-name.length/2)) split=j;
      }
      text(words.slice(0,split).join(' '),x,top-79,36,306,'white',900);
      text(words.slice(split).join(' '),x,top-38,36,306,'white',900);
    } else text(name,x,top-56,i?42:49,306,i?'white':gold,900);
    const step = c.createLinearGradient(x-155,top,x+155,1000);
    step.addColorStop(0,light); step.addColorStop(.78,dark);
    c.fillStyle = step;
    c.beginPath(); c.roundRect(x-159,top,318,991-top,[20,20,0,0]); c.fill();
    c.fillStyle = '#ffffff80'; c.fillRect(x-141,top,282,5);
    text(String(i+1),x,top+65,i?80:94,220,'#10372e',900);
    text(labels[i],x,top+132,31,287,'#10372e');
  });
  c.fillStyle = '#021f1d'; c.fillRect(0,991,1080,89);
  text('C A M P E O N A T O S',540,1037,24,800,'#d3ecd8');
  const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
  if (!blob) throw new Error('PNG');
  return new File([blob],'Podio-Campeonatos.png',{type:'image/png'});
}

// Prepare before the tap so the browser still has a user gesture for Web Share.
let cached;
export function preparePodiumShare(root, podium, teams, tournament) {
  const button = root.querySelector('[data-share-podium]');
  if (!button) return;
  const status = root.querySelector('[data-podium-status]');
  const clubs = podium.places.map(id => teams[id]);
  const fields = [tournament.name,tournament.season,tournament.location,...clubs.flatMap(t=>[t.name,t.logoUrl])];
  async function prepare() {
    button.disabled = true;
    try {
      if (!cached || !fields.every((v,i)=>v===cached.fields[i])) {
        cached = {fields, file:podiumImage(tournament,clubs)};
      }
      const file = await cached.file;
      if (!button.isConnected) return;
      status.textContent = '';
      button.onclick = () => share(file,button,status);
    } catch {
      if (!button.isConnected) return;
      cached = null;
      status.textContent = 'No se pudo preparar la imagen. Toca el botón para reintentar.';
      button.onclick = prepare;
    } finally { button.disabled = false; }
  }
  prepare();
}

async function share(file, button, status) {
  const native = window.Capacitor?.Plugins?.PodiumShare;
  button.disabled = true;
  status.textContent = '';
  try {
    if (native) {
      const data = await new Promise((resolve,reject)=>{
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await native.send({data});
    } else if (navigator.share && navigator.canShare?.({files:[file]})) {
      await navigator.share({files:[file]});
    } else download(file,status);
  } catch (error) {
    if (error.name === 'AbortError') return;
    if (native) status.textContent = 'No se pudo abrir WhatsApp. Vuelve a intentarlo.';
    else download(file,status);
  } finally { button.disabled = false; }
}

function download(file,status) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  status.textContent = 'Abre WhatsApp y adjunta la imagen desde Descargas.';
}
