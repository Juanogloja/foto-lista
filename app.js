'use strict';
const byId = id => document.getElementById(id);
const canvas = byId('canvas');
const ctx = canvas.getContext('2d');
const zoom = byId('zoom'), x = byId('pan-x'), y = byId('pan-y');
const download = byId('download');
const framing = byId('framing'), background = byId('background'), resetButton = byId('reset');
let picture, sourceName = 'frame-ready-sample', geometry, drag, loadId = 0;
const clamp = (n,low,high) => Math.max(low,Math.min(n,high));
function draw() {
  const fit = framing.value === 'fit';
  canvas.dataset.fit = String(fit);
  const [w,h] = byId('preset').value.split('x').map(Number);
  byId('size').textContent = w + ' × ' + h + ' px';
  byId('zoom-value').textContent = Number(zoom.value).toLocaleString('en',{maximumFractionDigits:2}) + '×';
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ctx.clearRect(0,0,w,h);
  geometry = undefined;
  if (!picture) return;
  if (fit || byId('format').value === 'image/jpeg') {
    ctx.fillStyle = fit ? background.value : '#ffffff';
    ctx.fillRect(0,0,w,h);
  }
  const sx = w/picture.naturalWidth, sy = h/picture.naturalHeight;
  const scale = fit ? Math.min(sx,sy) : Math.max(sx,sy) * Number(zoom.value);
  const dw = picture.naturalWidth * scale, dh = picture.naturalHeight * scale;
  if (!fit) geometry = {overflowX:Math.max(0,dw-w),overflowY:Math.max(0,dh-h)};
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const left = fit ? (w-dw)/2 : -geometry.overflowX*Number(x.value)/100;
  const top = fit ? (h-dh)/2 : -geometry.overflowY*Number(y.value)/100;
  ctx.drawImage(picture,left,top,dw,dh);
}
function reset() { zoom.value='1'; x.value='50'; y.value='50'; draw(); }
function openImage(src,name,revoke = false) {
  const seq = ++loadId;
  byId('photo-status').textContent = 'Opening image…';
  const img = new Image();
  const clean = () => { if (revoke) URL.revokeObjectURL(src); };
  img.onload = () => {
    clean(); if (seq !== loadId) return;
    picture = img; sourceName = name; reset();
    download.disabled = false;
    byId('photo-status').textContent = 'Image ready.';
  };
  img.onerror = () => { clean(); if (seq === loadId) byId('photo-status').textContent = 'Could not open the image. Try another file.'; };
  img.src = src;
}
function loadFile(file) {
  if (!file) return;
  if (!/^image\/(png|jpeg|webp|gif|avif|bmp|x-ms-bmp)$/i.test(file.type)) {
    byId('photo-status').textContent = 'Choose a JPG, PNG, WebP, GIF, AVIF, or BMP image.'; return;
  }
  if (file.size > 25 * 1024 * 1024) { byId('photo-status').textContent = 'Choose an image up to 25 MB.'; return; }
  openImage(URL.createObjectURL(file), file.name.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9_-]+/g,'-') || 'foto',true);
}
const sample = () => openImage('ejemplo.svg','frame-ready-sample');
for(const id of ['zoom','pan-x','pan-y','preset','format','background']) byId(id).addEventListener('input',draw);
byId('photo-file').addEventListener('change',event => loadFile(event.target.files[0]));
byId('sample').addEventListener('click',sample);
resetButton.addEventListener('click',reset);
function updateFraming() {
  const fit = framing.value === 'fit';
  drag = null;
  for (const control of [zoom,x,y,resetButton]) control.disabled = fit;
  byId('fit-options').hidden = !fit;
  byId('preview-help').textContent = fit
    ? 'The full image is centered. Choose a background color for the extra space.'
    : 'Drag the image or adjust the position sliders.';
  draw();
}
framing.addEventListener('change',updateFraming);
const drop = byId('drop');
drop.addEventListener('dragover',event => { event.preventDefault(); drop.dataset.active='true'; });
drop.addEventListener('dragleave',()=>{ drop.dataset.active='false'; });
drop.addEventListener('drop',event=>{ event.preventDefault(); drop.dataset.active='false'; loadFile(event.dataTransfer.files[0]); });
canvas.addEventListener('pointerdown',event=>{
  if (!geometry || (!geometry.overflowX && !geometry.overflowY)) return;
  const rect = canvas.getBoundingClientRect();
  drag = {id:event.pointerId,clientX:event.clientX,clientY:event.clientY,px:Number(x.value),py:Number(y.value),sx:canvas.width/rect.width,sy:canvas.height/rect.height};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if (!drag || event.pointerId !== drag.id) return;
  if (geometry.overflowX > 1) x.value=clamp(drag.px-100*(event.clientX-drag.clientX)*drag.sx/geometry.overflowX,0,100);
  if (geometry.overflowY > 1) y.value=clamp(drag.py-100*(event.clientY-drag.clientY)*drag.sy/geometry.overflowY,0,100);
  draw();
});
for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,()=>{drag=null;});
download.addEventListener('click',()=>{
  if (!picture) return;
  const format=byId('format').value;
  const name=sourceName+'-'+canvas.width+'x'+canvas.height+(format==='image/png'?'.png':'.jpg');
  try {
    canvas.toBlob(blob=>{
      if (!blob) { byId('photo-status').textContent = 'Could not export the image.'; return; }
      const url=URL.createObjectURL(blob), link=document.createElement('a');
      link.href=url; link.download=name; document.body.append(link); link.click(); link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      byId('photo-status').textContent = 'Download ready: ' + name;
    },format,.94);
  } catch { byId('photo-status').textContent = 'Could not export the image. Try a local file.'; }
});
const safeGuideToggle = byId('safe-guide-toggle');
if (safeGuideToggle) {
  function updateSafeGuide() {
    byId('safe-guide').hidden = !safeGuideToggle.checked;
    byId('safe-guide-help').hidden = !safeGuideToggle.checked;
  }
  safeGuideToggle.addEventListener('change',updateSafeGuide);
  updateSafeGuide();
}
updateFraming(); sample();
