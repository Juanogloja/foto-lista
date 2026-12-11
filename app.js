'use strict';
/* Foto Lista · Juano Labs · @diegx_xd_gl — todo se procesa en el navegador. */
const $ = id => document.getElementById(id);
const lienzo = $('lienzo'), ctx = lienzo.getContext('2d');

const FORMATOS = [
  { id: 'post', n: 'Post 4:5', w: 1080, h: 1350 },
  { id: 'cuad', n: 'Cuadrado', w: 1080, h: 1080 },
  { id: 'hist', n: 'Historia / Reel', w: 1080, h: 1920 },
  { id: 'horiz', n: 'Horizontal', w: 1080, h: 566 },
  { id: 'pano', n: 'Carrusel panorámico', w: 1080, h: 1350, pano: true }
];
const FILTROS = [
  ['Original', 'none'], ['Vívido', 'saturate(1.45) contrast(1.08)'], ['Cálido', 'sepia(.25) saturate(1.3) hue-rotate(-8deg) brightness(1.04)'],
  ['Frío', 'saturate(1.1) hue-rotate(12deg) brightness(1.03) contrast(1.05)'], ['B&N', 'grayscale(1) contrast(1.15)'],
  ['Vintage', 'sepia(.55) contrast(.92) brightness(1.06) saturate(.85)'], ['Drama', 'contrast(1.35) saturate(1.2) brightness(.92)'],
  ['Suave', 'brightness(1.08) contrast(.9) saturate(.9)']
];
const SWATCHES = ['#ffffff', '#000000', '#f5eee7', '#ff3d81', '#8b5cff', '#ffa53b', '#2de2e6'];

const st = { img: null, fmt: FORMATOS[0], piezas: 3, modo: 'fondo', color: '#ffffff', zoom: 1, ox: 0, oy: 0, margen: 0, filtro: 'none', firma: '', tipo: 'image/jpeg' };
const soportaFiltro = (() => { const c = document.createElement('canvas').getContext('2d'); c.filter = 'blur(1px)'; return c.filter === 'blur(1px)'; })();

/* ---------- UI ---------- */
$('formatos').replaceChildren(...FORMATOS.map((f, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.setAttribute('aria-pressed', String(i === 0));
  const r = f.pano ? [34, 14] : [Math.round(26 * f.w / Math.max(f.w, f.h)), Math.round(26 * f.h / Math.max(f.w, f.h))];
  b.innerHTML = '<i style="width:' + r[0] + 'px;height:' + r[1] + 'px"></i><span></span>';
  b.querySelector('span').textContent = f.n;
  b.onclick = () => { st.fmt = f; st.ox = st.oy = 0; marcar($('formatos'), b); $('panoBox').hidden = !f.pano; pintar(); };
  return b;
}));
function marcar(grupo, activo) { grupo.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === activo))); }

$('modos').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  st.modo = b.dataset.modo; marcar($('modos'), b); $('colorBox').hidden = st.modo !== 'color'; st.ox = st.oy = 0; pintar();
});
$('tipos').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.tipo = b.dataset.tipo; marcar($('tipos'), b); });
$('swatches').replaceChildren(...SWATCHES.map(c => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.style.cssText = 'width:34px;height:34px;padding:0;background:' + c;
  b.setAttribute('aria-label', 'Color ' + c); b.onclick = () => { st.color = c; $('color').value = c; pintar(); }; return b;
}));
$('color').oninput = e => { st.color = e.target.value; pintar(); };
$('zoom').oninput = e => { st.zoom = e.target.value / 100; pintar(); };
$('margen').oninput = e => { st.margen = Number(e.target.value); pintar(); };
$('piezas').oninput = e => { st.piezas = Number(e.target.value); $('piezasV').textContent = st.piezas; st.ox = st.oy = 0; pintar(); };
$('firma').oninput = e => { st.firma = e.target.value.trim(); pintar(); };

/* ---------- carga ---------- */
function cargar(src, revoke) {
  const im = new Image();
  im.onload = () => {
    st.img = im; st.ox = st.oy = 0; st.zoom = 1; $('zoom').value = 100;
    $('drop').hidden = true; $('descargar').disabled = $('compartir').disabled = false;
    miniaturas(); pintar(); JL.toast('Foto cargada ✓');
    if (revoke) setTimeout(() => URL.revokeObjectURL(src), 4000);
  };
  im.onerror = () => JL.toast('No se pudo abrir esa imagen');
  im.src = src;
}
function desdeArchivo(f) { if (f && f.type.startsWith('image/')) cargar(URL.createObjectURL(f), true); else JL.toast('Elige un archivo de imagen'); }
$('archivo').onchange = e => desdeArchivo(e.target.files[0]);
$('ejemplo').onclick = () => cargar('ejemplo.svg');
const drop = $('preview');
['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('over'); }));
['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); $('drop').classList.remove('over'); }));
drop.addEventListener('drop', e => desdeArchivo(e.dataTransfer.files[0]));
document.addEventListener('paste', e => { const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/')); if (it) desdeArchivo(it.getAsFile()); });

/* ---------- render ---------- */
function dims() { return st.fmt.pano ? [st.fmt.w * st.piezas, st.fmt.h] : [st.fmt.w, st.fmt.h]; }

function difuminado(img, W, H) {
  const s = 1 / 28, c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * s)); c.height = Math.max(1, Math.round(H * s));
  const x = c.getContext('2d'), k = Math.max(c.width / img.width, c.height / img.height);
  x.drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 2, img.width * k, img.height * k);
  return c;
}

function render(g, W, H, guias) {
  g.save();
  g.clearRect(0, 0, W, H);
  const m = Math.round(st.margen / 100 * Math.min(W, H));
  if (m) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); }
  const ax = m, ay = m, aw = W - 2 * m, ah = H - 2 * m;
  g.beginPath(); g.rect(ax, ay, aw, ah); g.clip();
  if (!st.img) { g.fillStyle = '#15121f'; g.fillRect(ax, ay, aw, ah); g.restore(); return; }
  const img = st.img;
  if (st.modo === 'fondo') {
    g.imageSmoothingQuality = 'high';
    g.filter = soportaFiltro ? 'brightness(.85) saturate(1.2)' : 'none';
    g.drawImage(difuminado(img, aw, ah), ax - aw * .05, ay - ah * .05, aw * 1.1, ah * 1.1);
    g.filter = 'none';
  } else if (st.modo === 'color') { g.fillStyle = st.color; g.fillRect(ax, ay, aw, ah); }
  const base = st.modo === 'llenar' ? Math.max(aw / img.width, ah / img.height) : Math.min(aw / img.width, ah / img.height);
  const k = base * st.zoom, iw = img.width * k, ih = img.height * k;
  if (st.modo === 'llenar' || st.zoom > 1) {
    const mx = Math.max(0, (iw - aw) / 2), my = Math.max(0, (ih - ah) / 2);
    st.ox = Math.max(-mx, Math.min(mx, st.ox)); st.oy = Math.max(-my, Math.min(my, st.oy));
  } else st.ox = st.oy = 0;
  if (soportaFiltro) g.filter = st.filtro;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, ax + (aw - iw) / 2 + st.ox, ay + (ah - ih) / 2 + st.oy, iw, ih);
  g.filter = 'none';
  if (st.firma) {
    const fs = Math.round(st.fmt.w * .03);
    g.font = '700 ' + fs + 'px system-ui,sans-serif'; g.textAlign = 'right';
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = fs * .4; g.fillStyle = 'rgba(255,255,255,.92)';
    g.fillText(st.firma, ax + aw - fs, ay + ah - fs);
    g.shadowBlur = 0;
  }
  g.restore();
  if (guias && st.fmt.pano) {
    g.save(); g.setLineDash([18, 14]); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.85)';
    for (let i = 1; i < st.piezas; i++) { g.beginPath(); g.moveTo(i * st.fmt.w, 0); g.lineTo(i * st.fmt.w, H); g.stroke(); }
    g.restore();
  }
}

function pintar() {
  const [W, H] = dims();
  if (lienzo.width !== W) lienzo.width = W;
  if (lienzo.height !== H) lienzo.height = H;
  lienzo.style.maxWidth = st.fmt.pano ? '100%' : '';
  render(ctx, W, H, true);
  $('hint').textContent = st.fmt.pano
    ? 'Las líneas marcan cada slide: al deslizar en IG se verá como una sola foto continua.'
    : 'Arrastra la foto para moverla · rueda o el control de zoom para acercar';
}

function miniaturas() {
  const box = $('filtros');
  if (!soportaFiltro) { box.closest('div').hidden = true; return; }
  box.replaceChildren(...FILTROS.map(([n, f]) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(f === st.filtro));
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), im = st.img, k = Math.max(128 / im.width, 128 / im.height);
    g.filter = f; g.drawImage(im, (128 - im.width * k) / 2, (128 - im.height * k) / 2, im.width * k, im.height * k);
    const s = document.createElement('span'); s.textContent = n;
    b.append(c, s); b.onclick = () => { st.filtro = f; marcar(box, b); pintar(); };
    return b;
  }));
}

/* ---------- arrastre y zoom ---------- */
let arr = null;
lienzo.addEventListener('pointerdown', e => { if (!st.img) return; lienzo.setPointerCapture(e.pointerId); arr = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy }; });
lienzo.addEventListener('pointermove', e => {
  if (!arr) return;
  const s = lienzo.width / lienzo.getBoundingClientRect().width;
  st.ox = arr.ox + (e.clientX - arr.x) * s; st.oy = arr.oy + (e.clientY - arr.y) * s; pintar();
});
['pointerup', 'pointercancel'].forEach(t => lienzo.addEventListener(t, () => (arr = null)));
lienzo.addEventListener('wheel', e => {
  if (!st.img) return; e.preventDefault();
  st.zoom = Math.max(1, Math.min(3, st.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06))); $('zoom').value = Math.round(st.zoom * 100); pintar();
}, { passive: false });

/* ---------- exportar ---------- */
function exportar() {
  const [W, H] = dims(), c = document.createElement('canvas'); c.width = W; c.height = H;
  render(c.getContext('2d'), W, H, false);
  if (!st.fmt.pano) return [c];
  return Array.from({ length: st.piezas }, (_, i) => {
    const p = document.createElement('canvas'); p.width = st.fmt.w; p.height = H;
    p.getContext('2d').drawImage(c, -i * st.fmt.w, 0); return p;
  });
}
const ext = () => (st.tipo === 'image/png' ? 'png' : 'jpg');
const blobDe = c => new Promise(r => c.toBlob(r, st.tipo, .93));

$('descargar').onclick = async () => {
  const partes = exportar();
  for (let i = 0; i < partes.length; i++) {
    const nombre = 'foto-lista-' + st.fmt.id + (partes.length > 1 ? '-' + (i + 1) : '') + '.' + ext();
    JL.download(await blobDe(partes[i]), nombre);
    if (partes.length > 1) await new Promise(r => setTimeout(r, 350));
  }
  JL.confetti(70);
};
$('compartir').onclick = async () => {
  const partes = exportar();
  const files = await Promise.all(partes.map(async (c, i) => new File([await blobDe(c)], 'foto-lista-' + (i + 1) + '.' + ext(), { type: st.tipo })));
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files, text: 'Hecho con Foto Lista de @' + JL.HANDLE }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  $('descargar').click();
};

pintar();
