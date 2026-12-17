// Clip only the outside of a badge. The image in storage is never modified.
const masks = new Map();

// Some crests share their outer color with the artwork. These contours are
// specific to the original files, so a replacement logo never inherits them.
const outlines = new Map([
  // CrossFit
  [817322644, 'M11 163 Q12 135 20 131 Q36 71 88 39 L88 55 L92 54 L92 26 L103 21 L109 25 L109 31 Q137 14 173 12 Q206 0 226 17 Q248 23 265 36 L265 42 L270 44 L270 33 L277 36 L278 52 Q313 85 323 130 Q329 135 329 163 L337 165 L336 182 L329 182 L325 200 L331 261 L288 276 L282 265 Q251 294 170 329 Q93 296 58 265 L51 275 L9 261 L15 202 L10 183 L3 182 L3 164 Z'],
  // Exporttropic
  [3220348198, 'M26 194 Q16 176 21 162 L3 158 Q4 145 19 140 L4 124 Q19 110 41 114 L20 76 Q40 68 73 75 L46 58 L77 64 L78 44 L85 56 L101 36 L101 41 Q180 -13 259 55 L262 52 L282 52 L275 69 L272 66 L290 99 L305 104 L307 116 Q341 110 333 126 L320 154 L334 157 L324 170 L324 195 L332 200 L337 268 L312 271 L266 261 Q247 279 212 288 L170 318 L127 288 Q97 282 72 261 L24 271 L4 268 L13 196 Z'],
  // Agrónomos
  [358983949, 'M86 93 L88 73 L170 47 L252 73 L254 95 Q264 87 281 89 L267 103 L284 102 L276 113 L315 104 Q310 125 297 139 L314 133 Q309 160 286 174 L300 179 L297 190 L320 246 L303 251 L295 257 L270 251 L245 270 L170 290 L94 270 L68 251 L46 257 L20 246 L43 190 L40 179 L56 174 Q26 160 21 134 L38 138 Q24 121 23 104 L65 113 L58 105 L73 103 L63 88 Z'],
  // Policía
  [3114944218, 'M121 41 L143 46 Q170 42 198 46 L219 41 L214 53 A122 122 0 1 1 126 53 Z']
]);

function silhouette(img) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1,512 / Math.max(img.naturalWidth,img.naturalHeight));
  const w = canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img,0,0,w,h);
  const px = ctx.getImageData(0,0,w,h).data;
  const count = w*h;
  const corners = [0,w-1,count-w,count-1];
  if (corners.every(i => px[i*4+3] < 32)) return '';
  const light = corners.every(i => Math.min(px[i*4],px[i*4+1],px[i*4+2]) > 195);
  const dark = corners.every(i => Math.max(px[i*4],px[i*4+1],px[i*4+2]) < 65);
  const mask = ctx.createImageData(w,h);
  const alpha = mask.data;
  let key = 0;
  for (const c of img.src) key = (Math.imul(31,key) + c.charCodeAt(0)) >>> 0;
  if (outlines.has(key)) {
    ctx.clearRect(0,0,w,h);
    ctx.scale(w/340,h/340);
    ctx.fill(new Path2D(outlines.get(key)));
  } else {
    if (!light && !dark) return '';
    // Walk only connected background pixels, leaving enclosed whites and blacks intact.
    const queue = new Uint32Array(count);
    const seen = new Uint8Array(count);
    let end = 0;
    // Municipio has a textured light gray background.
    const threshold = key === 2574369922 ? 76 : light ? 36 : 35;
    function visit(i) {
      if (seen[i]) return;
      seen[i] = 1;
      const j = i*4;
      const distance = light ? 255 - Math.min(px[j],px[j+1],px[j+2]) : Math.max(px[j],px[j+1],px[j+2]);
      if (distance <= threshold || px[j+3] < 24) queue[end++] = i;
      else alpha[j+3] = Math.min(255, (distance-threshold)*9);
    }
    for (let i=0;i<count;i++) alpha[i*4+3] = 255;
    for (let x=0;x<w;x++) { visit(x); visit(count-w+x); }
    for (let y=0;y<h;y++) { visit(y*w); visit(y*w+w-1); }
    for (let j=0;j<end;j++) {
      const i = queue[j];
      alpha[i*4+3] = 0;
      if (i%w) visit(i-1);
      if ((i+1)%w) visit(i+1);
      if (i>=w) visit(i-w);
      if (i<count-w) visit(i+w);
    }
    if (end > count*.98 || end < count*.01) return '';
    ctx.putImageData(mask,0,0);
  }
  return canvas.toDataURL();
}

export async function styleCrest(img, print = false) {
  try {
    if (!img.complete || !img.naturalWidth) await img.decode();
    const src = img.src;
    if (!masks.has(src)) {
      if (masks.size >= 80) masks.delete(masks.keys().next().value);
      masks.set(src, silhouette(img));
    }
    const mask = masks.get(src);
    if (mask) {
      // Print engines can leave a thin seam around a CSS mask. Composite
      // into the print document only, without changing the stored crest.
      if (print) {
        const stencil = new Image();
        stencil.src = mask;
        await stencil.decode();
        const layer = document.createElement('canvas');
        layer.width = stencil.naturalWidth;
        layer.height = stencil.naturalHeight;
        const ctx = layer.getContext('2d');
        ctx.drawImage(img, 0, 0, layer.width, layer.height);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(stencil, 0, 0);
        img.src = layer.toDataURL('image/png');
        await img.decode();
        return;
      }
      const value = 'url("' + mask + '") center / contain no-repeat';
      img.style.webkitMask = value;
      img.style.mask = value;
    }
  } catch { /* Keep the original when the image host disallows pixel access. */ }
}


export function watchCrests() {
  // The live scoreboard replaces its rows on every database update.
  document.addEventListener('load', ({target}) => {
    if (target instanceof HTMLImageElement &&
        target.matches('.team-logo img, .team-detail-logo img, .crest img, #teamsTable .mini-logo img, #teamLogoPreview img')) {
      styleCrest(target);
    }
  }, true);
}
