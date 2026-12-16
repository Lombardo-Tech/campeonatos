export const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
export const slug = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const normalize = v => String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-EC');
export function dateLabel(v){ if(!v) return 'FECHA POR DEFINIR'; const d=new Date(`${v}T00:00:00`); return Number.isNaN(d.getTime())?'FECHA POR DEFINIR':d.toLocaleDateString('es-EC',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).toLocaleUpperCase('es-EC'); }
export function timeLabel(v){ if(!v) return 'POR DEFINIR'; if(/^\d{1,2}:\d{2}$/.test(v)){const [h,m]=v.split(':').map(Number);const ap=h>=12?'PM':'AM';return `${String(h%12||12).padStart(2,'0')}:${String(m).padStart(2,'0')} ${ap}`;} return String(v).toUpperCase(); }
export const now = () => new Date().toISOString();

export function imageFileToDataUrl(file,maxSize=512,quality=.82){return new Promise((resolve,reject)=>{if(!file)return resolve('');if(!file.type.startsWith('image/'))return reject(new Error('El archivo no es una imagen.'));const reader=new FileReader();reader.onerror=()=>reject(reader.error||new Error('No se pudo leer la imagen.'));reader.onload=()=>{const img=new Image();img.onload=()=>{const scale=Math.min(1,maxSize/Math.max(img.width,img.height));const w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,w,h);resolve(c.toDataURL('image/webp',quality));};img.onerror=()=>reject(new Error('No se pudo procesar la imagen.'));img.src=reader.result;};reader.readAsDataURL(file);});}

export function webLink(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  try {
    const link = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : 'https://' + text);
    return ['http:', 'https:'].includes(link.protocol) && link.hostname.includes('.') ? link.href : '';
  } catch { return ''; }
}
