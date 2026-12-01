'use strict';
/* =====================================================================
   Lecteur PDF intégré (01/12) : le PDF s'affiche DANS l'appli (APK et site).
   Moteur : PDF.js 4.10.38 de Mozilla (licence Apache 2.0) -> pdf.min.js + pdf.worker.min.js
   (fichiers .mjs d'origine renommés en .js pour que l'APK les serve comme du JavaScript).
   Pages dessinées à la demande (quand elles arrivent à l'écran), zoom : boutons − / +, double toucher, pincer.
   ===================================================================== */
let PDFJS = null;
async function chargerPdfJs(){
  if (!PDFJS){
    PDFJS = await import(new URL('pdf.min.js?v=4.10.38', location.href).href);
    PDFJS.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js?v=4.10.38', location.href).href;
  }
  return PDFJS;
}
const LECT = { doc: null, zoom: 1, tache: 0, obs: null, telecharger: '', pinch: null, dernierToucher: 0 };
const ZOOMS = [1, 1.5, 2, 3, 4];
function lecteurOuvert(){ const o = document.getElementById('lecteur'); return !!(o && o.classList.contains('on')); }

async function lirePdf(url, titre, urlTelechargement){
  let o = document.getElementById('lecteur');
  if (!o){ o = document.createElement('div'); o.id = 'lecteur'; document.body.appendChild(o); }
  LECT.telecharger = urlTelechargement || url;
  o.innerHTML = `<div class="lc-barre"><button class="ib" title="Fermer" onclick="fermerLecteur()">‹</button>
      <div class="lc-titre"><b>${esc(titre || 'Document')}</b><span id="lc-info">Ouverture…</span></div>
      <button class="ib" title="Télécharger" onclick="ouvrirLien(LECT.telecharger)">${I.dl}</button></div>
    <div class="lc-pages" id="lc-pages"><div class="lc-attente"><i></i>Ouverture du PDF…</div></div>
    <div class="lc-zoom"><button onclick="zoomLecteur(-1)" aria-label="Dézoomer">−</button><span id="lc-z">100 %</span><button onclick="zoomLecteur(1)" aria-label="Zoomer">+</button></div>`;
  o.classList.add('on'); document.body.classList.add('lecteur-ouvert');
  try { history.pushState(Object.assign({}, history.state || {}, { lecteur: 1, n: ((history.state && history.state.n) || 0) + 1 }), ''); } catch(e){}
  gestesLecteur($('#lc-pages'));
  const tache = ++LECT.tache;
  try {
    const lib = await chargerPdfJs();
    const doc = await lib.getDocument({ url, disableRange: true, disableStream: true, isEvalSupported: false }).promise;
    if (tache !== LECT.tache || !lecteurOuvert()) return;
    LECT.doc = doc; LECT.zoom = 1;
    $('#lc-info').textContent = doc.numPages + (doc.numPages > 1 ? ' pages' : ' page');
    await mettreEnPage();
  } catch(e){
    console.warn('Lecteur PDF', e);
    fermerLecteur(true);
    throw e;                                   // l'appelant ouvre alors le PDF comme avant (navigateur / téléchargement)
  }
}
function fermerLecteur(sansHistorique){
  const o = document.getElementById('lecteur'); if (!o || !o.classList.contains('on')) return;
  LECT.tache++; if (LECT.obs) LECT.obs.disconnect(); if (LECT.doc){ try { LECT.doc.destroy(); } catch(e){} LECT.doc = null; }
  o.classList.remove('on'); o.innerHTML = ''; document.body.classList.remove('lecteur-ouvert');
  if (!sansHistorique && history.state && history.state.lecteur){ try { history.back(); } catch(e){} }
}
async function mettreEnPage(garderPosition){
  const doc = LECT.doc, cont = $('#lc-pages'); if (!doc || !cont) return;
  const ratio = garderPosition ? cont.scrollTop / Math.max(1, cont.scrollHeight) : 0;
  const L = Math.min(cont.clientWidth - 16, 900) * LECT.zoom;
  if (LECT.obs) LECT.obs.disconnect();
  cont.innerHTML = '';
  for (let i = 1; i <= doc.numPages; i++){
    const page = await doc.getPage(i), v = page.getViewport({ scale: 1 });
    const d = document.createElement('div'); d.className = 'lc-page'; d.dataset.n = i;
    d.style.width = L + 'px'; d.style.height = Math.round(L * v.height / v.width) + 'px';
    d.innerHTML = `<span class="lc-num">${i}</span>`;
    cont.appendChild(d);
  }
  $('#lc-z').textContent = Math.round(LECT.zoom * 100) + ' %';
  if (garderPosition) cont.scrollTop = ratio * cont.scrollHeight;
  LECT.obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) dessinerPage(e.target); }), { root: cont, rootMargin: '600px 0px' });
  cont.querySelectorAll('.lc-page').forEach(p => LECT.obs.observe(p));
}
async function dessinerPage(div){
  if (div.dataset.ok === String(LECT.zoom) || !LECT.doc) return;
  div.dataset.ok = String(LECT.zoom);
  const tache = LECT.tache, page = await LECT.doc.getPage(+div.dataset.n);
  const largeur = parseFloat(div.style.width), v1 = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  let echelle = largeur / v1.width * dpr;
  const maxPx = 9e6; if (v1.width * v1.height * echelle * echelle > maxPx) echelle = Math.sqrt(maxPx / (v1.width * v1.height));   // mémoire des téléphones
  const vp = page.getViewport({ scale: echelle }), c = document.createElement('canvas');
  c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
  try { await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } catch(e){ div.dataset.ok = ''; return; }
  if (tache !== LECT.tache) return;
  const ancien = div.querySelector('canvas'); if (ancien) ancien.remove();
  div.appendChild(c);
}
function zoomLecteur(sens, valeur){
  let z = valeur || ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(LECT.zoom) + sens))] || 1;
  z = Math.max(1, Math.min(4, Math.round(z * 4) / 4));
  if (z === LECT.zoom) return;
  LECT.zoom = z; mettreEnPage(true);
}
// pincer pour zoomer, double toucher pour 100 % <-> 200 %
function gestesLecteur(cont){
  cont.addEventListener('touchstart', e => {
    if (e.touches.length === 2){ const [a, b] = e.touches; LECT.pinch = { d0: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), s: 1 }; }
    else if (e.touches.length === 1){ const t = Date.now(); if (t - LECT.dernierToucher < 300){ zoomLecteur(0, LECT.zoom > 1 ? 1 : 2); LECT.dernierToucher = 0; } else LECT.dernierToucher = t; }
  }, { passive: true });
  cont.addEventListener('touchmove', e => {
    if (!LECT.pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = e.touches; LECT.pinch.s = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / LECT.pinch.d0;
    cont.style.transform = `scale(${Math.max(.5, Math.min(3, LECT.pinch.s))})`;
  }, { passive: false });
  cont.addEventListener('touchend', e => {
    if (!LECT.pinch || e.touches.length) return;
    const s = LECT.pinch.s; LECT.pinch = null; cont.style.transform = '';
    if (Math.abs(s - 1) > .08) zoomLecteur(0, LECT.zoom * s);
  }, { passive: true });
}
