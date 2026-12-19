'use strict';
/* =====================================================================
   Smart Tribu Projets – v1
   Mode réel : Supabase (Auth + REST + Storage) par fetch, sans bibliothèque.
   Mode démo : CONFIG.url vide ou ?demo dans l'adresse (données fictives en mémoire).
   ===================================================================== */
const C = window.CONFIG || {};
const QS = new URLSearchParams(location.search);
const DEMO = !C.url || !C.cle || QS.has('demo');
const BASE = (C.url || '').replace(/\/+$/, '');
const $ = s => document.querySelector(s);

/* ---------- utilitaires ---------- */
const LS = {
  get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} },
  del(k){ try { localStorage.removeItem(k); } catch(e){} }
};
const F = n => Math.round(+n || 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' F';
const D = s => s ? new Date(String(s).slice(0,10) + 'T12:00').toLocaleDateString('fr-FR', {day:'numeric', month:'short', year:'numeric'}) : 'à définir';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aujourdhui = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
const chiffres = t => { let d = String(t || '').replace(/\D/g, ''); if (d.length === 9) d = '237' + d; return d; };
const telAff = d => (d = chiffres(d)).length === 12 ? `+${d.slice(0,3)} ${d.slice(3,6)} ${d.slice(6,8)} ${d.slice(8,10)} ${d.slice(10)}` : (d ? '+' + d : '');
const taille = o => !o ? '—' : (o / 1048576).toFixed(1).replace('.', ',') + ' Mo';
const mdpProvisoire = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(8)); r.forEach(x => s += a[x % a.length]); return s; };
// 1.18.5 : son Smart Tribu (harpe) dans l'appli : natif dans l'APK (respecte le mode silencieux), sinon audio web
function sonNotif(){
  try { if (window.Android && Android.son) return Android.son(); (window._sonST = window._sonST || new Audio('son_notif.wav')).play().catch(() => {}); } catch(e){}
}
function toast(t){ const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 3200); }
function attente(on){ let e = $('#charge'); if (on && !e){ e = document.createElement('div'); e.id = 'charge'; e.className = 'charge'; e.innerHTML = '<i></i>'; document.body.appendChild(e); } if (!on && e) e.remove(); }
function ouvrirLien(url){ if (window.Android && Android.ouvrir) Android.ouvrir(url); else window.open(url, '_blank'); }
const waLien = (tel, txt) => 'https://wa.me/' + chiffres(tel) + '?text=' + encodeURIComponent(txt);

/* ---------- Paiement Orange Money : ouvre le composeur avec le code USSD de transfert pré-rempli ---------- */
const codeOM = montant => (C.ussdOrangeMoney || '#150*1*1*{numero}*{montant}#')
  .replace('{numero}', chiffres(C.numeroOrangeMoney || '').replace(/^237/, '')).replace('{montant}', Math.round(montant));
/* ---------- Pictogrammes style A (linéaires fins, validés le 02/12) ---------- */
const PIC_D = {
  accueil: '<path d="M4.5 10.9a2 2 0 0 1 .7-1.5l5.5-4.8a2 2 0 0 1 2.6 0l5.5 4.8a2 2 0 0 1 .7 1.5v7.6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/>',
  cle: '<circle cx="8" cy="15.5" r="4.2"/><path d="M11 12.5 19.5 4M16.5 7l2.5 2.5M14 9.5l2 2"/>',
  reglages: '<path d="M10.3 3.6h3.4l.6 2.4 1.7 1 2.4-.7 1.7 2.9-1.8 1.8v1.9l1.8 1.8-1.7 2.9-2.4-.7-1.7 1-.6 2.4h-3.4l-.6-2.4-1.7-1-2.4.7-1.7-2.9 1.8-1.8v-1.9L3.6 9.2l1.7-2.9 2.4.7 1.7-1z"/><circle cx="12" cy="12" r="2.8"/>',
  crayon: '<path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M13 7l4 4"/>',
  poubelle: '<path d="M4.5 7h15M9.5 7V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M6.5 7l.9 12.2a2 2 0 0 0 2 1.8h5.2a2 2 0 0 0 2-1.8L17.5 7M10 11v6M14 11v6"/>',
  coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alerte: '<path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.2 12.6a2 2 0 0 1-1.7 3H4.8a2 2 0 0 1-1.7-3z"/><path d="M12 9.5v4M12 16.8v.2"/>',
  croix: '<path d="M6 6l12 12M18 6 6 18"/>',
  etoile: '<path d="M12 3.6l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.5l-5.1 2.8L8 13.6l-4.3-4 5.8-.7z"/>',
  loupe: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  envoyer: '<path d="M20.5 3.5 3.5 10.6l7 2.9 2.9 7z"/><path d="M20.5 3.5l-10 10"/>',
  sortie: '<path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7"/><path d="M11 12h9.5M17 8.5l3.5 3.5-3.5 3.5"/>',
  eclair: '<path d="M13 3 5 13.5h6L10 21l9-11h-6z"/>',
  son: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  externe: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  beta: '<path d="M9.5 3.5v6.2L4.6 18a2 2 0 0 0 1.7 3h11.4a2 2 0 0 0 1.7-3l-4.9-8.3V3.5"/><path d="M8 3.5h8M7.2 15h9.6"/>',
  sablier: '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4 4 5.5 4 8.5s-4 4.5-4 8.5M16 3.5c0 4-4 5.5-4 8.5s4 4.5 4 8.5"/>',
  tel: '<path d="M6.5 3.5h3l1.5 4-2 1.3a10.5 10.5 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2.1 2A16.5 16.5 0 0 1 4.5 5.6a2 2 0 0 1 2-2.1z"/>',
  paiements: '<rect x="2.5" y="6.5" width="19" height="13" rx="3"/><path d="M2.5 10.5h19"/><path d="M6.5 15.5h3"/>',
  documents: '<path d="M14 3H7.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7.5z"/><path d="M14 3v4.5h4.5"/><path d="M9 12.5h6M9 16h4"/>',
  etapes: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="12" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.3 7 15.7 11M15.7 13 8.3 17"/>',
  reunions: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/><path d="M8 14h3"/>',
  activite: '<path d="M6 16.5v-5.5a6 6 0 1 1 12 0v5.5l1.8 2H4.2z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  encaissements: '<ellipse cx="9" cy="7" rx="6" ry="2.8"/><path d="M3 7v4c0 1.5 2.7 2.8 6 2.8s6-1.3 6-2.8V7"/><path d="M9 13.8v3.4c0 1.5 2.7 2.8 6 2.8s6-1.3 6-2.8v-4c0-1.5-2.7-2.8-6-2.8"/>',
  clients: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6"/>',
  valide: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.7 2.7L16 9.5"/>',
  telecharge: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M4.5 16.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2"/>',
  // 1.19 : catégories de documents
  avalider: '<path d="M14 3H7.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3v4.5h4.5V10"/><path d="M9 9h3M9 12.5h5"/><path d="M14.5 18.2l2 2 4-4.2"/>',
  plans: '<rect x="3" y="3.5" width="18" height="17" rx="2.5"/><path d="M3 10h7.5v10.5M10.5 14.5H21M15 3.5V10"/>',
  galerie: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.8"/><path d="M21 15.5l-4.8-4.8L7 20"/>',
  pieces: '<path d="M20 11.3l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>',
  facture: '<path d="M6 2.8h12v18.4l-2.4-1.6-2.4 1.6-1.2-.8-1.2.8-2.4-1.6L6 21.2z"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/>',
  recu: '<path d="M6 2.8h12v18.4l-2.4-1.6-2.4 1.6-1.2-.8-1.2.8-2.4-1.6L6 21.2z"/><path d="M9 11.2l2.2 2.2L15.2 9"/>' };
const PIC = k => `<svg class="pic" viewBox="0 0 24 24" aria-hidden="true">${PIC_D[k] || ''}</svg>`;
const PI = k => `<svg class="pic pi" viewBox="0 0 24 24" aria-hidden="true">${PIC_D[k] || ''}</svg>`;   // petite icône dans un bouton (remplace les émojis)
const WA_PLEIN = '<svg class="wa-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2A9.7 9.7 0 0 0 3.7 16.9L2.3 21.8l5-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c-.1-.1-.2-.2-.4-.3z"/></svg>';
const MEET_LOGO = '<svg viewBox="0 0 48 40" width="20" height="17" aria-hidden="true"><path fill="#00832d" d="M27 20l4.6 5.3 6.3 4V11l-6.3 4z"/><path fill="#0066da" d="M0 28.6V35a3 3 0 0 0 3 3h6.4l1.3-4.6-1.3-4.7L5 28z"/><path fill="#e94235" d="M9.4 2 0 11.4l4.7 1.3 4.7-1.3 1.4-4.4z"/><path fill="#2684fc" d="M9.4 11.4H0v17.2h9.4z"/><path fill="#00ac47" d="M37.9 6.8 31.6 12v17.2l6.3 5.1c1 .8 2.4.1 2.4-1.2V8c0-1.3-1.5-2-2.4-1.2zM27 20v8.6H9.4V38h17.2a3 3 0 0 0 3-3v-6.4z"/><path fill="#ffba00" d="M26.6 2H9.4v9.4H27V20l4.6-3.8V5a3 3 0 0 0-3-3z"/></svg>';

/* ---------- MTN MoMo et virement bancaire ---------- */
const codeMomo = m => (C.ussdMomo || '*126*1*1*{numero}*{montant}#').replace('{numero}', chiffres(C.numeroMomo || '').replace(/^237/, '')).replace('{montant}', Math.round(m));
function prevenirPaiement(p, e, moyen){
  return ouvrirLien(waLien(C.whatsappArchitecte || '', `Bonjour, je viens de payer « ${e.lib} » (${F(e.montant)}) par ${moyen} pour le projet ${p.nom}. Référence : `));
}
function payerMomo(id){
  const p = P(), e = ech(p, id); if (!e) return;
  const code = codeMomo(e.montant);
  fenetre(`<span class="titre-logo"><img src="logo_momo.png" alt="">Payer avec MoMo</span>`,
    `<div class="dim" style="margin:-4px 0 10px">Vers ${esc(ARCHI().nom || 'votre architecte')} · ${esc(telAff(C.numeroMomo || ''))}</div>
     <div class="pay-montant"><span>${esc(e.lib)}</span><b>${F(e.montant)}</b></div>
     <div class="lbl-avis" style="margin-top:12px">CODE À COMPOSER</div><div class="code-momo">${esc(code)}</div>
     <p class="dim" style="line-height:1.5">Le téléphone s’ouvre avec le code ; validez avec votre code secret MoMo, puis prévenez votre architecte.</p>`,
    [{ t: (typeof LOGO_WA !== 'undefined' ? LOGO_WA : I.wa) + ' Prévenir l’architecte', c: 'bt-wa', f: () => prevenirPaiement(p, e, 'MTN MoMo') },
     { t: 'Composer le code MoMo', c: 'bt-momo', garder: true, f: () => { if (window.Android && Android.composer) Android.composer(code); else location.href = 'tel:' + code.replace(/#/g, '%23'); } }]);
}
function copier(txt, b){
  const fini = () => { if (b){ const t = b.textContent; b.textContent = 'Copié'; setTimeout(() => b.textContent = t, 1400); } };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(fini, () => repli());
  else repli();
  function repli(){ const z = document.createElement('textarea'); z.value = txt; document.body.appendChild(z); z.select(); try { document.execCommand('copy'); fini(); } catch(x){} z.remove(); }
}
function payerVirement(id){
  const p = P(), e = ech(p, id), b = C.rib || {}; if (!e) return;
  const motif = (p.nom + ' – ' + e.lib).toUpperCase().slice(0, 60);
  const l = (k, v) => `<div class="rib-l"><div><small>${k}</small><b>${esc(v)}</b></div><button class="rib-cp" onclick="copier(${esc(JSON.stringify(v))}, this)">Copier</button></div>`;
  fenetre(`<span class="titre-logo"><img src="logo_afriland.png" alt="">Virement bancaire</span>`,
    `<div class="dim" style="margin:-4px 0 10px">${esc(b.banque || '')} · ${esc(b.agence || '')}</div>
     <div class="rib"><div class="rib-l"><div><small>TITULAIRE</small><b>${esc(b.titulaire || '')}</b></div></div>
       ${l('IBAN', b.iban || '')}${l('BANQUE · GUICHET · COMPTE · CLÉ', [b.codeBanque, b.guichet, b.compte, b.cle].join(' '))}${l('SWIFT', b.swift || '')}${l('MOTIF À INDIQUER', motif)}</div>
     <div class="pay-montant"><span>Montant</span><b>${F(e.montant)}</b></div>`,
    [{ t: 'Fermer', c: 'ghost' }, { t: 'J’ai fait le virement', f: () => prevenirPaiement(p, e, 'virement bancaire') }]);
}

function payerOM(id){
  // même présentation que MoMo : logo, montant, code dans un bandeau orange, Composer + Prévenir l'architecte
  const p = P(), e = ech(p, id); if (!e) return;
  const code = codeOM(e.montant);
  fenetre(`<span class="titre-logo"><img src="${LOGO_OM}" alt="" style="background:#000">Payer avec Orange Money</span>`,
    `<div class="dim" style="margin:-4px 0 10px">Vers ${esc(ARCHI().nom || 'votre architecte')} · ${esc(telAff(C.numeroOrangeMoney || ''))}</div>
     <div class="pay-montant"><span>${esc(e.lib)}</span><b>${F(e.montant)}</b></div>
     <div class="lbl-avis" style="margin-top:12px">CODE À COMPOSER</div><div class="code-om">${esc(code)}</div>
     <p class="dim" style="line-height:1.5">Le téléphone s’ouvre avec le code ; vérifiez le nom du bénéficiaire, validez avec votre code secret Orange Money, puis prévenez votre architecte.</p>`,
    [{ t: (typeof LOGO_WA !== 'undefined' ? LOGO_WA : I.wa) + ' Prévenir l’architecte', c: 'bt-wa', f: () => prevenirPaiement(p, e, 'Orange Money') },
     { t: 'Composer le code Orange Money', c: 'bt-om', garder: true, f: () => { if (window.Android && Android.composer) Android.composer(code); else location.href = 'tel:' + code.replace(/#/g, '%23'); } }]);
}

/* ---------- Animation d'ouverture ---------- */
function intro(force){
  if (!force && QS.has('sansintro')) return;
  // une seule fois par visite (sauf « Rejouer » en démo et vidéo) ; rien si le téléphone demande moins d'animations
  // 1.20 : l'animation entière une seule fois par jour (ouvertures suivantes du jour : directement l'appli)
  const jour = new Date().toISOString().slice(0, 10);
  if (!force && (sessionStorage.getItem('st_intro') || localStorage.getItem('st_intro_jour') === jour || matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  try { sessionStorage.setItem('st_intro', '1'); localStorage.setItem('st_intro_jour', jour); } catch(e){}
  const ancien = document.getElementById('intro'); if (ancien) ancien.remove();
  let g = 7, cq = '';                                   // positions fixes (pseudo-aléatoire à graine) : rendu identique à chaque fois
  const alea = () => (g = (g * 9301 + 49297) % 233280) / 233280;
  for (let k = 0; k < 16; k++){ const t = 8 + alea() * 34;
    cq += `<i class="cq" style="left:${(alea() * 100).toFixed(1)}%;width:${t.toFixed(0)}px;height:${t.toFixed(0)}px;animation-duration:${(3.5 + alea() * 4).toFixed(1)}s;animation-delay:${(alea() * 2.5).toFixed(1)}s"></i>`; }
  const nom = 'SMART TRIBU'.split('').map((c, k) => `<span class="ch" style="--i:${k}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<div id="intro">${cq}
    <div class="ip-contenu"><div class="ip-wrap"><div class="tile"><div class="fr"><i class="sd t"></i><i class="sd r"></i><i class="sd b"></i><i class="sd l"></i><img class="l1" src="${LOGO}" alt=""><img class="l2" src="${LOGO}" alt=""></div></div><div class="ip-anneau"></div><div class="ip-anneau a2"></div></div>
    <div class="ip-nom">${nom}</div><div class="ip-sous">PROJETS</div><div class="ip-dev">Votre projet, en toute clarté</div></div>
    <div class="ip-barre"><i></i></div><div class="passer">Touchez pour passer</div></div>`);
  const el = $('#intro');
  // 1.19 : petit son pendant l'animation (appli Android, sauf téléphone en silencieux ou son coupé dans les réglages)
  if (LS.get('st_son_intro') !== false && window.Android && Android.sonIntro) try { Android.sonIntro(); } catch(e){}
  const fin = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 950); };
  el.onclick = fin; if (!QS.has('introfixe')) setTimeout(fin, 3900);   // ?introfixe : pour les captures
}

const FRAME_SVG = '<svg viewBox="0 0 100 100"><rect x="2.78" y="2.78" width="94.44" height="94.44" fill="none" stroke="#073640" stroke-width="5.56"/></svg>';
const tuile = t => `<div class="tile" style="width:${t}px;height:${t}px"><div class="fr">${FRAME_SVG}<img src="${LOGO}" alt="Smart Tribu"></div></div>`;
const I = {
  lock:'<svg class="ico" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  dl:'<svg class="ico" viewBox="0 0 24 24" style="width:15px;height:15px"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  ok:'<svg class="ico" viewBox="0 0 24 24" style="width:13px;height:13px;stroke-width:3"><path d="M5 12l5 5 9-10"/></svg>',
  pdf:'<svg class="ico" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  wa:'<svg class="ico" viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.6-2-1-1 .8a4 4 0 0 1-1.7-1.7l.8-1-1-2z"/></svg>',
  out:'<svg class="ico" viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
  home:'<svg class="ico" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/></svg>',
  cash:'<svg class="ico" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/></svg>',
  file:'<svg class="ico" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  steps:'<svg class="ico" viewBox="0 0 24 24"><circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><path d="M6 8v8M11 6h9M11 18h9M11 12h6"/></svg>',
  edit:'<svg class="ico" viewBox="0 0 24 24" style="width:15px;height:15px"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  del:'<svg class="ico" viewBox="0 0 24 24" style="width:15px;height:15px"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  key:'<svg class="ico" viewBox="0 0 24 24" style="width:15px;height:15px"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2 2M15 8l2 2"/></svg>'
};
const PHASES = ['Esquisse','Avant-projet sommaire (APS)','Avant-projet détaillé (APD)','Permis de construire','Dossier de consultation (DCE)','Suivi de chantier'];
const ECHEANCIER = [[20,'Acompte à la signature'],[15,'Remise de l’esquisse'],[10,'Remise de l’APS'],[20,'Remise de l’APD'],[15,'Dossier de permis de construire'],[10,'Remise du DCE'],[10,'Suivi de chantier (solde)']];

/* ---------- état ---------- */
let S = { role: null, moi: null, projets: [], sel: LS.get('st_sel'), pret: false };
let session = DEMO ? null : LS.get('st_session');

/* =====================================================================
   Accès Supabase
   ===================================================================== */
const TRAD = [
  [/invalid login credentials/i, 'Identifiant ou mot de passe incorrect.'],
  [/already registered|already exists/i, 'Ce numéro a déjà un compte.'],
  [/password should be at least/i, 'Mot de passe trop court (6 caractères minimum).'],
  [/email.*invalid|invalid.*email/i, 'Adresse refusée par Supabase : voir « modeleEmailClient » dans config.js.'],
  [/signups not allowed/i, 'Inscriptions désactivées dans Supabase (Authentication > Sign In / Providers).'],
  [/email not confirmed/i, 'Compte non confirmé : désactiver « Confirm email » dans Supabase.'],
  [/violates foreign key.*documents/i, 'Des documents sont liés à cette échéance : liez-les ailleurs avant de la supprimer.'],
  [/failed to fetch|networkerror|load failed/i, 'Pas de connexion internet (ou serveur en pause).'],
  [/jwt expired/i, 'Session expirée, reconnectez-vous.']
];
function traduire(m){ for (const [r, t] of TRAD) if (r.test(m)) return t; return m; }

async function req(chemin, o = {}){
  const auth = o.auth !== false;
  if (auth) await rafraichir();
  const h = Object.assign({ apikey: C.cle }, o.headers || {});
  if (auth && session) h.Authorization = 'Bearer ' + session.access_token;
  let body = o.body;
  if (body !== undefined && !(body instanceof Blob)){ h['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  let r;
  try { r = await fetch(BASE + chemin, { method: o.method || 'GET', headers: h, body, signal: o.signal }); }
  catch(e){ throw new Error(traduire(String(e.message || e))); }
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch(e){}
  if (!r.ok){
    const m = j ? (j.msg || j.message || j.error_description || j.error || j.erreur || txt) : ('Erreur ' + r.status);
    if (r.status === 401 && auth && /jwt|token/i.test(m)){ deconnexion(true); }
    throw new Error(traduire(String(m)));
  }
  return j;
}
function garderSession(j){
  session = { access_token: j.access_token, refresh_token: j.refresh_token,
              expires_at: Math.floor(Date.now()/1000) + (j.expires_in || 3600), uid: (j.user || {}).id };
  LS.set('st_session', session);
}
async function rafraichir(){
  if (!session || session.expires_at - Date.now()/1000 > 90) return;
  try { garderSession(await req('/auth/v1/token?grant_type=refresh_token', { method:'POST', body:{ refresh_token: session.refresh_token }, auth:false })); }
  catch(e){ deconnexion(true); throw new Error('Session expirée, reconnectez-vous.'); }
}
const versEmail = ident => ident.includes('@') ? ident.trim().toLowerCase() : (C.modeleEmailClient || 'client{tel}@smarttribu.app').replace('{tel}', chiffres(ident));

const SELECT = 'id,nom,lieu,programme,client_id,cree_le,quota_mo,client:profils(id,nom,telephone),' +
  'phases(id,ordre,nom,avancement,livraison),echeances(id,ordre,libelle,montant,date_prevue,paye_le,mode),' +
  'documents(id,titre,echeance_id,chemin,taille,cree_le,serie,version,a_valider,changements,validations(decision,commentaire,cree_le)),actualites(id,texte,cree_le)';
const ORDRE = '&order=cree_le.desc&phases.order=ordre&echeances.order=ordre&documents.order=cree_le&actualites.order=cree_le.desc';

function avisEnregistre(validation){
  const v = Array.isArray(validation) ? validation[0] : validation;
  return v ? { dec: v.decision, com: v.commentaire || '', le: v.cree_le } : null;
}
function versModele(r){
  const cl = r.client || {};
  return { id: r.id, nom: r.nom, lieu: r.lieu || '', programme: r.programme || '', quota: +r.quota_mo || 100,
    client: { id: r.client_id, nom: cl.nom || '', tel: cl.telephone || '' },
    phases: (r.phases || []).map(f => ({ id: f.id, n: f.nom, av: f.avancement, ordre: f.ordre, liv: f.livraison || '' })),
    echeances: (r.echeances || []).map(e => ({ id: e.id, lib: e.libelle, montant: +e.montant, date: e.date_prevue || '', paye: e.paye_le, mode: e.mode || '', ordre: e.ordre })),
    docs: (r.documents || []).map(d => {
      return { id: d.id, t: d.titre, e: d.echeance_id || '', taille: taille(d.taille), octets: +d.taille || 0, chemin: d.chemin, le: d.cree_le,
               serie: d.serie || d.id, v: d.version || 1, av: !!d.a_valider, ch: d.changements || '',
               val: avisEnregistre(d.validations) }; }),
    actus: (r.actualites || []).map(a => ({ id: a.id, d: a.cree_le, t: a.texte })) };
}

let actualisationEnCours = false;
async function actualiserDonnees(){
  if (actualisationEnCours || (!DEMO && !session)) return;
  if (!DEMO && navigator.onLine === false) return toast('Hors connexion. Réessayez une fois connecté.');
  actualisationEnCours = true;
  attente(true);
  try {
    if (DEMO) S.projets = LS.get('st_demo') || S.projets;
    else await charger();
    render();
    toast(DEMO ? 'Données de démonstration actualisées.' : 'Projets actualisés.');
  } catch (e) {
    toast(e.message || 'Actualisation impossible. Réessayez.');
  } finally {
    attente(false);
    actualisationEnCours = false;
  }
}

// 1.15.2 : mise à jour automatique, sans tirer pour actualiser. Toutes les 15 s quand l'appli est à l'écran,
// et dès qu'on y revient. Rien ne bouge tant qu'une fenêtre est ouverte, qu'on écrit ou qu'on touche l'écran ;
// l'écran n'est redessiné que si quelque chose a changé (nouvelle demande, paiement, message, document…).
let dernierToucher = 0;
addEventListener('pointerdown', () => { dernierToucher = Date.now(); }, true);
const empreinte = () => { try { return JSON.stringify([S.projets, S.demandes, S.activites, S.clients, S.jauges]); } catch(e){ return ''; } };
async function majAuto(){
  if (DEMO || !session || !S.pret || actualisationEnCours || document.visibilityState !== 'visible' || navigator.onLine === false) return;
  if (Date.now() - dernierToucher < 2500) return;
  const ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
  if (document.querySelector('#charge, #modal.on, #lecteur.on, #intro, #decouverte, .bt-maintien[data-etat=maintien], .bt-maintien[data-etat=arme], .bt-maintien[data-etat=fait]')) return;
  actualisationEnCours = true;
  const avant = empreinte();
  try {
    await charger();
    if (empreinte() !== avant && !document.querySelector('#modal.on, #lecteur.on') && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))){
      const y = window.scrollY; render(); window.scrollTo(0, y);
    }
  } catch(e){ /* réseau : on réessaiera au prochain tour */ }
  finally { actualisationEnCours = false; }
}
setInterval(majAuto, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(majAuto, 400); });
addEventListener('online', () => setTimeout(majAuto, 800));

// Tirer depuis le haut : l'interface descend avec le doigt (freinée), puis remonte avec un léger rebond ; seul le cercle du milieu tourne.
(function installerTirage(){
  const app = $('#app'), seuil = 80, maxi = 60;
  let depart = null, pret = false, decale = 0;
  function poser(y, anime){
    decale = y;
    app.classList.toggle('tire-retour', !!anime);
    app.style.top = y + 'px';            // « 0px » et non vide : sinon la remontée n'est pas animée
  }
  function annuler(anime){ depart = null; pret = false; if (decale) poser(0, anime !== false); }
  app.addEventListener('touchstart', e => {
    annuler(false);
    if (e.touches.length !== 1 || (!DEMO && (!session || !S.pret)) ||
        actualisationEnCours || window.scrollY > 1 || document.querySelector('#charge, #modal.on, #lecteur.on, #intro') ||
        e.target.closest('input,textarea,select,label,[contenteditable="true"],.am-poignee,.nav,.bt-maintien')) return;
    if (Array.from(app.querySelectorAll('textarea')).some(el => el.value.trim())) return;
    const t = e.touches[0];
    depart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  app.addEventListener('touchmove', e => {
    if (!depart) return;
    if (e.touches.length !== 1 || window.scrollY > 1) return annuler();
    const t = e.touches[0], dx = Math.abs(t.clientX - depart.x), dy = t.clientY - depart.y;
    if (dy < -4 || (dx > 8 && dx >= dy)) return annuler();
    if (dy < 8){ pret = false; if (decale) poser(0, false); return; }
    if (!e.cancelable) return annuler();
    e.preventDefault();
    pret = dy >= seuil;
    poser(Math.round(maxi * (1 - Math.exp(-(dy - 8) / 110))), false);   // descente freinée, au plus 60 px
  }, { passive: false });
  app.addEventListener('touchend', e => {
    const lancer = depart && pret && !e.touches.length && e.changedTouches[0].clientY - depart.y >= seuil;
    annuler();
    if (lancer) actualiserDonnees();
  }, { passive: true });
  app.addEventListener('touchcancel', () => annuler(), { passive: true });
})();
async function charger(){
  if (DEMO) return;
  if (!S.moi){
    let p; try { p = await req('/rest/v1/profils?select=id,nom,telephone,role,beta,beta_premiere,beta_jours&id=eq.' + session.uid); }   // 1.20 : bêta testeurs (v120.sql)
    catch(e){ p = await req('/rest/v1/profils?select=id,nom,telephone,role&id=eq.' + session.uid); }
    if (!p.length) throw new Error('Profil introuvable : relancer schema.sql dans Supabase.');
    S.moi = p[0]; S.role = p[0].role;
  }
  S.projets = (await req('/rest/v1/projets?select=' + SELECT + ORDRE)).map(versModele);
  try { const rs = await req('/rest/v1/reunions?select=*&order=cree_le.desc'); S.projets.forEach(p => p.reunions = rs.filter(x => x.projet_id === p.id)); }
  catch(e){ S.projets.forEach(p => p.reunions = []); }       // table pas encore installée
  if (S.role === 'architecte'){ try { S.activites = await req('/rest/v1/activites?select=id,client_id,projet_id,type,titre,texte,cree_le&type=neq.rappel&order=id.desc&limit=300'); } catch(e){ S.activites = []; } }
  if (S.role === 'architecte' && S.activites.length){   // 1.18.5 : une activité arrive pendant que l'appli est ouverte -> son + message
    const max = S.activites[0].id, neuves = S.actMax ? S.activites.filter(a => a.id > S.actMax) : [];
    S.actMax = Math.max(S.actMax || 0, max);
    if (neuves.length){ sonNotif(); toast(neuves.length > 1 ? neuves.length + ' nouvelles activités des clients' : neuves[0].titre); }
  }
  if (S.role === 'architecte'){ try { S.jauges = await req('/rest/v1/rpc/jauges', { method:'POST', body:{} }); } catch(e){ S.jauges = null; } }
  if (S.role === 'architecte'){ try { S.clients = await req('/rest/v1/profils?select=id,nom,telephone,note,beta,beta_premiere,beta_jours&role=eq.client&order=nom'); S.betaOk = true; }
    catch(e){ S.betaOk = false; try { S.clients = await req('/rest/v1/profils?select=id,nom,telephone,note&role=eq.client&order=nom'); } catch(x){ S.clients = null; } } }
  if (window.charger120) await charger120();   // 1.20 : rappels, remarques, partages (ajouts120b.js)
  try { S.demandes = await req('/rest/v1/demandes?select=*&order=cree_le.desc'); } catch(e){ S.demandes = []; }   // table installée par v115.sql
  if (S.role === 'architecte' && window.chargerRecus) await chargerRecus();                                   // v1.17 : recus.sql
  if (window.chargerRelances) await chargerRelances();                                                       // 1.18.5 : v1185.sql
  if (window.chargerFactures) await chargerFactures();
  if (window.chargerPieces) await chargerPieces();
  if (S.role !== 'architecte' && window.chargerClientV2) await chargerClientV2();                             // 1.18 : avis + copie hors connexion
  S.pret = true;
}

/* =====================================================================
   Actions (mode démo : en mémoire ; mode réel : Supabase puis rechargement)
   ===================================================================== */
const P = () => S.projets.find(p => p.id === S.sel) || S.projets[0];
const trouverEch = id => { for (const p of S.projets){ const e = p.echeances.find(x => x.id === id); if (e) return e; } };
const trouverDoc = id => { for (const p of S.projets){ const d = p.docs.find(x => x.id === id); if (d) return [p, d]; } return []; };

async function agir(demo, reel, msg){
  try {
    attente(true);
    if (DEMO){ demo(); LS.set('st_demo', S.projets); } else { await reel(); await charger(); }
    render(); if (msg) toast(typeof msg === 'function' ? msg() : msg);
  } catch(e){ toast(e.message); console.error(e); }
  finally { attente(false); }
}
const patch = (table, id, corps) => req(`/rest/v1/${table}?id=eq.${id}`, { method:'PATCH', body: corps });

function avancement(id, v){
  agir(() => { for (const p of S.projets) p.phases.forEach(f => { if (f.id === id) f.av = v; }); },
       () => patch('phases', id, { avancement: v }), 'Avancement enregistré');
}
async function marquer(id, modeChoisi, dateChoisie, refChoisie){
  const mode = modeChoisi || ($('#mode-' + id) || {}).value || '';
  const jour = dateChoisie || aujourdhui();   // date réelle du paiement (par défaut : aujourd'hui)
  const ref = String(refChoisie || '').trim().slice(0, 80);
  const recus = DEMO || S.recusOk;            // v1.17 : référence + reçu automatique (après recus.sql)
  const p = P(), e = trouverEch(id), n = p.docs.filter(d => d.e === id).length;
  await agir(() => { e.paye = jour; e.mode = mode; e.reference = ref; },
       () => patch('echeances', id, Object.assign({ paye_le: jour, mode }, recus ? { reference: ref } : {})),
       '« ' + e.lib + ' » marqué payé' + (n ? ' – ' + n + ' document(s) débloqué(s)' : ''));
  const e2 = trouverEch(id);
  if (recus && e2 && e2.paye && window.faireRecu) faireRecu(id);
}
async function annuler(id){
  if (!await confirmer('Annuler ce paiement ? Les documents liés seront de nouveau verrouillés.')) return;
  const e = trouverEch(id);
  agir(() => { if (e.recu){ const st = LS.get('st_demo_recus') || {}; if (st[e.recu.code]) st[e.recu.code].annule = true; LS.set('st_demo_recus', st); e.recu = null; }
               e.paye = null; e.mode = ''; e.reference = ''; },
       () => patch('echeances', id, Object.assign({ paye_le: null, mode: '' }, S.recusOk ? { reference: '' } : {})),
       e.recu ? 'Paiement annulé – le reçu ' + e.recu.numero + ' est annulé' : 'Paiement annulé');
}
async function editerEcheance(id){
  const e = id ? trouverEch(id) : null, p = P();
  const v = await formulaire(e ? 'Modifier l’échéance' : 'Nouvelle échéance', [
    { k:'lib', l:'Libellé', v: e ? e.lib : '' },
    { k:'montant', l:'Montant (F CFA)', type:'number', v: e ? e.montant : '' },
    { k:'date', l:'Date prévue', type:'date', v: e ? e.date : '' }], e ? 'Enregistrer' : 'Ajouter',
    e ? `<button class="lien" style="color:#fda4af" onclick="fermer();supprimerEcheance('${e.id}')">Supprimer cette échéance</button>` : '');
  if (!v || !v.lib) return;
  const corps = { libelle: v.lib, montant: Math.max(0, Math.round(+v.montant || 0)), date_prevue: v.date || null };
  if (e) agir(() => Object.assign(e, { lib: corps.libelle, montant: corps.montant, date: v.date }), () => patch('echeances', id, corps), 'Échéance enregistrée');
  else {
    const ordre = p.echeances.reduce((m, x) => Math.max(m, x.ordre || 0), 0) + 1;
    agir(() => p.echeances.push({ id: 'e' + Date.now(), lib: corps.libelle, montant: corps.montant, date: v.date, paye: null, mode: '', ordre }),
         () => req('/rest/v1/echeances', { method:'POST', body: Object.assign({ projet_id: p.id, ordre }, corps) }), 'Échéance ajoutée');
  }
}
async function supprimerEcheance(id){
  const p = P();
  if (p.docs.some(d => d.e === id)){ toast('Des documents sont liés à cette échéance : liez-les ailleurs d’abord.'); return; }
  if (!await confirmer('Supprimer cette échéance ?')) return;
  agir(() => { p.echeances = p.echeances.filter(e => e.id !== id); }, () => req('/rest/v1/echeances?id=eq.' + id, { method:'DELETE' }), 'Échéance supprimée');
}
function lierDoc(id, ech){
  const [, d] = trouverDoc(id);
  agir(() => { d.e = ech; }, () => patch('documents', id, { echeance_id: ech || null }), ech ? 'Document lié à l’échéance' : 'Document libre (toujours visible)');
}
/* ---------- Cloudflare R2 : les PDF (nouveaux, puis anciens après transfert) y sont rangés ----------
   La fonction Supabase « r2 » vérifie les droits et donne un lien signé de 10 min ; l'appli ne voit jamais la clé R2.
   Un chemin « r2:… » est dans R2 ; les autres sont encore dans le dossier Supabase « documents ». */
const estR2 = c => String(c || '').startsWith('r2:');
const r2 = corps => req('/functions/v1/r2', { method:'POST', body: corps });
async function envoyerPdf(p, f){
  try {
    const j = await r2({ action:'deposer', projet_id: p.id, nom: f.name });
    const r = await fetch(j.url, { method:'PUT', body: f, headers: { 'Content-Type': 'application/pdf' } });
    if (!r.ok) throw new Error('R2 ' + r.status);
    return j.chemin;
  } catch(e){                                           // secours : dossier Supabase, comme avant
    console.warn('R2 indisponible, envoi vers Supabase', e);
    const nom = f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-80);
    const chemin = `${p.id}/${Date.now()}_${nom}`;
    await req('/storage/v1/object/documents/' + chemin, { method:'POST', body: f, headers: { 'Content-Type': 'application/pdf', 'x-upsert': 'false' } });
    return chemin;
  }
}
async function effacerPdfs(chemins){
  const r = chemins.filter(estR2), s = chemins.filter(c => c && !estR2(c));
  if (r.length) await r2({ action:'supprimer', chemins: r });
  if (s.length) await req('/storage/v1/object/documents', { method:'DELETE', body: { prefixes: s } });
}
async function deposer(inp, serieImposee){
  const p = P(), fichiers = [...inp.files]; inp.value = '';
  if (!fichiers.length) return;
  const trop = fichiers.find(f => f.size > 50 * 1048576);
  if (trop){ toast('« ' + trop.name + ' » dépasse 50 Mo : compressez-le.'); return; }
  const besoin = octetsProjet(p) + fichiers.reduce((s, f) => s + f.size, 0);
  if (besoin > quotaMo(p) * MO){
    const q = Math.ceil(besoin / MO / 50) * 50;              // arrondi aux 50 Mo supérieurs
    if (q > R2_GO * 1024 - alloueMo(p)){ toast('Plus assez de place dans les ' + R2_GO + ' Go : libérez de l’espace.'); return; }
    if (!await confirmer(`Ces PDF dépassent le quota du projet (${volume(octetsProjet(p))} utilisés sur ${quotaMo(p)} Mo).\nPasser le quota à ${q} Mo et continuer ?`, 'Oui, ' + q + ' Mo')) return;
    if (DEMO) p.quota = q; else { try { await patch('projets', p.id, { quota_mo: q }); p.quota = q; } catch(e){ toast(e.message); return; } }
  }
  const ech0 = (p.echeances.find(e => !e.paye) || {}).id || '';
  const plans = derniers(p);
  const un = fichiers.length === 1;
  const v = await new Promise(res => {
    const m = $('#modal');
    m.innerHTML = `<div class="card depot"><h3>${un ? 'Déposer un PDF' : 'Déposer ' + fichiers.length + ' PDF'}</h3>
      <div class="champ-f">${fichiers.map(f => `<div><span>${esc(f.name)}</span><span class="dim">${taille(f.size)}</span></div>`).join('')}</div>
      ${un ? `<label>C’est une nouvelle version de<select id="dp-serie"><option value="">Aucun : nouveau document</option>${plans.map(d => `<option value="${d.serie || d.id}" ${(d.serie || d.id) === serieImposee ? 'selected' : ''}>${esc(d.t)} (actuellement V${d.v || 1})</option>`).join('')}</select></label>
      <label>Ce qui change (lu par le client)<textarea id="dp-ch" rows="2" placeholder="Ex. : salon agrandi, escalier déplacé côté jardin"></textarea></label>` : ''}
      <label>Lier à une échéance<select id="dp-ech"><option value="">Aucune (accessible tout de suite)</option>${p.echeances.map(e => `<option value="${e.id}" ${e.id === ech0 ? 'selected' : ''}>Après : ${esc(e.lib)}${e.paye ? ' (payée)' : ''}</option>`).join('')}</select></label>
      <label class="interr"><span class="grow"><b>Demander l’avis du client</b><span class="dim">Il reçoit une notification « À valider »</span></span><input type="checkbox" id="dp-avis" class="sw-in"></label>
      <div class="actions"><button class="bt ghost" id="dp-non">Annuler</button><button class="bt" id="dp-oui">Publier</button></div></div>`;
    m.classList.add('on');
    const maj = () => { const s = un && $('#dp-serie').value, d = s && plans.find(x => (x.serie || x.id) === s);
      $('#dp-oui').textContent = d ? 'Publier la version ' + ((d.v || 1) + 1) : 'Publier';
      if (d){ $('#dp-avis').checked = d.av || $('#dp-avis').checked; $('#dp-ech').value = d.e || ''; } };   // même échéance que la version précédente
    if (un){ $('#dp-serie').onchange = maj; maj(); }
    $('#dp-non').onclick = () => { fermer(); res(null); };
    $('#dp-oui').onclick = () => { const r = { serie: un ? $('#dp-serie').value : '', ch: un ? $('#dp-ch').value.trim() : '', ech: $('#dp-ech').value, avis: $('#dp-avis').checked }; fermer(); res(r); };
  });
  if (!v) return;
  const base = v.serie && plans.find(x => (x.serie || x.id) === v.serie);
  const fiche = f => ({ titre: base ? base.t : f.name.replace(/\.pdf$/i, ''), serie: base ? v.serie : null, version: base ? (base.v || 1) + 1 : 1, a_valider: v.avis, changements: v.ch });
  agir(() => fichiers.forEach(f => { const x = fiche(f), id = 'd' + Date.now() + Math.random();
         p.docs.push({ id, t: x.titre, e: v.ech, taille: taille(f.size), le: new Date().toISOString(), serie: x.serie || id, v: x.version, av: x.avis === undefined ? v.avis : x.a_valider, ch: x.changements, val: null }); }),
       async () => {
         for (const f of fichiers){
           const chemin = await envoyerPdf(p, f);
           await req('/rest/v1/documents', { method:'POST', body: Object.assign({ projet_id: p.id, echeance_id: v.ech || null, chemin, taille: f.size }, fiche(f)) });
         }
       }, base ? 'Version ' + ((base.v || 1) + 1) + ' publiée' + (v.avis ? ' : le client est invité à donner son avis' : '') : fichiers.length + ' PDF publié(s)');
}
async function supprimerDoc(id){
  const [p, d] = trouverDoc(id);
  if (!await confirmer('Supprimer définitivement « ' + d.t + ' » ?')) return;
  agir(() => { p.docs = p.docs.filter(x => x.id !== id); },
       async () => { await effacerPdfs([d.chemin]); await req('/rest/v1/documents?id=eq.' + id, { method:'DELETE' }); },
       'Document supprimé');
}
// Lien temporaire (10 min) vers le PDF stocké (Cloudflare R2 ou Supabase), gardé 8 min pour ne pas le redemander
const LIENS_DOC = {};
async function lienDoc(d){
  const c = LIENS_DOC[d.id]; if (c && Date.now() - c.t < 8 * 60000) return c.url;
  let url;
  if (estR2(d.chemin)) url = (await r2({ action:'lire', chemin: d.chemin })).url;
  else { const j = await req('/storage/v1/object/sign/documents/' + d.chemin, { method:'POST', body: { expiresIn: 600 } });
         url = BASE + '/storage/v1' + (j.signedURL || j.signedUrl); }
  LIENS_DOC[d.id] = { url, t: Date.now() };
  return url;
}
const titreDoc = d => d.t + ((d.v || 1) > 1 ? ' · V' + d.v : '');
// pdf de démonstration : une page dessinée à la volée (le mode démo n'a pas de vrais fichiers)
function pdfDemo(titre){
  const t = String(titre).replace(/[()\\]/g, '').normalize('NFD').replace(/[^\x20-\x7e]/g, '');
  const flux = `0.03 0.21 0.25 RG 3 w 60 300 475 420 re S 300 300 m 300 720 l S 60 520 m 420 520 l S 420 300 m 420 520 l S BT /F1 22 Tf 60 770 Td (${t}) Tj ET BT /F1 12 Tf 90 680 Td (SEJOUR) Tj ET BT /F1 12 Tf 330 680 Td (CUISINE) Tj ET BT /F1 12 Tf 90 400 Td (CHAMBRE 1) Tj ET BT /F1 12 Tf 330 400 Td (SDB) Tj ET BT /F1 12 Tf 440 400 Td (CH. 2) Tj ET BT /F1 9 Tf 400 80 Td (SMART TRIBU - demonstration) Tj ET`;
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  let s = '%PDF-1.4\n', pos = [];
  objs.forEach((o, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = s.length;
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return URL.createObjectURL(new Blob([s], { type: 'application/pdf' }));
}
async function ouvrirDoc(id){
  const [, d] = trouverDoc(id);
  if (DEMO){ toast('Démo : le PDF « ' + d.t + ' » s’ouvrirait ici'); return; }
  if (window.pdfCache && (navigator.onLine === false || S.horsLigne)){   // 1.18 : lecture hors connexion
    if (!(await pdfCache.ouvrir(d))) toast('Hors connexion : ce document n’a pas encore été ouvert sur ce téléphone.');
    return; }
  try {
    attente(true);
    const url = await lienDoc(d);
    if (window.pdfCache) pdfCache.garder(d, url);
    // lecteur intégré (lecteur.js) ; s'il échoue, le PDF s'ouvre comme avant (navigateur / téléchargement)
    if (window.lirePdf){ try { await lirePdf(url, titreDoc(d), url); } catch(x){ ouvrirLien(url); } }
    else ouvrirLien(url);
    req('/rest/v1/rpc/noter_telechargement', { method:'POST', body:{ p_doc: id } }).catch(() => {});   // jauge des téléchargements
  } catch(e){ toast(/not found|not_found|unauthorized|verrouill|403|400/i.test(e.message) ? 'Ce document n’est pas encore débloqué.' : e.message); }
  finally { attente(false); }
}
// 1.16 : l'architecte lit un PDF déposé (même verrouillé pour le client) ; sa lecture n'est PAS comptée comme un téléchargement du client
async function lireDocArchi(id, ev){
  if (ev) ev.stopPropagation();
  const [, d] = trouverDoc(id); if (!d) return;
  try {
    attente(true);
    const url = DEMO ? (d.blob || pdfDemo(titreDoc(d))) : await lienDoc(d);
    attente(false);
    if (window.lirePdf){ try { await lirePdf(url, titreDoc(d), url); } catch(x){ if (!DEMO) ouvrirLien(url); else toast('Lecture impossible'); } }
    else ouvrirLien(url);
  } catch(e){ toast(e.message || 'PDF introuvable'); }
  finally { attente(false); }
}
// aperçu de la 1re page dans la fiche du document (petite image, nombre de pages)
async function apercuDoc(id){
  const [, d] = trouverDoc(id), boite = document.getElementById('ap-doc'); if (!d || !boite) return;
  try {
    const url = DEMO ? (d.blob || pdfDemo(titreDoc(d))) : await lienDoc(d);
    const lib = await chargerPdfJs();
    // 1.20 : polices du PDF désactivées pour la vignette (sur la version Windows, leur chargement bloquait le dessin) + 20 s au plus
    const doc = await lib.getDocument({ url, disableRange: true, disableStream: true, isEvalSupported: false, disableFontFace: true }).promise;
    const page = await doc.getPage(1), v1 = page.getViewport({ scale: 1 }), sc = 160 / v1.width, v = page.getViewport({ scale: sc });
    const cv = document.createElement('canvas'); cv.width = v.width; cv.height = v.height;
    await Promise.race([page.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise, new Promise((_, ko) => setTimeout(() => ko(new Error('délai')), 20000))]);
    if (!document.body.contains(boite)) return;
    const vign = boite.querySelector('.ap-page'); vign.innerHTML = ''; vign.appendChild(cv); vign.classList.add('ok');
    const n = boite.querySelector('.ap-n'); if (n) n.textContent = doc.numPages + (doc.numPages > 1 ? ' pages' : ' page') + (d.taille ? ' · ' + d.taille : '');
    doc.destroy();
  } catch(e){ const vign = boite.querySelector('.ap-page'); if (vign) vign.classList.add('ko'); }
}
function publier(){
  const t = ($('#actu').value || '').trim(), p = P(); if (!t) return;
  agir(() => p.actus.unshift({ id: 'a' + Date.now(), d: aujourdhui(), t }),
       () => req('/rest/v1/actualites', { method:'POST', body: { projet_id: p.id, texte: t } }), 'Publié dans l’espace du client');
}
async function supprimerActu(id){
  if (!await confirmer('Supprimer cette nouvelle ?')) return;
  const p = P();
  agir(() => { p.actus = p.actus.filter(a => a.id !== id); }, () => req('/rest/v1/actualites?id=eq.' + id, { method:'DELETE' }), 'Nouvelle supprimée');
}
async function editerProjet(){
  const p = P();
  const v = await formulaire('Modifier le projet', [
    { k:'nom', l:'Nom du projet', v:p.nom }, { k:'lieu', l:'Lieu', v:p.lieu }, { k:'programme', l:'Programme', v:p.programme }], 'Enregistrer');
  if (!v || !v.nom) return;
  agir(() => Object.assign(p, v), () => patch('projets', p.id, v), 'Projet enregistré');
}
async function supprimerProjet(){
  const p = P(); if (!p) return;
  const v = await formulaire('Supprimer le projet', [{ k:'nom', l:`Pour confirmer, tapez le nom du projet : « ${esc(p.nom)} »` }], 'Supprimer définitivement',
    `Seront supprimés : les ${p.phases.length} phases, les ${p.echeances.length} échéances, les ${p.docs.length} document(s) PDF et les nouvelles. Impossible de revenir en arrière.<br>Le compte du client est conservé (il pourra servir pour un autre projet).`);
  if (!v) return;
  if (v.nom.trim().toLowerCase() !== p.nom.trim().toLowerCase()){ toast('Nom différent : projet NON supprimé'); return; }
  agir(() => { S.projets = S.projets.filter(x => x.id !== p.id); S.sel = null; },
       async () => {
         const chemins = p.docs.map(d => d.chemin).filter(Boolean);
         if (chemins.length) await effacerPdfs(chemins);
         await req('/rest/v1/documents?projet_id=eq.' + p.id, { method:'DELETE' });
         await req('/rest/v1/projets?id=eq.' + p.id, { method:'DELETE' });   // phases, échéances et nouvelles suivent (cascade)
         S.sel = null; LS.del('st_sel');
       }, '« ' + p.nom + ' » supprimé');
}
async function nouveauProjet(pre){
  pre = pre || {};
  const v = await formulaire(pre.titre || 'Nouveau projet', [
    { k:'nom', l:'Nom du projet', ph:'Villa R+1', v: pre.nom },
    { k:'lieu', l:'Lieu', ph:'Bonamoussadi, Douala', v: pre.lieu },
    { k:'programme', l:'Programme', ph:'Maison individuelle R+1 · 250 m²', v: pre.programme },
    { k:'client', l:'Client', ph:'M. Nom Prénom', v: pre.client },
    { k:'tel', l:'Téléphone du client (son identifiant)', type:'tel', ph:'699 00 00 00', v: pre.tel ? telAff(pre.tel) : '' },
    { k:'hon', l:'Honoraires (F CFA)', type:'number', v:'5000000' }], 'Créer le projet',
    'Échéancier proposé d’office (20 / 15 / 10 / 20 / 15 / 10 / 10 %), modifiable ensuite. Les étapes sont à ajouter ensuite, selon le projet. Si le client a déjà un compte, le projet lui est ajouté.');
  if (!v) return;
  const tel = chiffres(v.tel);
  if (!v.nom || !v.client || tel.length < 11){ toast('Nom du projet, client et téléphone valides obligatoires'); return; }
  const h = +v.hon || 0, mdp = mdpProvisoire();
  const phases = [];                                    // 1.15 : un nouveau projet démarre sans étape
  const echs = ECHEANCIER.map(([pc, lib], i) => ({ libelle: lib, ordre: i + 1, montant: Math.round(h * pc / 100 / 5000) * 5000 }));
  let nouveau = true;
  try {
    attente(true);
    if (DEMO){
      const id = 'p' + Date.now();
      S.projets.unshift({ id, nom: v.nom, lieu: v.lieu, programme: v.programme, client: { id: (listeClientsSur().find(c => chiffres(c.tel) === tel) || {}).id || 'c' + tel, nom: v.client, tel },
        phases: phases.map((f, i) => ({ id: id + 'f' + i, n: f.nom, av: 0 })),
        echeances: echs.map((e, i) => ({ id: id + 'e' + i, lib: e.libelle, montant: e.montant, date: '', paye: null, mode: '' })), docs: [], actus: [] });
      S.sel = id; LS.set('st_demo', S.projets);
    } else {
      let uid;
      try {
        const j = await req('/auth/v1/signup', { method:'POST', auth:false, body: { email: versEmail(tel), password: mdp, data: { nom: v.client, telephone: tel } } });
        uid = (j.user || j).id;
        if (!uid) throw new Error('Compte client non créé (vérifier « Confirm email » désactivé).');
      } catch(e){
        if (!/déjà un compte/.test(e.message)) throw e;
        const ex = await req('/rest/v1/profils?select=id&telephone=eq.' + tel);
        if (!ex.length) throw new Error('Ce numéro a déjà un compte mais son profil est introuvable.');
        uid = ex[0].id; nouveau = false;
      }
      const [pr] = await req('/rest/v1/projets', { method:'POST', headers: { Prefer: 'return=representation' },
        body: { client_id: uid, nom: v.nom, lieu: v.lieu, programme: v.programme } });
      if (phases.length) await req('/rest/v1/phases', { method:'POST', body: phases.map(f => Object.assign({ projet_id: pr.id }, f)) });
      await req('/rest/v1/echeances', { method:'POST', body: echs.map(e => Object.assign({ projet_id: pr.id }, e)) });
      S.sel = pr.id; LS.set('st_sel', S.sel);
      await charger();
    }
    render();
  } catch(e){ toast(e.message); return; }
  finally { attente(false); }
  if (nouveau) montrerAcces(v.client, tel, mdp, 'Projet créé. Voici les accès du client :');
  else toast('Projet ajouté au compte existant du client');
  return S.sel;
}
function montrerAcces(nom, tel, mdp, titre){
  // le lien en dernier : WhatsApp en tire l'aperçu (titre + image apercu.jpg avec le logo, balises og: de index.html)
  const msg = `Bonjour ${nom}, voici vos accès à votre espace projet Smart Tribu.\nIdentifiant : ${telAff(tel)}\nMot de passe provisoire : ${mdp}\nVous pourrez le changer après connexion.\n\nConnectez-vous ici :\n${URL_SITE}`;
  fenetre(titre, `<div class="muted">Identifiant</div><div style="font-weight:700;margin:4px 0 10px">${esc(telAff(tel))}</div>
    <div class="muted">Mot de passe provisoire</div><div class="secret">${esc(mdp)}</div>
    <p class="dim">Notez-le ou envoyez-le maintenant : il ne sera plus affiché.</p>`,
    [{ t:'Fermer', c:'ghost' }, { t: (typeof LOGO_WA !== 'undefined' ? LOGO_WA : I.wa) + ' Envoyer par WhatsApp', c:'bt-wa', f: () => ouvrirLien(waLien(tel, msg)) }]);
}
async function modifierClient(id){
  // 1.18.8 : aussi depuis la fiche client (clients potentiels compris) ; le nom change partout (projets, fiches, factures à venir)
  const cl = id ? listeClients().find(x => x.id === id) : P().client; if (!cl) return;
  const v = await formulaire('Modifier le client', [
    { k:'nom', l:'Nom du client', v: cl.nom },
    { k:'tel', l:'Téléphone (son identifiant de connexion)', type:'tel', v: telAff(cl.tel) }], 'Enregistrer',
    'Si le numéro change, le client se connecte ensuite avec le nouveau numéro (même mot de passe). Valable pour tous ses projets.');
  if (!v) return;
  const tel = chiffres(v.tel);
  if (!v.nom || tel.length < 11){ toast('Nom et téléphone valides obligatoires'); return; }
  agir(() => { S.projets.forEach(x => { if (x.client.id === cl.id) Object.assign(x.client, { nom: v.nom, tel }); });
                (S.clients || []).forEach(x => { if (x.id === cl.id) Object.assign(x, { nom: v.nom, telephone: tel }); }); },
       () => req('/rest/v1/rpc/modifier_client', { method:'POST', body: { p_client: cl.id, p_nom: v.nom, p_tel: tel, p_email: versEmail(tel) } }),
       tel !== chiffres(cl.tel) ? 'Client modifié – nouvel identifiant : ' + telAff(tel) : 'Client modifié');
}
async function reinitialiser(){
  const p = P();
  if (!await confirmer('Créer un nouveau mot de passe provisoire pour ' + p.client.nom + ' ?')) return;
  const mdp = mdpProvisoire();
  (async () => {
    try { attente(true); if (!DEMO) await req('/rest/v1/rpc/reinitialiser_mdp', { method:'POST', body: { p_client: p.client.id, p_mdp: mdp } }); }
    catch(e){ toast(e.message); return; } finally { attente(false); }
    montrerAcces(p.client.nom, p.client.tel, mdp, 'Nouveau mot de passe provisoire');
  })();
}
async function changerMdp(){
  const v = await formulaire('Changer mon mot de passe', [
    { k:'a', l:'Nouveau mot de passe', type:'password' }, { k:'b', l:'Confirmer', type:'password' }], 'Enregistrer');
  if (!v) return;
  if (v.a.length < 6){ toast('6 caractères minimum'); return; }
  if (v.a !== v.b){ toast('Les deux mots de passe sont différents'); return; }
  if (DEMO){ toast('Démo : mot de passe changé'); return; }
  try { attente(true); await req('/auth/v1/user', { method:'PUT', body: { password: v.a } }); toast('Mot de passe changé'); }
  catch(e){ toast(e.message); } finally { attente(false); }
}

/* ---------- fenêtres ---------- */
function confirmer(texte, oui){
  return new Promise(res => fenetre('Confirmer', `<p style="font-size:14px;line-height:1.5;white-space:pre-line">${esc(texte)}</p>`,
    [{ t:'Non', c:'ghost', f: () => res(false) }, { t: oui || 'Oui', f: () => res(true) }]));
}
function fermer(){ $('#modal').classList.remove('on'); }
function formulaire(titre, champs, bouton, note){
  return new Promise(res => {
    const m = $('#modal');
    m.innerHTML = `<div class="card"><h3>${titre}</h3>${champs.map(c => `<label>${c.l}${c.type === 'password' ? '<div class="mdp">' : ''}<input id="f-${c.k}" type="${c.type || 'text'}" value="${esc(c.v)}" placeholder="${esc(c.ph)}">${c.type === 'password' ? OEIL_BT + '</div>' : ''}</label>`).join('')}
      ${note ? `<p class="dim" style="margin-top:10px">${note}</p>` : ''}
      <div class="actions"><button class="bt ghost" id="f-non">Annuler</button><button class="bt" id="f-oui">${bouton}</button></div></div>`;
    m.classList.add('on');
    const fin = ok => { const v = {}; champs.forEach(c => v[c.k] = $('#f-' + c.k).value.trim()); fermer(); res(ok ? v : null); };
    $('#f-non').onclick = () => fin(false); $('#f-oui').onclick = () => fin(true);
    m.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') fin(true); });
    const premier = m.querySelector('input'); if (premier) setTimeout(() => premier.focus(), 50);
  });
}
function fenetre(titre, html, boutons){
  const m = $('#modal');
  m.innerHTML = `<div class="card"><h3>${titre}</h3>${html}<div class="actions">${boutons.map((b, i) => `<button class="bt ${b.c || ''}" data-i="${i}">${b.t}</button>`).join('')}</div></div>`;
  m.classList.add('on');
  m.querySelectorAll('.actions button').forEach(b => b.onclick = () => { const x = boutons[+b.dataset.i]; if (x.f) x.f(); if (!x.garder) fermer(); });
}

/* =====================================================================
   Écrans
   ===================================================================== */
const av = p => p.phases.length ? Math.round(p.phases.reduce((a, b) => a + b.av, 0) / p.phases.length) : 0;
const tot = p => p.echeances.reduce((a, e) => a + e.montant, 0);
const paye = p => p.echeances.reduce((a, e) => a + (e.paye ? e.montant : 0), 0);
const ech = (p, id) => p.echeances.find(e => e.id === id);
const libre = (p, d) => !d.e || !!(ech(p, d.e) || {}).paye;
function anneau(pc, t){ const r = t/2 - 6, c = 2 * Math.PI * r; return `<svg width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><circle cx="${t/2}" cy="${t/2}" r="${r}" fill="none" class="an-piste" stroke="rgba(255,255,255,.1)" stroke-width="7"/><circle class="av" cx="${t/2}" cy="${t/2}" r="${r}" fill="none" stroke="#ffffc3" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c*pc/100} ${c}" transform="rotate(-90 ${t/2} ${t/2})"/></svg>`; }
function pile(p){ const T = tot(p) || 1, pr = p.echeances.find(e => !e.paye); return `<div class="stack"><i style="width:${paye(p)/T*100}%;background:var(--rev)"></i><i style="width:${(pr ? pr.montant : 0)/T*100}%;background:var(--epa)"></i></div>`; }
function choisir(id){ S.sel = id; S.vueArchi = 'projet'; LS.set('st_sel', id); render(); window.scrollTo(0, 0); }

/* ---------- Profil de l'architecte : photo ronde + badge vérifié doré, coordonnées ---------- */
// badge « vérifié » façon Twitter : rosette dorée à 12 festons, coche blanche
const BADGE = (t => { let d = ''; for (let i = 0; i < 24; i++){ const r = i % 2 ? 10.1 : 12, a = Math.PI * 2 * i / 24 - Math.PI / 2; d += (i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2); }
  return s => `<svg class="badge-v" viewBox="0 0 24 24" width="${s}" height="${s}" aria-label="Vérifié"><defs><linearGradient id="bvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe17a"/><stop offset=".55" stop-color="#f5b70a"/><stop offset="1" stop-color="#c98a00"/></linearGradient></defs><path d="${d}Z" fill="url(#bvg)" stroke="#e0a100" stroke-width=".6" stroke-linejoin="round"/><path d="M7.4 12.3l3 3 6.2-6.4" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`; })();
const ARCHI = () => C.architecte || {};
const avatarArchi = (taille) => `<span class="av-archi" style="width:${taille}px;height:${taille}px"><img src="${esc(ARCHI().photo || 'architecte.jpg')}" alt=""></span>`;
function ouvrirContact(url){ if (/^(tel|mailto):/.test(url) && !(window.Android && Android.ouvrir)) location.href = url; else ouvrirLien(url); }
function carteArchi(){   // client : « Votre architecte »
  const a = ARCHI(); if (!a.nom) return '';
  return `<button class="card carte-archi" onclick="profilArchitecte()">${avatarArchi(48, true)}<span class="grow"><small>Votre architecte</small><b>${esc(a.nom)} ${BADGE(15)}</b><span class="dim">${esc(a.titre || '')}</span></span><span class="chev">›</span></button>`;
}
function profilArchitecte(){
  const a = ARCHI(), tw = a.twitter ? String(a.twitter).replace(/^@/, '') : '';
  const ligne = (ic, t, s, url) => `<button class="pf-ligne" onclick="ouvrirContact('${url}')"><span class="pf-ic">${ic}</span><span class="grow"><b>${t}</b><span>${s}</span></span><span class="chev">›</span></button>`;
  const ico = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const m = $('#modal');
  m.innerHTML = `<div class="card profil-archi"><div class="pf-fond"></div>
    <div class="pf-tete">${avatarArchi(108, true)}</div>
    <div class="pf-nom">${esc(a.nom || 'Architecte')} ${BADGE(22)}</div>
    <div class="pf-titre">${esc(a.titre || '')}</div>
    <div class="pf-actions">
      ${a.tel ? `<button class="bt bt-wa" onclick="ouvrirLien(waLien('${esc(a.tel)}','Bonjour ${esc((a.nom || '').split(' ')[0])}, '))">${typeof LOGO_WA !== 'undefined' ? LOGO_WA : I.wa} WhatsApp</button>
      <button class="bt ghost" onclick="ouvrirContact('tel:${esc(a.tel)}')">${ico('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>')} Appeler</button>` : ''}
    </div>
    <div class="pf-liste">
      ${a.tel ? ligne(ico('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'), 'Téléphone', esc(telAff(a.tel)), 'tel:' + esc(a.tel)) : ''}
      ${a.email ? ligne(ico('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M3 6.5l9 6.5 9-6.5"/>'), 'E-mail', esc(a.email), 'mailto:' + esc(a.email)) : ''}
      ${a.adresse ? ligne(ico('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'), 'Adresse', esc(a.adresse), 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a.adresse)) : ''}
      ${tw ? ligne('<b class="pf-x">𝕏</b>', 'X (Twitter)', '@' + esc(tw), 'https://x.com/' + encodeURIComponent(tw)) : ''}
      ${a.instagram ? ligne(ico('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/>'), 'Instagram', '@' + esc(String(a.instagram).replace(/\/+$/, '').split('/').pop()), esc(a.instagram)) : ''}
    </div>
    <div class="actions"><button class="bt" onclick="fermer()">Fermer</button></div></div>`;
  m.classList.add('on');
}

/* ---------- Réunions (Google Meet ou à l'agence) ---------- */
const reunionsDe = p => (p && p.reunions) || [];
const toutesReunions = () => S.projets.flatMap(p => reunionsDe(p).map(x => Object.assign({ p }, x)));
const quandR = iso => { if (!iso) return 'date à fixer'; const d = new Date(iso); return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + d.toTimeString().slice(0, 5); };
const ETAT_R = { demandee: ['at', 'En attente'], confirmee: ['ok', 'Confirmée'], refusee: ['mo', 'Non retenue'], annulee: ['mo', 'Annulée'] };
const pilR = x => `<span class="pill-v ${ETAT_R[x.statut][0]}">${ETAT_R[x.statut][1]}</span>`;
function carteReunion(x, archi){
  const rejoindre = x.statut === 'confirmee' && x.lien ? `<button class="bt-meet" onclick="ouvrirLien(${esc(JSON.stringify(x.lien))})">${MEET_LOGO} Rejoindre</button>` : '';
  const lieu = x.lieu === 'meet' ? 'Google Meet' : 'À l’agence';
  return `<div class="reu ${x.statut}"><div class="reu-date">${x.debut ? `<small>${new Date(x.debut).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}</small><b>${new Date(x.debut).getDate()}</b>` : PIC('reunions')}</div>
    <div class="grow"><div class="titre">${esc(x.objet)}</div><div class="dim">${x.debut ? quandR(x.debut) : (x.creneaux ? 'Proposé : ' + esc(x.creneaux) : 'date à fixer')} · ${lieu}${archi && x.p ? ' · ' + esc(x.p.client.nom) : ''}</div>
      ${archi && x.statut === 'demandee' ? `<div class="duo-r"><button class="bt" onclick="accepterReunion('${x.id}')">Accepter</button><button class="bt ghost rouge" onclick="refuserReunion('${x.id}')">Refuser</button></div>` : ''}
      ${archi && x.statut === 'confirmee' ? `<button class="lien" onclick="editerReunion('${x.id}')">Modifier / annuler</button>` : ''}</div>
    <div class="reu-d">${pilR(x)}${rejoindre}</div></div>`;
}
// client
function blocReunionsClient(p){
  const rs = reunionsDe(p).filter(x => x.statut !== 'annulee').slice(0, 3);
  return `<button class="card carte-reu" onclick="demanderReunion()"><span class="ic-reu">${PIC('reunions')}</span><span class="grow"><b>Demander une réunion</b><span class="dim">En ligne (Google Meet) ou à l’agence</span></span><span class="chev">›</span></button>
    ${rs.length ? `<div class="card"><h3>Vos réunions</h3>${rs.map(x => carteReunion(x, false) + (x.statut === 'demandee' && window.btRelancer ? btRelancer('reunion', x.id) : '')).join('')}</div>` : ''}`;
}
function demanderReunion(){
  const p = P(); if (!p) return;
  const m = $('#modal');
  m.innerHTML = `<div class="card depot"><h3>Demander une réunion</h3>
    <label>Objet<input type="text" id="rq-objet" placeholder="Ex. : choix des finitions de la cuisine"></label>
    <div class="lbl-avis" style="margin-top:12px">OÙ ?</div>
    <div class="puces-r"><button class="on" data-l="meet" onclick="choixPuce(this)">En ligne · Google Meet</button><button data-l="agence" onclick="choixPuce(this)">À l’agence</button></div>
    <label>Vos disponibilités<textarea id="rq-cren" rows="2" placeholder="Ex. : lundi 15 au matin, mardi 16 vers 14 h"></textarea></label>
    <div class="actions"><button class="bt ghost" onclick="fermer()">Annuler</button><button class="bt" onclick="envoyerDemandeReunion()">Envoyer la demande</button></div></div>`;
  m.classList.add('on'); setTimeout(() => $('#rq-objet').focus(), 50);
}
function choixPuce(b){ b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
function envoyerDemandeReunion(){
  const p = P(), objet = $('#rq-objet').value.trim(), cren = $('#rq-cren').value.trim(), lieu = (document.querySelector('.puces-r .on') || {}).dataset.l || 'meet';
  if (!objet){ toast('Indiquez l’objet de la réunion'); return; }
  fermer();
  const corps = { projet_id: p.id, objet, lieu, creneaux: cren };
  agir(() => { p.reunions = [Object.assign({ id: 'r' + Date.now(), statut: 'demandee', debut: null, lien: '', duree_min: 45, cree_le: new Date().toISOString() }, corps)].concat(reunionsDe(p)); },
       () => req('/rest/v1/reunions', { method: 'POST', body: corps }), 'Demande envoyée : votre architecte va vous répondre');
}
// architecte
const trouverReunion = id => { for (const p of S.projets) { const x = reunionsDe(p).find(y => y.id === id); if (x) return [p, x]; } return [null, null]; };
function panneauReunions(){
  const t = toutesReunions(), dem = t.filter(x => x.statut === 'demandee'), av = t.filter(x => x.statut === 'confirmee' && (!x.debut || new Date(x.debut) > Date.now() - 36e5)).sort((a, b) => (a.debut || '9') < (b.debut || '9') ? -1 : 1);
  return `${dem.length ? `<div class="card alerte-v"><div class="k">${dem.length > 1 ? dem.length + ' DEMANDES À TRAITER' : 'DEMANDE À TRAITER'}</div>${dem.map(x => carteReunion(x, true)).join('')}</div>` : ''}
    <div class="card"><h3>À venir</h3>${av.map(x => carteReunion(x, true)).join('') || '<p class="dim">Aucune réunion prévue.</p>'}</div>
    <button class="bt ghost large creer-reu" onclick="creerReunion()">＋ Créer une réunion</button>`;
}
function formReunion(titre, x, projets, bouton, sur){
  const m = $('#modal'), d = x && x.debut ? new Date(x.debut) : null;
  const loc = d ? new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
  m.innerHTML = `<div class="card depot"><h3>${titre}</h3>
    ${projets ? `<label>Projet et client<select id="fr-p">${S.projets.map(p => `<option value="${p.id}" ${S.sel === p.id ? 'selected' : ''}>${esc(p.nom)} · ${esc(p.client.nom)}</option>`).join('')}</select></label>` : ''}
    <label>Objet<input type="text" id="fr-objet" value="${esc(x ? x.objet : '')}"></label>
    ${x && x.creneaux ? `<p class="dim" style="margin:8px 0 0">Disponibilités du client : <b style="color:var(--cream)">${esc(x.creneaux)}</b></p>` : ''}
    <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:8px"><label>Date et heure<input type="datetime-local" id="fr-debut" value="${loc}"></label><label>Durée<select id="fr-duree">${[30, 45, 60, 90].map(n => `<option ${((x && x.duree_min) || 45) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="lbl-avis" style="margin-top:12px">OÙ ?</div>
    <div class="puces-r"><button class="${!x || x.lieu === 'meet' ? 'on' : ''}" data-l="meet" onclick="choixPuce(this);$('#fr-meet').hidden=false">Google Meet</button><button class="${x && x.lieu === 'agence' ? 'on' : ''}" data-l="agence" onclick="choixPuce(this);$('#fr-meet').hidden=true">À l’agence</button></div>
    <div id="fr-meet" ${x && x.lieu === 'agence' ? 'hidden' : ''}><label>Lien Google Meet<input type="text" id="fr-lien" placeholder="meet.google.com/…" value="${esc(x ? x.lien : '')}"></label>
      <p class="dim" style="margin:6px 0 0">« Créer le lien » ouvre Google Meet : copiez le lien de la réunion et collez-le ici.</p>
      <button class="bt ghost" style="margin-top:8px" onclick="ouvrirLien('https://meet.google.com/new')">${MEET_LOGO} Créer le lien ${PI('externe')}</button></div>
    <div class="actions">${sur || ''}<button class="bt ghost" onclick="fermer()">Annuler</button><button class="bt" id="fr-ok">${bouton}</button></div></div>`;
  m.classList.add('on');
  return new Promise(res => { $('#fr-ok').onclick = () => {
    const v = { projet: projets ? $('#fr-p').value : null, objet: $('#fr-objet').value.trim(), debut: $('#fr-debut').value, duree: +$('#fr-duree').value,
                lieu: (document.querySelector('.puces-r .on') || {}).dataset.l || 'meet', lien: ($('#fr-lien').value || '').trim() };
    if (!v.objet || !v.debut){ toast('Indiquez l’objet, la date et l’heure'); return; }
    if (v.lieu === 'meet' && v.lien && !/^https?:\/\//.test(v.lien)) v.lien = 'https://' + v.lien;
    fermer(); res(v); }; });
}
async function accepterReunion(id){
  const [p, x] = trouverReunion(id); if (!x) return;
  const v = await formReunion('Accepter la réunion', x, false, 'Confirmer au client'); if (!v) return;
  const corps = { objet: v.objet, debut: new Date(v.debut).toISOString(), duree_min: v.duree, lieu: v.lieu, lien: v.lieu === 'meet' ? v.lien : '', statut: 'confirmee' };
  agir(() => Object.assign(x, corps), () => patch('reunions', id, corps), 'Réunion confirmée : le client est prévenu');
}
async function refuserReunion(id){
  const [, x] = trouverReunion(id); if (!x) return;
  const v = await formulaire('Refuser la demande', [{ k: 'note', l: 'Un mot pour le client (facultatif)', ph: 'Ex. : je vous propose plutôt jeudi' }], 'Refuser'); if (!v) return;
  agir(() => Object.assign(x, { statut: 'refusee', note: v.note }), () => patch('reunions', id, { statut: 'refusee', note: v.note }), 'Demande refusée');
}
async function creerReunion(){
  const v = await formReunion('Créer une réunion', null, true, 'Envoyer au client'); if (!v) return;
  const p = S.projets.find(q => q.id === v.projet); if (!p) return;
  const corps = { projet_id: p.id, objet: v.objet, debut: new Date(v.debut).toISOString(), duree_min: v.duree, lieu: v.lieu, lien: v.lieu === 'meet' ? v.lien : '', statut: 'confirmee', demande_par_client: false };
  agir(() => { p.reunions = [Object.assign({ id: 'r' + Date.now(), creneaux: '', cree_le: new Date().toISOString() }, corps)].concat(reunionsDe(p)); },
       () => req('/rest/v1/reunions', { method: 'POST', body: corps }), 'Réunion envoyée au client');
}
async function editerReunion(id){
  const [, x] = trouverReunion(id); if (!x) return;
  const v = await formReunion('Modifier la réunion', x, false, 'Enregistrer', `<button class="lien" style="color:#fda4af;margin-right:auto" onclick="fermer();annulerReunion('${id}')">Annuler la réunion</button>`); if (!v) return;
  const corps = { objet: v.objet, debut: new Date(v.debut).toISOString(), duree_min: v.duree, lieu: v.lieu, lien: v.lieu === 'meet' ? v.lien : '' };
  agir(() => Object.assign(x, corps), () => patch('reunions', id, corps), 'Réunion modifiée');
}
async function annulerReunion(id){
  const [, x] = trouverReunion(id); if (!x) return;
  if (!await confirmer('Annuler « ' + x.objet + ' » ? Le client sera prévenu.', 'Annuler la réunion')) return;
  agir(() => { x.statut = 'annulee'; }, () => patch('reunions', id, { statut: 'annulee' }), 'Réunion annulée');
}

/* ---------- Validation des plans : séries de versions et décisions du client ---------- */
const serieDe = (p, d) => p.docs.filter(x => (x.serie || x.id) === (d.serie || d.id)).sort((x, y) => (x.v || 1) - (y.v || 1));
const derniers = p => p.docs.filter(d => !p.docs.some(x => (x.serie || x.id) === (d.serie || d.id) && (x.v || 1) > (d.v || 1)));
// état d'une version : null (pour information), 'attente', 'approuve', 'modifs', 'refuse'
const etatDoc = d => !d.av ? null : d.val ? d.val.dec : 'attente';
const VER = d => (d.v || 1) > 1 || d.av ? `<span class="ver">V${d.v || 1}</span>` : '';
const ETAT_CLIENT = { attente: ['at', 'À valider'], approuve: ['ok', 'Approuvé'], modifs: ['mo', 'Modifs demandées'], refuse: ['mo', 'Non approuvé'] };
const ETAT_ARCHI  = { attente: ['at', 'En attente'], approuve: ['ok', 'Approuvé'], modifs: ['mo', 'À reprendre'], refuse: ['mo', 'Non approuvé'] };
const pilEtat = (d, archi) => { const e = etatDoc(d); if (!e) return ''; const [c, t] = (archi ? ETAT_ARCHI : ETAT_CLIENT)[e];
  const j = archi && e === 'attente' && d.le ? Math.floor((Date.now() - new Date(d.le)) / 864e5) : -1;
  return `<span class="pill-v ${c}">${t}${j > 0 ? ' · ' + j + ' j' : ''}</span>`; };
const quand = t => { const x = new Date(t); return isNaN(x) ? '' : D(x.toISOString().slice(0, 10)) + ' à ' + x.toTimeString().slice(0, 5).replace(':', ':'); };
const DEC_TXT = { approuve: 'approuvée', modifs: 'modifications demandées', refuse: 'non approuvée' };
const SVG_OK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SVG_MOD = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const SVG_NON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function frise(p, d, archi, jusqua){
  const nomC = p.client.nom || 'le client';
  return `<div class="tl">${serieDe(p, d).filter(x => !jusqua || (x.v || 1) <= jusqua).reverse().map(x => { const e = etatDoc(x);
    const cls = e === 'approuve' ? 'v' : e === 'attente' ? 'a' : e ? 'm' : '';
    const titre = `V${x.v || 1} · ${e === 'attente' ? 'en attente' : e ? DEC_TXT[e] : 'pour information'}`;
    const sous = x.val ? (archi ? 'Le ' + quand(x.val.le) + ' par ' + esc(nomC) : 'Publiée le ' + D(String(x.le || '').slice(0, 10)) + ' · réponse le ' + D(x.val.le.slice(0, 10)))
                       : 'Publiée le ' + D(String(x.le || '').slice(0, 10));
    return `<div class="e ${cls}"><b>${titre}</b><span>${sous}</span>${x.val && x.val.com ? `<q>« ${esc(x.val.com)} »</q>` : ''}${x.ch && !x.val ? `<q style="font-style:normal;color:#8fa3a6">Ce qui change : ${esc(x.ch)}</q>` : ''}</div>`; }).join('')}</div>`;
}
// Client : écran « donner son avis » (ou confirmation si déjà répondu)
const envoisAvis = new Set();
function avisDoc(id){
  const [p, d] = trouverDoc(id), m = $('#modal');
  if (!d) return;
  const prec = serieDe(p, d).filter(x => (x.v || 1) < (d.v || 1)).pop();
  if (d.val){
    const ok = d.val.dec === 'approuve';
    m.innerHTML = `<div class="card avis"><div class="gros-ok ${ok ? '' : 'non'}">${ok ? SVG_OK.replace(/14/g, '40') : d.val.dec === 'modifs' ? SVG_MOD.replace(/13/g, '34') : SVG_NON.replace(/12/g, '30')}</div>
      <div style="text-align:center"><b style="font-size:20px">${ok ? 'Plan approuvé' : d.val.dec === 'modifs' ? 'Modifications demandées' : 'Plan non approuvé'}</b>
      <div class="dim" style="margin-top:5px">${esc(d.t)} · version ${d.v || 1}<br>le ${quand(d.val.le)} par ${esc(p.client.nom)}</div>
      <div class="dim" style="margin-top:8px;color:#99f6e4">Votre architecte a été prévenu.</div></div>
      <div class="sous-card"><h4>Historique des versions</h4>${frise(p, d, false)}</div>
      <div class="actions"><button class="bt ghost" onclick="fermer()">Fermer</button><button class="bt" onclick="ouvrirDoc('${d.id}')">${I.dl} Ouvrir la version ${d.v || 1}</button></div></div>`;
    m.classList.add('on'); return;
  }
  m.innerHTML = `<div class="card avis"><h3>${esc(d.t)} ${VER(d)}</h3><div class="dim" style="margin:-6px 0 8px">Publié le ${D(String(d.le || '').slice(0, 10))} · ${esc(d.taille)}</div>
    ${d.ch ? `<div class="note-ch"><small>CE QUI CHANGE${prec ? ' DEPUIS LA V' + (prec.v || 1) : ''}</small>${esc(d.ch)}</div>` : ''}
    <button class="bt ghost large" style="margin-bottom:12px" onclick="ouvrirDoc('${d.id}')">${I.dl} Ouvrir le PDF</button>
    <div class="lbl-avis">VOTRE DÉCISION</div>
    ${[['approuve', SVG_OK, 'J’approuve ce plan', 'J’ai pris connaissance de cette version et je valide les choix présentés.'],
       ['modifs', SVG_MOD, 'Je demande des modifications', 'J’explique ce que je souhaite changer.'],
       ['refuse', SVG_NON, 'Je n’approuve pas', 'Je souhaite en discuter avec l’architecte.']].map(([k, ic, t, s]) =>
      `<button class="choix" data-dec="${k}" onclick="document.querySelectorAll('.choix').forEach(x=>x.classList.toggle('sel',x===this))"><span class="r">${ic}</span><span><b>${t}</b><span>${s}</span></span></button>`).join('')}
    <textarea id="avis-com" maxlength="2000" rows="3" placeholder="Un commentaire ? (obligatoire pour une modification)"></textarea>
    <p class="mention">Votre accord porte sur cette version uniquement. Il ne remplace ni le permis de construire ni les validations techniques.</p>
    ${prec ? `<div class="sous-card"><h4>Versions précédentes</h4>${frise(p, prec, false, prec.v || 1)}</div>` : ''}
    <p id="avis-erreur" role="alert" hidden></p>
    <div class="actions"><button class="bt ghost" onclick="fermer()">Fermer</button><button class="bt" id="avis-envoi" data-doc="${d.id}" onclick="envoyerAvis('${d.id}')">Envoyer ma décision</button></div></div>`;
  m.classList.add('on');
  if (envoisAvis.has(id)) afficherEnvoiAvis(true);
}
function afficherEnvoiAvis(enCours){
  const bouton = $('#avis-envoi');
  bouton.disabled = enCours;
  bouton.textContent = enCours ? 'Envoi en cours…' : 'Envoyer ma décision';
  $('#avis-com').disabled = enCours;
  document.querySelectorAll('#modal .choix').forEach(c => c.disabled = enCours);
}
async function requeteAvis(chemin, options){
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 15000);
  try { return await req(chemin, { ...options, signal: controle.signal }); }
  catch (e){ if (controle.signal.aborted) throw new Error('Le serveur tarde à répondre.'); throw e; }
  finally { clearTimeout(limite); }
}
async function envoyerAvis(id){
  const [, d] = trouverDoc(id);
  if (!d || d.val || envoisAvis.has(id) || $('#avis-envoi')?.dataset.doc !== id) return;
  const etat = S, sel = document.querySelector('#modal .choix.sel'), com = $('#avis-com').value.trim();
  const erreur = message => { const zone = $('#avis-erreur'); zone.textContent = message; zone.hidden = !message; };
  if (!sel) return erreur('Choisissez votre décision.');
  const dec = sel.dataset.dec;
  if (dec === 'modifs' && !com){ erreur('Expliquez les modifications souhaitées.'); $('#avis-com').focus(); return; }
  const formulaireOuvert = () => S === etat && $('#modal').classList.contains('on') && $('#avis-envoi')?.dataset.doc === id;
  erreur(''); envoisAvis.add(id); afficherEnvoiAvis(true);
  try {
    let val;
    if (DEMO) val = { dec, com, le: new Date().toISOString() };
    else {
      try {
        const rep = await requeteAvis('/rest/v1/rpc/donner_avis', { method:'POST', body:{ p_doc: id, p_decision: dec, p_commentaire: com } });
        if (!rep?.ok || !rep.le) throw new Error('Confirmation du serveur manquante.');
        val = { dec, com, le: rep.le };
      } catch (e){
        if (S !== etat) return;
        // Le serveur peut avoir enregistré la décision avant la coupure.
        const lignes = await requeteAvis('/rest/v1/validations?select=decision,commentaire,cree_le&document_id=eq.' + encodeURIComponent(id) + '&limit=1')
          .catch(() => { throw new Error('Impossible de vérifier l’enregistrement. Actualisez votre espace dès que la connexion revient.'); });
        val = avisEnregistre(lignes);
        if (!val) throw e;
      }
    }
    if (S !== etat) return;
    const [, actuel] = trouverDoc(id);
    if (!actuel) return;
    actuel.val = val;
    if (DEMO) LS.set('st_demo', S.projets);
    render();
    if (formulaireOuvert()) avisDoc(id);
  } catch (e){ if (formulaireOuvert()) erreur(e.message); }
  finally {
    envoisAvis.delete(id);
    if (formulaireOuvert()) afficherEnvoiAvis(false);
  }
}

/* ---------- Historique des activités des clients (connexions, PDF ouverts) ---------- */
const ICO_ACT = { piece: PIC('documents'), relance: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>', connexion: PIC('clients'), telechargement: PIC('telecharge'), validation: PIC('valide'), reunion: PIC('reunions'), demande: PIC('accueil'), avis: PIC('valide') };
const nonLues = () => (S.activites || []).filter(a => a.id > (LS.get('st_act_vue') || 0)).length;
function ouvrirActivite(client){
  if (window.rArchiMobile){ S.filtreAct = { type: '', client: client || '' }; return ouvrirActiviteMobile(); }
  S.vueArchi = 'activite'; S.filtreAct = { type: '', client: client || '' };
  const max = (S.activites || []).reduce((m, a) => Math.max(m, a.id), 0); if (max) LS.set('st_act_vue', max);   // vu : la pastille disparaît
  render(); window.scrollTo(0, 0);
}
function filtrerAct(cle, val){ S.filtreAct = Object.assign({ type: '', client: '' }, S.filtreAct, { [cle]: val }); render(); }
const heureAct = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function jourAct(d){
  const j = new Date(d), a = new Date(); a.setHours(0, 0, 0, 0); const k = new Date(j); k.setHours(0, 0, 0, 0);
  const ecart = Math.round((a - k) / 864e5);
  return ecart === 0 ? 'AUJOURD’HUI' : ecart === 1 ? 'HIER' : j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase();
}
const ligneAct = (a, avecJour) => `<div class="ligne"><div class="icone act-${a.type}">${ICO_ACT[a.type] || PIC('activite')}</div><div class="grow"><div class="titre">${esc(a.titre)}</div><div class="dim">${esc(a.texte)}</div></div><span class="dim num" style="white-space:nowrap">${avecJour && jourAct(a.cree_le) !== 'AUJOURD’HUI' ? jourAct(a.cree_le).toLowerCase() + ', ' : ''}${heureAct(a.cree_le)}</span></div>`;
function rActivite(){
  const f = S.filtreAct || { type: '', client: '' }, toutes = S.activites || [];
  const clients = []; S.projets.forEach(p => { if (p.client.id && !clients.some(c => c.id === p.client.id)) clients.push(p.client); });
  const liste = toutes.filter(a => (!f.type || a.type === f.type) && (!f.client || a.client_id === f.client));
  let html = '', jour = '';
  liste.forEach(a => { const j = jourAct(a.cree_le); if (j !== jour){ if (jour) html += '</div>'; html += `<div class="jour-act">${j}</div><div class="card">`; jour = j; } html += ligneAct(a); });
  if (jour) html += '</div>';
  const puce = (cle, val, txt) => `<button class="puce ${(f[cle] || '') === val ? 'on' : ''}" onclick="filtrerAct('${cle}','${val}')">${txt}</button>`;
  return `<main class="view">
    <div class="entete"><div><span class="badge"><i></i>CLIENTS</span><h1 class="grad">Activité des clients</h1><div class="muted">Connexions, PDF ouverts, avis et réunions · tous projets · ${toutes.length} événement(s)</div></div></div>
    <div class="filtres-act">${puce('type', '', 'Tout')}${puce('type', 'connexion', PIC('clients') + ' Connexions')}${puce('type', 'telechargement', PIC('telecharge') + ' PDF ouverts')}${puce('type', 'validation', PIC('valide') + ' Avis')}${puce('type', 'reunion', PIC('reunions') + ' Réunions')}
      <select onchange="filtrerAct('client', this.value)"><option value="">Tous les clients</option>${clients.map(c => `<option value="${c.id}" ${f.client === c.id ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></div>
    ${html || '<div class="card vide">Aucune activité pour l’instant.<br>Elle apparaîtra dès qu’un client se connecte ou ouvre un PDF.</div>'}
  </main>`;
}
function rActiviteProjet(p){
  const l = (S.activites || []).filter(a => a.client_id === p.client.id).slice(0, 4);
  return `<div class="card"><h3>Dernière activité du client <button class="lien" onclick="ouvrirActivite('${p.client.id}')">tout voir</button></h3>
    ${l.length ? l.map(a => ligneAct(a, true)).join('') : '<p class="dim">Le client ne s’est pas encore connecté.</p>'}</div>`;
}

/* Œil pour afficher / masquer le mot de passe tapé */
const OEIL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const OEIL_BARRE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.6 3.5M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>';
const OEIL_BT = `<button type="button" class="oeil" title="Afficher le mot de passe" aria-label="Afficher le mot de passe" onmousedown="event.preventDefault()" onclick="voirMdp(this)">${OEIL}</button>`;
function voirMdp(b){
  const i = b.parentNode.querySelector('input'), voir = i.type === 'password';
  i.type = voir ? 'text' : 'password'; b.innerHTML = voir ? OEIL_BARRE : OEIL;
  b.title = b.ariaLabel = voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe';
  b.classList.toggle('on', voir);
}
/* 1.20.2 : sur grand écran, la connexion est accompagnée des réalisations Smart Tribu (mêmes rendus que smarttribu.com), en fondu */
const VITRINE_CONNEXION = [
  { img: 'projet_keuko.jpg', pos: 'center 38%', nom: 'Immeuble Keuko', lieu: 'Yaoundé' },
  { img: 'projet_hauts_plateaux_nuit.jpg', pos: 'center 42%', nom: 'Domaine des Hauts Plateaux', lieu: 'Ouest Cameroun' },
  { img: 'projet_yassa.jpg', pos: 'center 62%', nom: 'Studio Yassa', lieu: 'Yassa, Douala' },
  { img: 'projet_cave.jpg', pos: 'center 45%', nom: 'Cave Bonapriso', lieu: 'Bonapriso, Douala' }];
function vitrineConnexion(){
  const n = VITRINE_CONNEXION.length;
  return `<aside class="av" aria-hidden="true" style="--n:${n}">
    ${VITRINE_CONNEXION.map((v, i) => `<div class="av-img" style="background-image:url(${v.img});background-position:${v.pos};animation-delay:${i * 6}s"></div>`).join('')}
    <div class="av-degrade"></div>
    <div class="av-leg">${VITRINE_CONNEXION.map((v, i) => `<div class="av-txt" style="animation-delay:${i * 6}s"><small>Réalisation Smart Tribu</small><b>${v.nom}</b><span>${v.lieu}</span></div>`).join('')}</div>
  </aside>`;
}
function rConnexion(){
  return `<div class="auth-page">${vitrineConnexion()}<div class="auth">
    ${tuile(76)}
    <span class="badge" style="align-self:flex-start"><i></i>ESPACE PROJET</span>
    <h1>Votre projet,<br><span class="grad">en toute clarté.</span></h1>
    <p class="lead">Suivez l’avancement, les paiements et les plans de votre projet d’architecture.</p>
    <label class="lbl">Numéro de téléphone (ou email pour l’architecte)</label>
    <input class="inp" id="c-id" type="text" inputmode="tel" autocomplete="username" placeholder="699 00 00 00" value="${esc(LS.get('st_ident') || '')}">
    <label class="lbl">Mot de passe</label>
    <div class="mdp"><input class="inp" id="c-mdp" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')seConnecter()">${OEIL_BT}</div>
    <div class="err" id="c-err"></div>
    <button class="bt large shine" onclick="seConnecter()">Se connecter</button>
    <p class="dim" style="margin-top:18px;text-align:center">Mot de passe oublié ? Demandez-en un nouveau à votre architecte.<br>
    <button class="lien" onclick="ouvrirLien(waLien(C.whatsappArchitecte||'','Bonjour, j’ai besoin d’aide pour me connecter à mon espace projet.'))">Écrire sur WhatsApp</button></p>
    ${blocApk()}${ligneVersion()}
  </div></div>`;
}
/* Notifications Android : l'APK vérifie toutes les ~15 min les événements du client (jeton secret, sans mot de passe) */
/* ---------- Notifications sur ordinateur (Windows, macOS…) : version web, tant qu'un onglet du site est ouvert ---------- */
const NOTIF_WEB = { minuterie: 0, dernier: 0 };
const notifsWebPossibles = () => typeof SUR_WEB === 'function' && SUR_WEB() && 'Notification' in window && !DEMO;
async function activerNotifsWeb(demander){
  if (!notifsWebPossibles() || !session) return;
  if (demander && Notification.permission === 'default'){ await Notification.requestPermission(); render(); }
  if (Notification.permission !== 'granted') return;
  clearInterval(NOTIF_WEB.minuterie);
  const table = S.role === 'architecte' ? 'activites' : 'evenements';
  const lire = async () => {
    try {
      const l = await req(`/rest/v1/${table}?select=id,titre,texte&order=id.desc&limit=5`);
      if (!NOTIF_WEB.dernier){ NOTIF_WEB.dernier = l.length ? l[0].id : -1; return; }
      l.filter(x => x.id > NOTIF_WEB.dernier).reverse().forEach(x => {
        const n = new Notification(x.titre, { body: x.texte, icon: 'icone-192.png', badge: 'icone-192.png', tag: 'st' + x.id });
        n.onclick = () => { window.focus(); n.close(); if (typeof actualiserDonnees === 'function') actualiserDonnees(); };
      });
      if (l.length) NOTIF_WEB.dernier = Math.max(NOTIF_WEB.dernier, l[0].id);
    } catch(e){}
  };
  await lire();
  NOTIF_WEB.minuterie = setInterval(lire, 60000);
  if (demander) toast('Notifications activées sur cet ordinateur');
}
function blocNotifsWeb(){
  if (!notifsWebPossibles() || window.innerWidth < 760) return '';
  if (Notification.permission === 'granted') return `<p class="version-app">${PIC('activite')} Notifications activées sur cet ordinateur (onglet ouvert)</p>`;
  if (Notification.permission === 'denied') return `<p class="version-app">Notifications bloquées par le navigateur : autorisez-les dans les réglages du site (cadenas à gauche de l’adresse).</p>`;
  return `<button class="bt-notif" onclick="activerNotifsWeb(true)">${PIC('activite')}<span><b>Activer les notifications sur cet ordinateur</b><small>Une alerte Windows à chaque nouveauté, tant que le site reste ouvert</small></span></button>`;
}

async function activerNotifs(){
  if (DEMO) return;
  // le client signale sa connexion (l'architecte en est prévenu ; au plus une fois par 30 min côté serveur)
  if (S.role === 'client') req('/rest/v1/rpc/noter_connexion', { method:'POST', body:{} }).catch(() => {});
  if (!window.Android) activerNotifsWeb(false);
  if (!window.Android || !Android.notifications) return;
  setTimeout(() => { if (window.verifierCgu) verifierCgu(); }, 1200);   // 1.18.8 : conditions d'utilisation (clients), plus de fenêtre automatique
  try {
    const archi = S.role === 'architecte';
    const moi = await req('/rest/v1/profils?select=jeton_notif&id=eq.' + session.uid);
    const der = await req(archi ? '/rest/v1/activites?select=id&order=id.desc&limit=1' : '/rest/v1/evenements?select=id&order=id.desc&limit=1');
    if (moi.length && moi[0].jeton_notif)
      Android.notifications(JSON.stringify({ url: BASE, cle: C.cle, jeton: moi[0].jeton_notif, dernier: der.length ? der[0].id : 0,
        rpc: archi ? 'activites_architecte' : 'mes_evenements' }));
  } catch(e){ console.warn('notifications', e); }
}
/* 1.18.5 : notifications rapides (~2 min au lieu de 15) : Android doit laisser l'appli vérifier en arrière-plan */
const fondAFaire = () => !!(window.Android && Android.fondLibre && !Android.fondLibre());
function proposerNotifsRapides(force){
  // 1.18.7 : proposée après chaque installation ou mise à jour (tant que ce n'est pas fait) ; « Oui » lance directement la demande d'Android
  if (!fondAFaire() || (!force && LS.get('st_fond_vu') === VERSION_APP.code)) return;
  if (!force && document.querySelector('#modal.on')){ setTimeout(() => proposerNotifsRapides(false), 4000); return; }
  LS.set('st_fond_vu', VERSION_APP.code);
  fenetre('Activer les notifications rapides ?', `<div class="nr-ic">${PIC('activite')}</div>
    <p style="font-size:14.5px;line-height:1.55;text-align:center">Recevez les nouveautés de vos projets <b>en 2 minutes environ</b>, même téléphone en veille.</p>
    <p class="dim" style="margin-top:8px;text-align:center;font-size:12.5px">Touchez <b>Oui</b>, puis <b>Autoriser</b> dans la fenêtre d’Android. La batterie n’est presque pas touchée.</p>`,
    [{ t: 'Oui', f: () => { Android.autoriserFond(); setTimeout(() => { if (!fondAFaire()) toast('Notifications rapides activées'); }, 4000); } }, { t: 'Plus tard', c: 'ghost' }]);
}
const ligneNotifsRapides = () => window.blocExperience ? blocExperience() : '';   // 1.18.8 : réglage avec avantages / inconvénients (cgu.js)
async function seConnecter(){
  const id = $('#c-id').value.trim(), mdp = $('#c-mdp').value;
  if (!id || !mdp){ $('#c-err').textContent = 'Renseignez l’identifiant et le mot de passe.'; return; }
  try {
    attente(true); $('#c-err').textContent = '';
    garderSession(await req('/auth/v1/token?grant_type=password', { method:'POST', auth:false, body: { email: versEmail(id), password: mdp } }));
    LS.set('st_ident', id);
    await charger(); render(); activerNotifs();
  } catch(e){ $('#c-err').textContent = e.message; }
  finally { attente(false); }
}
function deconnexion(silence){
  if (!DEMO && session && !silence) fetch(BASE + '/auth/v1/logout', { method:'POST', headers: { apikey: C.cle, Authorization: 'Bearer ' + session.access_token } }).catch(() => {});
  if (window.Android && Android.notifications) try { Android.notifications(''); } catch(e){}
  session = null; LS.del('st_session'); S = { role: null, moi: null, projets: [], sel: null, pret: false };
  if (DEMO){ S.role = 'architecte'; S.projets = demo(); }
  render();
}

/* ---------- Client ---------- */
function rClient(){ return rClientV2(); }   // 1.18 : nouvel espace client (client.js) ; ancienne version : sauvegardes/avant_1.18_2026-12-04
function aller(id, b){
  document.querySelectorAll('.nav button').forEach(x => x.classList.remove('on')); b.classList.add('on');
  const el = document.getElementById(id);
  window.scrollTo({ top: id === 'accueil' ? 0 : el.getBoundingClientRect().top + scrollY - 14, behavior: 'smooth' });
}

/* ---------- Architecte ---------- */
function rArchi(){
  if (window.rArchiMobile) return estMobile() ? rArchiMobile() : rArchiBureau();   // archi_mobile.js : téléphone (pages + barre du bas) / ordinateur (colonne + onglets)
  const p = P();
  const gT = S.projets.reduce((a, x) => a + tot(x), 0), gP = S.projets.reduce((a, x) => a + paye(x), 0);
  const aside = `<aside>
    <div class="marque">${tuile(40)}<div style="flex:1"><b>Smart Tribu</b><span class="muted">Espace architecte</span></div><button class="mini" title="Changer mon mot de passe" onclick="changerMdp()">${I.key}</button><button class="mini" title="Se déconnecter" onclick="deconnexion()">${I.out}</button></div>
    <div class="card hero tot"><div class="k">Reste à encaisser · ${S.projets.length} projet(s)</div><div class="v num">${F(gT - gP)}</div><div class="muted">Encaissé : ${F(gP)}</div></div>
    <button class="pj ${S.vueArchi === 'activite' ? 'on' : ''}" style="display:flex;align-items:center;gap:10px" onclick="ouvrirActivite()">${PIC('activite')}<span class="n" style="flex:1">Activité des clients</span>${nonLues() ? `<span class="pastille-act">${nonLues()}</span>` : ''}</button>
    ${rJauges()}
    ${S.projets.map(x => `<button class="pj ${p && x.id === p.id ? 'on' : ''}" onclick="choisir('${x.id}')"><div class="n">${esc(x.nom)}</div><div class="dim">${esc(x.client.nom)}${x.lieu ? ' · ' + esc(x.lieu) : ''}</div>${pile(x)}<div class="dim" style="display:flex;justify-content:space-between;gap:8px;margin-top:6px"><span>${av(x)} % fait</span><span class="num">${F(paye(x))} / ${F(tot(x))}</span></div></button>`).join('')}
    <button class="bt large shine" style="margin-top:10px" onclick="nouveauProjet()">+ Nouveau projet</button>
  </aside>`;
  if (S.vueArchi === 'activite') return `<div class="archi">${aside}${rActivite()}</div>`;
  if (!p) return `<div class="archi">${aside}<main><div class="card vide">Aucun projet pour l’instant.<br>Créez le premier avec « + Nouveau projet ».</div></main></div>`;
  const T = tot(p), Pa = paye(p);
  return `<div class="archi">${aside}<main class="view">
  <div class="entete"><div><span class="badge"><i></i>PROJET</span><h1 class="grad">${esc(p.nom)} <button class="mini" style="display:inline-grid" title="Modifier le projet" onclick="editerProjet()">${I.edit}</button></h1><div class="muted">${esc([p.client.nom, p.lieu, p.programme].filter(Boolean).join(' · '))}</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${DEMO ? `<button class="bt ghost" onclick="vue('client')">Voir comme le client</button>` : ''}<button class="bt rev" onclick="ouvrirLien(waLien('${p.client.tel}','Bonjour, du nouveau sur votre projet ${esc(p.nom).replace(/&#39;/g, '’')} : connectez-vous à votre espace Smart Tribu.'))">${I.wa} Prévenir le client</button></div></div>
  <div class="kpis">
    <div class="kpi"><span class="muted">Honoraires</span><b class="num">${F(T)}</b></div>
    <div class="kpi"><span class="muted">Encaissé</span><b class="num" style="color:var(--rev)">${F(Pa)}</b></div>
    <div class="kpi"><span class="muted">Reste dû</span><b class="num" style="color:var(--epa)">${F(T - Pa)}</b></div>
    <div class="kpi"><span class="muted">Avancement</span><b class="num" style="color:var(--cream)">${av(p)} %</b></div>
  </div>
  ${rActiviteProjet(p)}
  <div class="card"><h3>Échéances <small>« Marquer payé » débloque les documents liés</small></h3>
    ${p.echeances.map(e => { const nd = p.docs.filter(d => d.e === e.id).length; return `<div class="ligne"><div class="grow"><div class="titre">${esc(e.lib)} <button class="mini" style="display:inline-grid;vertical-align:-3px" title="Modifier" onclick="editerEcheance('${e.id}')">${I.edit}</button></div><div class="dim">${e.paye ? 'Payé le ' + D(e.paye) + (e.mode ? ' · ' + esc(e.mode) : '') : 'Prévu ' + (e.date ? 'le ' + D(e.date) : ': à définir')}${nd ? ' · ' + nd + ' document(s) lié(s)' : ''}</div></div><div class="montant" style="font-weight:600">${F(e.montant)}</div>
      ${e.paye ? `<span class="chip ok">${I.ok} Payé</span>${(DEMO || S.recusOk) ? `<button class="bt ghost petit bt-recu ${e.recu ? 'fait' : ''}" onclick="menuRecu('${e.id}')">${e.recu ? I.pdf + ' ' + esc(e.recu.numero) : '＋ Reçu'}</button>` : ''}<button class="bt ghost petit" onclick="annuler('${e.id}')">Annuler</button>`
        : `<button class="bt rev petit" onclick="amChoisirMode('${e.id}')">Marquer payé</button>`}</div>`; }).join('')}
    <button class="bt ghost petit" style="margin-top:10px" onclick="editerEcheance()">+ Ajouter une échéance</button>
  </div>
  <div class="deux"><div>
    <div class="card"><h3>Phases <small>visibles par le client</small></h3>
      ${p.phases.map(f => `<div class="ligne"><div class="grow" style="font-size:13.5px">${esc(f.n)}</div><input type="range" min="0" max="100" step="10" value="${f.av}" oninput="this.nextElementSibling.textContent=this.value+' %'" onchange="avancement('${f.id}',+this.value)"><span class="montant" style="width:44px;text-align:right;font-weight:600">${f.av} %</span></div>`).join('')}
    </div>
    <div class="card"><h3>Accès du client</h3>
      <div class="ligne"><div class="grow"><div class="dim">${esc(p.client.nom)} · identifiant</div><b class="num">${esc(telAff(p.client.tel))}</b></div><button class="bt ghost petit" onclick="modifierClient()">${I.edit} Modifier</button></div>
      <div class="ligne"><div class="grow"><div class="dim">Mot de passe</div>choisi par le client</div><button class="bt ghost petit" onclick="reinitialiser()">Nouveau mot de passe</button></div>
    </div>
  </div><div>
    <div class="card"><h3>Documents <small>${p.docs.filter(d => libre(p, d)).length}/${p.docs.length} visibles par le client</small></h3>
      ${p.docs.map(d => { const ok = libre(p, d); return `<div class="ligne doc ${ok ? 'libre' : 'ferme'}"><div class="icone">${ok ? I.pdf : I.lock}</div><div class="grow"><div class="titre" style="display:flex;gap:6px;align-items:center"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.t)}</span><button class="bt-lire" title="Lire le PDF" onclick="lireDocArchi('${d.id}', event)">${OEIL} Lire</button><button class="mini" title="Supprimer" onclick="supprimerDoc('${d.id}')">${I.del}</button></div><select style="margin-top:6px;max-width:100%" onchange="lierDoc('${d.id}',this.value)"><option value="">Libre (toujours visible)</option>${p.echeances.map(e => `<option value="${e.id}" ${d.e === e.id ? 'selected' : ''}>Après : ${esc(e.lib)}</option>`).join('')}</select></div>${ok ? '<span class="chip ok">Visible</span>' : '<span class="chip lock">Verrouillé</span>'}</div>`; }).join('') || '<p class="dim">Aucun document.</p>'}
      <label class="bt ghost large" style="margin-top:12px;cursor:pointer">+ Déposer des PDF<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
    </div>
    <div class="card"><h3>Nouvelles pour le client</h3>
      <textarea id="actu" placeholder="Ex. : Les plans de l’APD sont prêts, réunion le…"></textarea>
      <div style="text-align:right;margin-top:8px"><button class="bt petit" onclick="publier()">Publier</button></div>
      ${p.actus.map(n => `<div class="actu" style="margin-top:12px;display:flex;gap:6px"><div style="flex:1"><div class="dim">${D(n.d)}</div>${esc(n.t).replace(/\n/g, '<br>')}</div><button class="mini" title="Supprimer" onclick="supprimerActu('${n.id}')">${I.del}</button></div>`).join('')}
    </div>
  </div></div>
  <div class="card danger"><h3>Zone sensible</h3><div class="ligne"><div class="grow"><div class="titre">Supprimer ce projet</div><div class="dim">Phases, échéances, PDF et nouvelles seront effacés. Le compte du client est conservé.</div></div><button class="bt petit supp" onclick="supprimerProjet()">${I.del} Supprimer</button></div></div>
  ${zoneSuppressionCompte(p.client)}
  </main></div>`;
}
/* Jauges de l'offre gratuite Supabase : 1 Go de PDF stockés (total), 5 Go de téléchargements par mois */
const volume = o => o >= 1073741824 ? (o / 1073741824).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + ' Go'
  : o >= 1048576 ? (o / 1048576).toFixed(o < 10485760 ? 1 : 0).replace('.', ',') + ' Mo' : Math.max(o ? 1 : 0, Math.round(o / 1024)) + ' Ko';
/* ---------- Quota de stockage par projet (100 Mo par défaut, ajustable) dans les 10 Go gratuits de R2 ---------- */
const MO = 1048576, R2_GO = 10;
const octetsDoc = d => d.octets || (parseFloat(String(d.taille || '').replace(',', '.')) || 0) * MO;   // démo : « 9,8 Mo »
const octetsProjet = p => p.docs.reduce((s, d) => s + octetsDoc(d), 0);
const quotaMo = p => p.quota || 100;
const alloueMo = (sauf) => S.projets.filter(x => x !== sauf).reduce((s, x) => s + quotaMo(x), 0);
function jaugeProjet(p, bouton){
  const u = octetsProjet(p), q = quotaMo(p) * MO;
  return `<div class="card am-quota">${jauge('Stockage du projet', u, q, `${volume(Math.max(0, q - u))} libres · ${p.docs.length} PDF`)}${bouton === false ? '' : `<button class="lien" onclick="ajusterQuota('${p.id}')">Ajuster le quota</button>`}</div>`;
}
function jaugeR2(){
  const u = S.jauges && S.jauges.stockage_r2 !== undefined ? +S.jauges.stockage_r2 : S.projets.reduce((s, p) => s + octetsProjet(p), 0);
  const al = alloueMo();
  return `<div class="card am-quota am-r2" onclick="amCompte && amCompte()">${jauge('Cloudflare R2 · stockage total', u, R2_GO * 1024 * MO, `Alloué aux projets : ${volume(al * MO)} sur ${R2_GO} Go · ${S.projets.length} projet(s)`)}</div>`;
}
async function ajusterQuota(id){
  const p = S.projets.find(x => x.id === id); if (!p) return;
  const u = octetsProjet(p), libre = R2_GO * 1024 - alloueMo(p);
  const v = await formulaire('Quota de « ' + esc(p.nom) + ' »', [{ k:'q', l:'Quota en Mo (100 Mo par défaut)', type:'number', v: quotaMo(p) }], 'Enregistrer',
    `Utilisé : ${volume(u)}. Encore disponible pour ce projet dans les ${R2_GO} Go : ${volume(libre * MO)}.`);
  if (!v) return;
  const q = Math.round(+v.q);
  if (!(q >= 1)){ toast('Indiquez un nombre de Mo'); return; }
  if (q * MO < u){ toast('Le projet utilise déjà ' + volume(u) + ' : quota trop petit'); return; }
  if (q > libre){ toast('Il ne reste que ' + volume(libre * MO) + ' à répartir sur les ' + R2_GO + ' Go'); return; }
  agir(() => { p.quota = q; }, () => patch('projets', p.id, { quota_mo: q }), 'Quota : ' + q + ' Mo');
}
function jauge(titre, val, max, note){
  const pc = Math.min(100, val / max * 100), coul = pc > 90 ? 'var(--dep)' : pc > 70 ? 'var(--epa)' : 'var(--rev)';
  return `<div class="jauge"><div class="jt"><span>${titre}</span><b class="num">${volume(val)} / ${volume(max)}</b></div>
    <div class="stack"><i style="width:${Math.max(pc, val ? 1.5 : 0)}%;background:${coul}"></i></div>${note ? `<div class="dim" style="margin-top:4px">${note}</div>` : ''}</div>`;
}
function rJauges(){
  const j = S.jauges; if (!j) return '';
  const mois = new Date().toLocaleDateString('fr-FR', { month:'long' });
  if (j.stockage_r2 === undefined)                     // serveur d'avant R2
    return `<div class="card jauges"><h3>Offre gratuite <small>Supabase</small></h3>
    ${jauge('Stockage des PDF', +j.stockage, 1073741824, 'Total rangé sur le serveur')}
    ${jauge('Téléchargements · ' + mois, +j.telecharge_mois, 5 * 1073741824, `Estimation : ${j.nb_mois} ouverture(s) de PDF ce mois`)}</div>`;
  return `<div class="card jauges"><h3>Stockage des PDF <small>offres gratuites</small></h3>
    ${jauge('Cloudflare R2', +j.stockage_r2, 10 * 1073741824, `${j.nb_r2} PDF · alloué aux projets : ${volume(alloueMo() * MO)} · téléchargements illimités`)}
    ${+j.stockage ? jauge('Supabase (anciens PDF)', +j.stockage, 1073741824, 'Dossier d’avant R2 : copies de sauvegarde') : ''}</div>`;
}
/* l'architecte peut ouvrir tous les PDF (règle « documents architecte ») */
const ouvrirDocArchi = lireDocArchi;   // 1.16 : lecture architecte, non comptée chez le client

/* ---------- démo ---------- */
let vueDemo = QS.get('vue') || 'archi';
function vue(v){ vueDemo = v; render(); }
function demo(){
  const ph = a => a.map((x, i) => ({ id: 'f' + Math.random(), n: PHASES[i], av: x }));
  return [
   { id:'p1', nom:'Villa R+1', lieu:'Kotto, Douala', programme:'Maison individuelle R+1 · 280 m²', client:{ id:'c1', nom:'M. & Mme Ebongue', tel:'237699000001' }, phases: ph([100,100,60,0,0,0]),
     echeances:[{id:'e1',lib:'Acompte à la signature',montant:1300000,date:'2026-09-02',paye:'2026-09-03',mode:'Orange Money'},{id:'e2',lib:'Remise de l’esquisse',montant:975000,date:'2026-09-30',paye:'2026-10-01',mode:'Virement'},{id:'e3',lib:'Remise de l’APS',montant:650000,date:'2026-11-01',paye:'2026-11-04',mode:'MTN MoMo'},{id:'e4',lib:'Remise de l’APD',montant:1300000,date:'2026-12-15',paye:null,mode:''},{id:'e5',lib:'Dossier de permis de construire',montant:975000,date:'2027-01-20',paye:null,mode:''},{id:'e6',lib:'Remise du DCE',montant:650000,date:'2027-03-01',paye:null,mode:''},{id:'e7',lib:'Suivi de chantier (solde)',montant:650000,date:'',paye:null,mode:''}],
     docs:[{id:'d1',t:'Contrat d’architecte signé',e:'',taille:'0,4 Mo',le:'2026-09-03'},{id:'d2',t:'Esquisse – plans et volumes',e:'e2',taille:'6,1 Mo',le:'2026-10-01'},{id:'d3',t:'APS – plans, coupes, façades',e:'e3',taille:'8,7 Mo',le:'2026-11-04',v:3,av:true,val:{dec:'approuve',com:'',le:'2026-11-04T16:20:00'}},{id:'d8',t:'Plans APD',e:'',taille:'9,1 Mo',le:'2026-11-10',serie:'sAPD',v:1,av:true,val:{dec:'modifs',com:'Agrandir le salon, et l’escalier gêne la vue sur le jardin.',le:'2026-11-15T18:05:00'}},{id:'d9',t:'Plans APD',e:'',taille:'9,8 Mo',le:'2026-11-28',serie:'sAPD',v:2,av:true,ch:'Salon agrandi de 1,20 m comme demandé, escalier déplacé côté jardin.',val:null},{id:'d4',t:'APS – perspectives 3D',e:'e3',taille:'12,3 Mo'},{id:'d5',t:'APD – plans cotés 1/50',e:'e4',taille:'9,8 Mo'},{id:'d6',t:'APD – notice descriptive',e:'e4',taille:'1,2 Mo'},{id:'d7',t:'Dossier de permis de construire',e:'e5',taille:'—'}],
     reunions:[{id:'r1',projet_id:'p1',objet:'Revue des plans APD',lieu:'meet',creneaux:'',debut:'2026-12-10T09:00:00Z',duree_min:45,lien:'https://meet.google.com/abc-defg-hij',statut:'confirmee',demande_par_client:false},{id:'r2',projet_id:'p1',objet:'Choix des finitions de la cuisine',lieu:'meet',creneaux:'lundi 15 au matin, mardi 16 vers 14 h',debut:null,duree_min:45,lien:'',statut:'demandee',demande_par_client:true}],
     actus:[{id:'a1',d:'2026-11-26',t:'Les plans cotés de l’APD sont en cours. Je vous propose une réunion de validation le 10 décembre à l’agence.'},{id:'a2',d:'2026-11-04',t:'Paiement de l’APS bien reçu, merci. Les plans et les perspectives 3D sont disponibles.'}] },
   { id:'p2', nom:'Immeuble R+3', lieu:'Bonabéri, Douala', programme:'Logements et commerces · 1 150 m²', client:{ id:'c2', nom:'SCI Les Palmiers', tel:'237677000002' }, phases: ph([100,100,100,100,40,0]),
     echeances:[{id:'g1',lib:'Acompte',montant:3600000,date:'2026-03-01',paye:'2026-03-02',mode:'Virement'},{id:'g2',lib:'APS + APD',montant:5400000,date:'2026-06-01',paye:'2026-06-10',mode:'Virement'},{id:'g3',lib:'Permis de construire',montant:3600000,date:'2026-09-01',paye:'2026-09-15',mode:'Virement'},{id:'g4',lib:'DCE',montant:2700000,date:'2026-12-10',paye:null,mode:''},{id:'g5',lib:'Suivi de chantier',montant:2700000,date:'',paye:null,mode:''}],
     docs:[{id:'h1',t:'Permis de construire – dossier complet',e:'g3',taille:'24 Mo'},{id:'h2',t:'DCE – CCTP et plans',e:'g4',taille:'—'}], actus:[] }
  ];
}

/* ---------- rendu ---------- */
function render(){
  const app = $('#app');
  $('#demo').innerHTML = DEMO ? `<div class="demo"><b>DÉMO</b> Voir comme : <button class="${vueDemo === 'archi' ? 'on' : ''}" onclick="vue('archi')">Architecte</button><button class="${vueDemo === 'client' ? 'on' : ''}" onclick="vue('client')">Client</button><button onclick="LS.del('st_demo');S.projets=demo();render()">Réinitialiser</button><button onclick="intro(true)">Rejouer l’animation</button></div>` : '';
  if (DEMO){ app.innerHTML = vueDemo === 'client' ? rClient() : rArchi(); return; }
  if (!session) app.innerHTML = rConnexion();
  else if (!S.pret) app.innerHTML = '<div class="client cv-squelette" aria-label="Chargement…"><div class="hdr"><i class="sk" style="width:40px;height:40px;border-radius:10px"></i><i class="sk" style="width:55%;height:22px"></i></div>' + '<div class="card"><i class="sk" style="width:60%"></i><i class="sk"></i><i class="sk" style="width:80%"></i></div>'.repeat(3) + '</div>';   // 1.18 : blocs gris qui brillent
  else app.innerHTML = S.role === 'architecte' ? rArchi() : rClient();
}

/* ---------- Mises à jour : version de CETTE copie de l'appli (lue aussi par construire_apk.ps1 et publier_web.ps1) ---------- */
const VERSION_APP = { nom: '1.20.2', code: 47 };
const URL_SITE = 'https://projets.smarttribu.com/';
async function verifierMiseAJour(){
  if (DEMO && !QS.has('testmaj')) return;
  let v; try { v = await (await fetch(URL_SITE + 'version.json?t=' + Date.now(), { cache: 'no-store' })).json(); } catch(e){ return; }
  const localCode = +(QS.get('testmaj') || VERSION_APP.code);       // ?testmaj=5 : simule une ancienne version
  if (!v || !(v.code > localCode)) return;
  if (window.Android || QS.has('testmaj')){                          // APK : proposer le téléchargement
    const plusTard = LS.get('st_maj_plustard') || {};
    if (plusTard[v.code] > Date.now() && !QS.has('testmaj')) return;
    // nouveautés selon le profil : on attend la connexion (2 min au plus) pour ne pas montrer au client celles de l'architecte
    for (let i = 0; i < 40 && !DEMO && !S.role; i++) await new Promise(r => setTimeout(r, 3000));
    const ouvrir = () => fenetreMaj(v, plusTard);
    if ($('#modal').classList.contains('on')) setTimeout(ouvrir, 6000); else ouvrir();
  } else if (/github\.io$|^projets\.smarttribu\.com$/.test(location.hostname)){                 // web : recharger une fois la page à jour (cache du navigateur)
    if (sessionStorage.getItem('st_maj_web') === String(v.code)) return;
    sessionStorage.setItem('st_maj_web', String(v.code));
    location.replace(location.pathname + '?maj=' + v.code);
  }
}
/* fenêtre « Mise à jour disponible » (aussi ouverte depuis Mises à jour › Mettre à jour, maj.js) */
function fenetreMaj(v, plusTard){
    plusTard = plusTard || {};
    const archi = DEMO ? vueDemo !== 'client' : S.role === 'architecte';
    const liste = archi ? (v.nouveautes_architecte || v.nouveautes) : (v.nouveautes_client || v.nouveautes);
    const nouv = (liste || []).map(n => `<li>${esc(n)}</li>`).join('');
    const urlApk = URL_SITE + (v.apk || 'SmartTribuProjets.apk') + '?v=' + v.code;
    const dansAppli = !!(window.Android && Android.majTelecharger);      // APK 1.11 et plus : sans passer par le navigateur
    fenetre('Mise à jour disponible',
      `<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">${tuile(46)}<div><b style="font-size:16px">Smart Tribu Projets ${esc(v.nom)}</b><div class="dim">Vous avez la version ${esc(VERSION_APP.nom)}</div></div></div>
       ${nouv ? `<div class="dim" style="margin-bottom:4px">Nouveautés :</div><ul class="liste-maj">${nouv}</ul>` : ''}
       <div id="maj-etat"><p class="dim" style="margin-top:10px">${dansAppli ? 'La mise à jour se télécharge ici, puis Android vous demande de confirmer : vos données sont conservées.' : 'Le fichier se télécharge, puis ouvrez-le pour installer : vos données sont conservées.'}</p>${AIDE_PLAY_PROTECT}</div>`,
      [{ t: 'Plus tard', c: 'ghost', f: () => { plusTard[v.code] = Date.now() + 864e5; LS.set('st_maj_plustard', plusTard); } },
       { t: I.dl + (dansAppli ? ' Mettre à jour' : ' Télécharger la mise à jour'), garder: dansAppli, f: () => dansAppli ? majDansAppli(urlApk) : ouvrirLien(urlApk) }]);
}

/* Mise à jour dans l'appli (APK 1.11+) : téléchargement avec barre de progression, puis installateur Android (un toucher) */
function majDansAppli(url){
  const e = $('#maj-etat'); if (!e) return;
  let r; try { r = Android.majTelecharger(url); } catch(x){ r = 'erreur'; }
  if (r === 'autorisation'){
    e.innerHTML = `<div class="maj-info">Une seule fois : Android ouvre un réglage. Activez <b>« Autoriser cette source »</b> pour Smart Tribu Projets, revenez ici, puis touchez à nouveau <b>Mettre à jour</b>.</div>`;
    return;
  }
  if (r !== 'ok'){ ouvrirLien(url); return; }
  document.querySelectorAll('#modal .actions button').forEach(b => b.disabled = true);
  majProgres(0, '');
}
window.majProgres = function(pct, msg){
  const e = $('#maj-etat'); if (!e) return;
  const bt = document.querySelectorAll('#modal .actions button');
  if (pct === -1 || pct === -2){
    bt.forEach(b => b.disabled = false);
    e.innerHTML = `<div class="maj-info ${pct === -1 ? 'err' : ''}">${pct === -2 ? 'Mise à jour annulée. Vous pourrez la faire plus tard.' : 'La mise à jour n’a pas pu se faire' + (msg ? ' (' + esc(msg) + ')' : '') + '.'}</div>`;
    return;
  }
  e.innerHTML = `<div class="maj-barre"><i style="width:${Math.max(3, pct)}%"></i></div>
    <div class="dim" style="margin-top:6px;text-align:center">${pct >= 100 ? 'Téléchargé. Touchez <b>Mettre à jour</b> dans la fenêtre d’Android. L’appli se fermera, puis une notification vous permettra de la rouvrir.' : 'Téléchargement… ' + pct + ' %'}</div>`;
};

/* Vérifier au démarrage ET à chaque retour dans l'appli : Android reprend souvent l'appli restée en mémoire sans la recharger.
   Au plus une fois toutes les 10 min ; pas de 2e fenêtre si celle de la mise à jour est déjà ouverte. */
let dernierControleMaj = 0;
function controleMaj(){
  if (Date.now() - dernierControleMaj < 6e5) return;
  if ($('#modal').classList.contains('on') && /Mise à jour disponible/.test($('#modal').textContent)) return;
  dernierControleMaj = Date.now(); verifierMiseAJour();
}
window.auRetour = controleMaj;                                        // appelé par MainActivity.onResume (APK à partir de la 1.9.3)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') controleMaj(); });

/* ---------- Version web : proposer l'application Android (pas dans l'APK lui-même) ---------- */
/* ---------- Version de l'appli + bouton permanent « Télécharger l'application Android » (version web) ---------- */
const SUR_WEB = () => !window.Android && location.hostname !== 'appli.smarttribu.local';
const ANDROID_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 0 0 3 0V19h2v3.5a1.5 1.5 0 0 0 3 0V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8A1.5 1.5 0 0 0 2 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 3.5 8zm17 0A1.5 1.5 0 0 0 19 9.5v7a1.5 1.5 0 0 0 3 0v-7A1.5 1.5 0 0 0 20.5 8zM15.53 2.16l1.3-1.3a.5.5 0 0 0-.71-.71l-1.48 1.48A5.9 5.9 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15a.5.5 0 0 0-.71.71l1.31 1.31A5.97 5.97 0 0 0 6 7h12a5.97 5.97 0 0 0-2.47-4.84zM10 5H9V4h1v1zm5 0h-1V4h1v1z"/></svg>';
// ouvert depuis le programme Windows (SmartTribuProjets.exe) : pas de bouton de téléchargement
if (QS.has('pc')) try { sessionStorage.setItem('st_pc', '1'); } catch(e){}
const EN_APPLI_PC = () => { try { return QS.has('pc') || sessionStorage.getItem('st_pc') === '1'; } catch(e){ return QS.has('pc'); } };
const SUR_WINDOWS = () => /Windows/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent);
const WIN_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3 5.1 10.4 4v7.2H3zM11.4 3.9 21 2.5v8.7h-9.6zM3 12.2h7.4v7.2L3 18.3zM11.4 12.2H21v8.7l-9.6-1.4z"/></svg>';
function blocApk(){
  if (!SUR_WEB() || EN_APPLI_PC()) return '';
  const win = SUR_WINDOWS() ? `<a class="bt-apk bt-win" href="SmartTribuProjets.exe?v=${VERSION_APP.code}" download="SmartTribuProjets.exe"><span class="ic">${WIN_SVG}</span><span class="grow"><b>Télécharger pour Windows</b><small>Smart Tribu Projets dans sa propre fenêtre, sur votre ordinateur</small></span>${I.dl}</a>` : '';
  return win + `<a class="bt-apk" href="SmartTribuProjets.apk?v=${VERSION_APP.code}" download="SmartTribuProjets.apk"><span class="ic">${ANDROID_SVG}</span><span class="grow"><b>Télécharger l’application Android</b><small>Version ${esc(VERSION_APP.nom)} · à installer sur votre téléphone</small></span>${I.dl}</a>`;
}
const ligneVersion = () => `<p class="version-app">Smart Tribu Projets · version ${esc(VERSION_APP.nom)}${window.Android ? ' · application Android' : ' · version web'}</p>`;
// 1.18.3 : l'appli n'est pas sur le Play Store, Google Play Protect peut la bloquer à l'installation : expliquer comment passer outre
const AIDE_PLAY_PROTECT = `<details class="aide-pp"><summary>Google affiche « Appli dangereuse bloquée » ?</summary>
  <p>C’est normal : l’application ne vient pas du Play Store, Google ne la connaît pas encore. Elle est sûre et vos données ne sont pas touchées.</p>
  <ol><li>Sur le message de <b>Google Play Protect</b>, touchez <b>« Plus de détails »</b>.</li><li>Touchez <b>« Installer quand même »</b>.</li><li>L’installation se termine normalement.</li></ol></details>`;
function proposerApk(){
  // pas de proposition dans l'APK ni dans l'appli Windows (?pc=1) : seulement sur la version web
  if (window.Android || QS.has('sansapk') || location.hostname === 'appli.smarttribu.local' || EN_APPLI_PC()) return;
  if ((LS.get('st_apk_plustard') || 0) > Date.now()) return;
  setTimeout(() => {
    if ($('#modal').classList.contains('on')) return;
    const m = $('#modal');
    m.innerHTML = `<div class="card apk"><div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">${tuile(52)}<div><span class="badge"><i></i>ANDROID</span><h3 style="margin:6px 0 0">Application mobile</h3></div></div>
      <p style="font-size:14px;line-height:1.5">Installez <b>Smart Tribu Projets</b> sur votre téléphone <b>Android</b> : ouverture rapide, plans et documents, paiement Orange Money.</p>
      <a class="bt large shine" style="margin-top:14px;text-decoration:none" href="SmartTribuProjets.apk" download="SmartTribuProjets.apk" onclick="LS.set('st_apk_plustard', Date.now() + 30*864e5);setTimeout(fermer, 400)">${I.dl} Télécharger la version Android</a>
      <p class="dim" style="margin-top:10px">Après le téléchargement, ouvrez le fichier et autorisez l’installation si le téléphone le demande. Sur iPhone ou ordinateur, continuez simplement ici.</p>${AIDE_PLAY_PROTECT}
      <div class="actions"><button class="bt ghost" onclick="LS.set('st_apk_plustard', Date.now() + 7*864e5);fermer()">Plus tard</button></div></div>`;
    m.classList.add('on');
  }, document.getElementById('intro') ? 4900 : 400);
}

// 1.15.1 : dans l'appli Android, le contenu reste sous la barre d'état (heure, batterie) ; seul le fond passe dessous.
// L'appli donne les hauteurs (Android.marges) ; si elle est trop ancienne ou n'a rien donné, on garde une marge sûre.
function margesAndroid(){
  if (!window.Android) return;
  const r = document.documentElement.style;
  let h = parseFloat(r.getPropertyValue('--haut')) || 0, b = NaN;
  try { if (Android.marges){ const m = String(Android.marges()).split(',').map(Number); if (m[0] >= 1) h = m[0]; b = m[1]; } } catch(e){}
  if (h < 1) h = 30;
  r.setProperty('--haut', h + 'px');
  if (!isNaN(b)) r.setProperty('--bas', b + 'px');
}
margesAndroid(); addEventListener('resize', margesAndroid); setTimeout(margesAndroid, 800);

// 1.15 : lancé après la lecture de tout le fichier (les constantes ajoutées plus bas sont alors prêtes)
queueMicrotask(async function demarrer(){
  if (QS.get('verif') && window.ecranVerif){ ecranVerif(QS.get('verif')); return; }   // v1.17 : QR d'un reçu
  intro();
  proposerApk();
  setTimeout(controleMaj, document.getElementById('intro') ? 4600 : 800);
  if (DEMO){ S.role = 'architecte'; S.projets = LS.get('st_demo') || demo(); S.jauges = { stockage: 41e6, telecharge_mois: 236e6, nb_mois: 31 };
    const il = (j, h, m) => { const d = new Date(); d.setDate(d.getDate() - j); d.setHours(h, m, 0, 0); return d.toISOString(); };
    S.activites = [
      { id: 6, client_id: 'c1', type: 'telechargement', titre: 'M. & Mme Ebongue ont ouvert un PDF', texte: 'APS – plans, coupes, façades (Villa R+1)', cree_le: il(0, 10, 15) },
      { id: 5, client_id: 'c1', type: 'connexion', titre: 'M. & Mme Ebongue se sont connectés', texte: 'Projet : Villa R+1', cree_le: il(0, 10, 12) },
      { id: 4, client_id: 'c2', type: 'telechargement', titre: 'SCI Les Palmiers a ouvert un PDF', texte: 'Permis de construire – dossier complet (Immeuble R+3)', cree_le: il(1, 18, 40) },
      { id: 3, client_id: 'c2', type: 'connexion', titre: 'SCI Les Palmiers s’est connectée', texte: 'Projet : Immeuble R+3', cree_le: il(1, 18, 38) },
      { id: 2, client_id: 'c1', type: 'connexion', titre: 'M. & Mme Ebongue se sont connectés', texte: 'Projet : Villa R+1', cree_le: il(3, 9, 14) } ];
    S.demandes = [{ id: 'd1', client_id: 'c1', type: 'Construction neuve', nom: 'Duplex à Logpom', lieu: 'Logpom, Douala', surface: '400 m²', niveaux: 'R+1', budget: '60 M F', demarrage: 'mars 2027', besoin: '4 chambres, une grande terrasse, garage pour 2 voitures', statut: 'attente', message: '', cree_le: il(0, 9, 12) }];
    render(); if (QS.get('archi') === 'activite') ouvrirActivite();
    const am = QS.get('am'); if (am && window.rArchiMobile){ const [pg, og] = am.split(':'); if (pg === 'projet') amProjet('p1', og); else amAller(pg); }   // ?am=projets|activite|encaissements|clients|projet:apercu… (captures)
    return; }   // ?archi=activite : captures
  render();
  if (session){
    try { await charger(); }
    catch(e){ if (!(window.reprendreHorsLigne && reprendreHorsLigne(e))){ toast(e.message); if (!session) return; } }   // 1.18 : hors connexion
    render(); activerNotifs();
  }
});

/* ---------- 1.15 : petite vibration (Android : retour haptique du système, sans autorisation) ---------- */
function vibrer(fort){
  try { if (window.Android && Android.vibrer) return Android.vibrer(fort ? 1 : 0); if (navigator.vibrate) navigator.vibrate(fort ? 30 : 8); } catch(e){}
}

/* ---------- 1.15.1 : supprimer un compte client (maintenir 10 s : barre qui se remplit comme un téléchargement, puis appuyer dans les 5 s) ---------- */
function zoneSuppressionCompte(c){
  if (!c || !c.id) return '';
  const ps = S.projets.filter(p => p.client && p.client.id === c.id), n = f => ps.reduce((a, p) => a + f(p), 0);
  const nd = n(p => p.docs.length), nm = n(p => (p.actus || []).length), np = n(p => p.echeances.filter(e => e.paye).length), nr = n(p => (p.reunions || []).length);
  const ok = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 9.5 18 20 7"/></svg>';
  const labels = `<span class="lab"><span class="l1">${I.del} Maintenir pour supprimer</span><span class="l2">${I.del} Appuyer pour supprimer · <b class="s">5</b> s</span><span class="l3">${ok} Suppression…</span></span>`;
  return `<div class="card danger zone-compte"><h3 style="color:#fda4af">Supprimer le compte de ${esc(c.nom)}</h3>
    <p class="dim" style="margin:0 0 10px">Seront effacés : son accès, son profil, <b>${ps.length} projet(s)</b>, ${nd} PDF, ${nm} message(s), ${np} paiement(s) et ${nr} réunion(s). Impossible d’annuler.</p>
    <button type="button" class="bt-maintien" data-etat="repos" data-client="${c.id}" data-nom="${esc(c.nom)}"><span class="onde"></span>${labels}<span class="clip"><span class="rempli">${labels}</span><span class="vague">${labels}</span></span></button>
    <div class="aide-maintien">Maintiens le bouton 10 secondes</div></div>`;
}
// 1.16.1 : bouton « maintenir » inspiré du Hold Button de React Bits : le rouge remplit le bouton avec un bord en vague,
// le texte passe en blanc sous le rouge, la lueur grandit. Avancée recalculée à chaque image (fiable sur téléphone).
(function installerMaintien(){
  const DUREE = 10000;
  let b = null, raf = 0, p = 0, minuteur = 0, decompte = 0;
  const poser = (x, e) => { x.dataset.etat = e; x.classList.toggle('charge', e === 'maintien'); x.classList.toggle('arme', e === 'arme'); };
  const aide = (x, t) => { const a = x.nextElementSibling; if (a) a.textContent = t; };
  const mesurer = x => { x.style.setProperty('--w', x.offsetWidth + 'px'); x.style.setProperty('--h', x.offsetHeight + 'px'); };
  function aller(x, vers, duree, courbe, fin){
    cancelAnimationFrame(raf); const de = p, t0 = performance.now();
    const pas = now => { const t = duree > 0 ? Math.min(1, (now - t0) / duree) : 1; p = de + (vers - de) * courbe(t);
      x.style.setProperty('--p', p.toFixed(4)); if (t < 1) raf = requestAnimationFrame(pas); else if (fin) fin(); };
    raf = requestAnimationFrame(pas);
  }
  function vider(x){ clearTimeout(minuteur); clearInterval(decompte); poser(x, 'repos'); aller(x, 0, 260, t => 1 - Math.pow(1 - t, 3)); aide(x, 'Maintiens le bouton 10 secondes'); if (b === x) b = null; }
  function plein(x){
    if (x.dataset.etat !== 'maintien') return;
    clearTimeout(minuteur); cancelAnimationFrame(raf); p = 1; x.style.setProperty('--p', '1');
    poser(x, 'arme'); vibrer(true); aide(x, 'Appuie encore pour supprimer');
    let s = 5; x.querySelectorAll('.s').forEach(e => e.textContent = s);
    decompte = setInterval(() => { if (--s <= 0) vider(x); else x.querySelectorAll('.s').forEach(e => e.textContent = s); }, 1000);
  }
  document.addEventListener('contextmenu', e => { if (e.target.closest('.bt-maintien')) e.preventDefault(); });
  document.addEventListener('pointerdown', e => {
    const x = e.target.closest('.bt-maintien'); if (!x) return;
    if (x.dataset.etat === 'arme'){ clearInterval(decompte); poser(x, 'fait'); vibrer(true); const id = x.dataset.client, nom = x.dataset.nom; setTimeout(() => supprimerCompte(id, nom), 450); setTimeout(() => { if (document.body.contains(x) && x.dataset.etat === 'fait') vider(x); }, 8000); return; }
    if (x.dataset.etat !== 'repos' && x.dataset.etat) return;
    if (b && b !== x) vider(b);
    b = x; p = 0; mesurer(x); try { x.setPointerCapture(e.pointerId); } catch(err){}
    poser(x, 'maintien'); aide(x, 'Continue de maintenir · lâche pour annuler');
    aller(x, 1, DUREE, t => t, () => plein(x)); minuteur = setTimeout(() => plein(x), DUREE + 150);   // filet si l'écran ralentit
  });
  const lacher = () => { if (b && b.dataset.etat === 'maintien') vider(b); };
  document.addEventListener('pointerup', lacher); document.addEventListener('pointercancel', lacher);
  document.addEventListener('visibilitychange', () => { if (document.hidden) lacher(); });
})();
async function supprimerCompte(id, nom){
  const ps = S.projets.filter(p => p.client && p.client.id === id);
  const chemins = ps.flatMap(p => p.docs.map(d => d.chemin)).filter(Boolean);
  attente(true);
  try {
    if (!DEMO){
      if (chemins.length) await effacerPdfs(chemins);
      await req('/rest/v1/rpc/supprimer_client', { method:'POST', body: { p_client: id } });
    }
    S.projets = S.projets.filter(p => !(p.client && p.client.id === id));
    if (S.clients) S.clients = S.clients.filter(c => c.id !== id);
    if (DEMO) LS.set('st_demo', S.projets);
    S.sel = null; LS.del('st_sel');
    if (typeof M !== 'undefined'){ M.page = 'clients'; M.projet = null; }
    render(); window.scrollTo(0, 0);
    toast(`Compte « ${nom} » supprimé · ${ps.length} projet(s) et ${chemins.length} PDF effacés`);
  } catch(e){ toast('Suppression impossible : ' + e.message); }
  finally { attente(false); }
}

/* ---------- 1.15 : clics « ressort » : onde crème depuis le doigt + micro-vibration ---------- */
const CIBLES_ONDE = '.bt,.ligne,.mini,.chip-f,.am-onglets .onglet,.am-actions>*,.card.cliquable';
const CIBLES_VIBRE = CIBLES_ONDE + ',.nav .in>*,.fab,.ib,.lien';
document.addEventListener('pointerdown', e => {
  const v = e.target.closest(CIBLES_VIBRE);
  if (!v || v.disabled || v.closest('#intro,#lecteur') || v.classList.contains('bt-maintien')) return;
  if (e.pointerType === 'touch') vibrer(false);
  const p = e.target.closest(CIBLES_ONDE); if (!p) return;
  const r = p.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2;
  if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
  p.classList.add('a-onde');
  const o = document.createElement('i'); o.className = 'onde';
  o.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${s}px;height:${s}px`;
  p.appendChild(o); setTimeout(() => o.remove(), 650);
}, { passive: true });

/* 1.15 : la pastille crème glisse d'un onglet à l'autre, puis les cartes arrivent l'une après l'autre */
let ongletPrec = null;
function apresRendu(){
  const b = document.querySelector('.am-onglets');
  if (!b || typeof M === 'undefined'){ ongletPrec = null; return; }
  const on = b.querySelector('.onglet.on'); if (!on) return;
  const pa = document.createElement('i'); pa.className = 'pastille'; b.prepend(pa); b.classList.add('pa');
  const pos = el => `left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px`;
  const change = ongletPrec && ongletPrec.projet === M.projet && ongletPrec.onglet !== M.onglet;
  const avant = change && b.querySelector(`.onglet[onclick*="'${ongletPrec.onglet}'"]`);
  if (avant){ pa.style.cssText = pos(avant) + ';transition:none'; void pa.offsetWidth; }
  pa.style.cssText = pos(on);
  if (change && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    let n = b.nextElementSibling, k = 0;
    while (n){ if (n.tagName !== 'NAV'){ n.classList.add('entre1'); n.style.animationDelay = Math.min(k, 4) * 0.045 + 's'; k++; } n = n.nextElementSibling; }
  }
  ongletPrec = { projet: M.projet, onglet: M.onglet };
}
{ const rendreAvant = render; render = function(){ rendreAvant(); try { apresRendu(); } catch(e){} }; }

/* ---------- 1.15 : écrans de découverte (après l'animation, si personne n'est connecté) : 3 rendus, dégradé Smart Tribu, GO → connexion ---------- */
const DECOUVERTE = [   // 1.20.2 : les réalisations Smart Tribu (mêmes rendus que smarttribu.com)
  { img: 'projet_keuko.jpg', pos: 'center 30%', leg: 'Immeuble Keuko · Yaoundé', h: 'Vos projets,<br><b>en toute clarté.</b>', t: 'Suivez l’avancement de votre projet d’architecture, de l’esquisse au chantier.' },
  { img: 'projet_hauts_plateaux.jpg', pos: 'center 38%', leg: 'Domaine des Hauts Plateaux', h: 'Vos plans,<br><b>validés d’un geste.</b>', t: 'Consultez chaque version de vos plans, donnez votre avis et validez depuis votre téléphone.' },
  { img: 'projet_cave.jpg', pos: '38% center', leg: 'Cave Bonapriso · Douala', h: 'Vos paiements,<br><b>sans surprise.</b>', t: 'Échéances, reçus et rendez-vous avec votre architecte, réunis au même endroit.' }];
function decouverte(){
  if (document.getElementById('decouverte')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="decouverte"><div class="dc-piste">${DECOUVERTE.map(d => `<section class="dc-ecran">
      <div class="dc-photo" style="background-image:url(${d.img});background-position:${d.pos || 'center'}"></div><div class="dc-degrade"></div><div class="dc-leg">${d.leg || ''}</div>
      <div class="dc-texte"><h1>${d.h}</h1><p>${d.t}</p></div></section>`).join('')}</div>
    <button class="dc-passer" type="button">Passer</button>
    <div class="dc-pied"><div class="dc-tirets">${DECOUVERTE.map((d, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><button class="dc-go" type="button" aria-label="Aller à la connexion">GO</button></div></div>`);
  const el = $('#decouverte'), piste = el.querySelector('.dc-piste'), tirets = [...el.querySelectorAll('.dc-tirets i')];
  let k = 0, auto = setInterval(() => { if (k < DECOUVERTE.length - 1) piste.scrollTo({ left: (k + 1) * piste.clientWidth, behavior: 'smooth' }); else clearInterval(auto); }, 4500);
  piste.addEventListener('scroll', () => { const n = Math.round(piste.scrollLeft / piste.clientWidth); if (n !== k){ k = n; tirets.forEach((t, i) => t.classList.toggle('on', i === k)); } }, { passive: true });
  piste.addEventListener('pointerdown', () => clearInterval(auto), { passive: true });
  const fin = () => { clearInterval(auto); el.classList.add('out'); setTimeout(() => el.remove(), 600); const c = document.querySelector('#app input'); if (c) setTimeout(() => c.focus(), 650); };
  el.querySelector('.dc-go').onclick = fin; el.querySelector('.dc-passer').onclick = fin;
}
// affichée sous l'animation d'ouverture : elle apparaît quand l'animation s'efface
setTimeout(() => { if ((!session && !DEMO && innerWidth < 900) || QS.has('decouverte')) decouverte(); }, 0);   // grand écran : la vitrine de la connexion remplace la découverte

/* ---------- 1.15 : le bouton + (nouveau projet ou client potentiel) ---------- */
function ouvrirPlus(){
  const fab = document.querySelector('.am-nav .fab'); if (fab) fab.classList.add('x');
  fenetre('Que veux-tu créer ?', `<button type="button" class="choix-plus" onclick="fermer();nouveauProjet()"><span class="cp-ic cp-a">${PIC('accueil')}</span><span><b>Nouveau projet</b><small>nom, lieu, client, honoraires</small></span><span class="cp-fl">›</span></button>
    <button type="button" class="choix-plus" onclick="fermer();nouveauClient()"><span class="cp-ic cp-b">${PIC('clients')}</span><span><b>Client potentiel</b><small>juste son nom et son numéro, sans projet</small></span><span class="cp-fl">›</span></button>`,
    [{ t: 'Fermer', c: 'ghost' }]);
  $('#modal').classList.add('feuille');
  const obs = new MutationObserver(() => { if (!$('#modal').classList.contains('on')){ $('#modal').classList.remove('feuille'); if (fab) fab.classList.remove('x'); obs.disconnect(); } });
  obs.observe($('#modal'), { attributes: true, attributeFilter: ['class'] });
}

/* ---------- 1.15 : client potentiel (compte sans projet) ---------- */
async function nouveauClient(){
  const v = await formulaire('Client potentiel', [
    { k:'nom', l:'Nom', ph:'M. Nom Prénom' },
    { k:'tel', l:'Téléphone (son identifiant)', type:'tel', ph:'699 00 00 00' },
    { k:'note', l:'Note (facultatif)', ph:'Duplex à Logpom · recommandé par…' }], 'Ajouter le client',
    'Son compte est créé sans projet. Tu pourras lui créer un projet plus tard depuis sa fiche (onglet Clients).');
  if (!v) return;
  const tel = chiffres(v.tel);
  if (!v.nom || tel.length < 11){ toast('Nom et téléphone valides obligatoires'); return; }
  const mdp = mdpProvisoire();
  let id;
  try {
    attente(true);
    if (DEMO){ id = 'c' + tel; S.clients = (S.clients || []).concat({ id, nom: v.nom, telephone: tel, note: v.note }); }
    else {
      try {
        const j = await req('/auth/v1/signup', { method:'POST', auth:false, body: { email: versEmail(tel), password: mdp, data: { nom: v.nom, telephone: tel } } });
        id = (j.user || j).id;
        if (!id) throw new Error('Compte non créé.');
      } catch(e){ if (/déjà un compte/.test(e.message)) throw new Error('Ce numéro a déjà un compte : cherchez-le dans Clients.'); throw e; }
      if (v.note) try { await patch('profils', id, { note: v.note }); } catch(e){}
      await charger();
    }
  } catch(e){ toast(e.message); return; }
  finally { attente(false); }
  if (typeof M !== 'undefined'){ M.page = 'fiche'; M.client = id; navPousser(); }
  render(); window.scrollTo(0, 0);
  montrerAcces(v.nom, tel, mdp, 'Client ajouté. Voici ses accès :');
}
async function noteClient(id){
  const c = listeClients().find(x => x.id === id); if (!c) return;
  const v = await formulaire('Note sur ' + esc(c.nom), [{ k:'note', l:'Note', v: c.note, ph:'Projet envisagé, recommandé par…' }], 'Enregistrer');
  if (!v) return;
  agir(() => { const x = (S.clients || []).find(y => y.id === id); if (x) x.note = v.note; else S.clients = (S.clients || []).concat({ id, nom: c.nom, telephone: c.tel, note: v.note }); },
       () => patch('profils', id, { note: v.note }), 'Note enregistrée');
}
async function nouveauMdp(id){
  const c = listeClients().find(x => x.id === id); if (!c) return;
  if (!await confirmer('Créer un nouveau mot de passe provisoire pour ' + c.nom + ' ?')) return;
  const mdp = mdpProvisoire();
  try { attente(true); if (!DEMO) await req('/rest/v1/rpc/reinitialiser_mdp', { method:'POST', body: { p_client: id, p_mdp: mdp } }); }
  catch(e){ toast(e.message); return; } finally { attente(false); }
  montrerAcces(c.nom, c.tel, mdp, 'Nouveau mot de passe provisoire');
}

/* ---------- 1.15 : ajouter des étapes : catalogue groupé par phase + étape personnalisée ---------- */
const CATALOGUE_ETAPES = [
  ['Études préalables', ['Visite du site', 'Rapport de visite du site', 'Relevé de l’existant', 'Programme', 'Étude de faisabilité', 'Étude de sol']],
  ['Conception', ['Esquisse', 'Avant-projet sommaire (APS)', 'Avant-projet détaillé (APD)', 'Perspectives 3D', 'Aménagement intérieur']],
  ['Autorisations', ['Permis de construire', 'Dossier administratif']],
  ['Exécution', ['Plans d’exécution', 'Devis quantitatif estimatif (DQE)', 'Dossier de consultation (DCE)', 'Consultation des entreprises']],
  ['Chantier', ['Suivi de chantier', 'Réception des travaux', 'Levée des réserves']]];
function choisirEtapes(){
  const p = P(); if (!p) return;
  const deja = new Set(p.phases.map(f => f.n.toLowerCase()));
  fenetre('Ajouter des étapes', `<div class="cat-etapes">${CATALOGUE_ETAPES.map(([g, l]) => `<div class="grp">${esc(g)}</div><div class="puces-e">${l.map(n => `<button type="button" class="pe ${deja.has(n.toLowerCase()) ? 'deja' : ''}" ${deja.has(n.toLowerCase()) ? 'disabled title="Déjà dans le projet"' : ''} onclick="this.classList.toggle('on');majBoutonEtapes()">${esc(n)}</button>`).join('')}</div>`).join('')}
    <div class="grp">Personnalisée</div><input id="etape-perso" placeholder="Ex. : Choix des carreaux avec le client" oninput="majBoutonEtapes()"></div>`,
    [{ t: 'Annuler', c: 'ghost' }, { t: 'Ajouter', garder: true, f: ajouterEtapesChoisies }]);
  $('#modal').classList.add('feuille');
  majBoutonEtapes();
}
function etapesChoisies(){
  const l = [...document.querySelectorAll('.cat-etapes .pe.on')].map(b => b.textContent.trim());
  const perso = ($('#etape-perso') || {}).value; if (perso && perso.trim()) l.push(perso.trim());
  return l;
}
function majBoutonEtapes(){ const n = etapesChoisies().length, b = document.querySelector('#modal .actions button:last-child'); if (b){ b.textContent = n ? `Ajouter ${n} étape${n > 1 ? 's' : ''}` : 'Ajouter'; b.disabled = !n; } }
function ajouterEtapesChoisies(){
  const p = P(), noms = etapesChoisies(); if (!noms.length) return;
  fermer(); $('#modal').classList.remove('feuille');
  let ordre = p.phases.reduce((mx, x) => Math.max(mx, x.ordre || 0), 0);
  const lignes = noms.map(n => ({ projet_id: p.id, nom: n, ordre: ++ordre, avancement: 0 }));
  agir(() => lignes.forEach((l, i) => p.phases.push({ id: 'f' + Date.now() + i, n: l.nom, av: 0, ordre: l.ordre })),
       async () => { await req('/rest/v1/phases', { method:'POST', body: lignes }); await charger(); },
       noms.length > 1 ? noms.length + ' étapes ajoutées' : 'Étape ajoutée');
}

/* ---------- 1.15 : demandes de nouveau projet (client → architecte : attente → étude → validée / refusée) ---------- */
const TYPES_PROJET = ['Construction neuve', 'Rénovation', 'Extension', 'Intérieur', 'Autre'];
const ETAT_DEMANDE = { attente: ['EN ATTENTE', 'att'], etude: ['EN ÉTUDE', 'etu'], validee: ['VALIDÉE', 'ok'], refusee: ['NON RETENUE', 'ref'], annulee: ['ANNULÉE', 'ref'] };
const pilDemande = d => `<span class="pil-d ${ETAT_DEMANDE[d.statut][1]}"><i></i>${ETAT_DEMANDE[d.statut][0]}</span>`;
function demanderProjet(){
  fenetre('Nouveau projet', `<p class="dim" style="margin:-4px 0 12px">Votre architecte étudie votre demande et vous répond dans l’application.</p>
    <div class="lab-d">Type de projet</div><div class="puces-e" id="dp-type">${TYPES_PROJET.map((t, i) => `<button type="button" class="pe ${i ? '' : 'on'}" onclick="this.parentNode.querySelectorAll('.pe').forEach(b=>b.classList.remove('on'));this.classList.add('on')">${t}</button>`).join('')}</div>
    <label>Nom du projet<input id="dp-nom" placeholder="Ex. : Duplex à Logpom"></label>
    <label>Lieu<input id="dp-lieu" placeholder="Quartier, ville"></label>
    <div class="deux-champs"><label>Terrain / surface<input id="dp-surface" placeholder="400 m²"></label><label>Niveaux<input id="dp-niveaux" placeholder="R+1"></label></div>
    <div class="deux-champs"><label>Budget (facultatif)<input id="dp-budget" placeholder="60 M F"></label><label>Démarrage souhaité<input id="dp-demarrage" placeholder="mars 2027"></label></div>
    <label>Votre besoin<textarea id="dp-besoin" placeholder="Nombre de chambres, terrasse, garage…"></textarea></label>`,
    [{ t: 'Annuler', c: 'ghost' }, { t: 'Envoyer la demande', garder: true, f: envoyerDemande }]);
}
async function envoyerDemande(){
  const val = k => ($('#dp-' + k).value || '').trim();
  const d = { type: ($('#dp-type .pe.on') || {}).textContent || 'Autre', nom: val('nom'), lieu: val('lieu'), surface: val('surface'), niveaux: val('niveaux'), budget: val('budget'), demarrage: val('demarrage'), besoin: val('besoin') };
  if (!d.nom || !d.lieu){ toast('Le nom du projet et le lieu sont obligatoires'); return; }
  try {
    attente(true);
    if (DEMO) S.demandes = [Object.assign({ id: 'd' + Date.now(), client_id: (S.moi || {}).id || 'c1', statut: 'attente', message: '', cree_le: new Date().toISOString() }, d)].concat(S.demandes || []);
    else { const [x] = await req('/rest/v1/demandes', { method:'POST', headers: { Prefer: 'return=representation' }, body: d }); S.demandes = [x].concat(S.demandes || []); }
  } catch(e){ toast(/demandes/.test(e.message) ? 'Service pas encore disponible, réessayez plus tard.' : e.message); return; }
  finally { attente(false); }
  fermer(); render(); vibrer(true);
  toast('Demande envoyée : votre architecte est prévenu');
}
function blocDemandesClient(){
  const l = (S.demandes || []).filter(d => ['attente', 'etude'].includes(d.statut) || (d.statut === 'refusee' && Date.now() - new Date(d.maj_le || d.cree_le) < 30 * 864e5));
  const etape = (n, t, on) => `<b class="${on ? '' : 'v'}">${on && n < 3 ? PI('coche') : n}</b>${t}`;
  return l.map(d => `<div class="card demande-c ${d.statut}">${pilDemande(d)}<h3 style="margin:8px 0 2px">${esc(d.nom)}</h3>
      <div class="dim">${d.statut === 'refusee' ? (d.message ? esc(d.message) : 'Votre architecte ne peut pas retenir ce projet pour le moment.') : 'Envoyée le ' + D(String(d.cree_le).slice(0, 10)) + (d.statut === 'etude' ? ' · votre architecte étudie votre demande' : ' · en attente de lecture')}</div>
      ${d.statut !== 'refusee' ? `<div class="frise-d">${etape(1, 'Envoyée', true)}<s></s>${etape(2, 'En étude', d.statut === 'etude').replace(PI('coche'), '2')}<s></s>${etape(3, 'Validée', false)}</div>
      ${window.btRelancer ? btRelancer('demande', d.id) : ''}<button class="lien" style="margin-top:8px" onclick="annulerDemande('${d.id}')">Annuler ma demande</button>` : ''}</div>`).join('')
    + `<button class="card bt-demande" onclick="demanderProjet()"><span class="bd-ic">+</span><span><b>Demander un nouveau projet</b><small>construction, rénovation, intérieur…</small></span></button>`;
}
async function annulerDemande(id){
  if (!await confirmer('Annuler cette demande de projet ?', 'Annuler la demande')) return;
  majDemande(id, { statut: 'annulee' }, 'Demande annulée');
}
async function majDemande(id, champs, msg){
  const d = (S.demandes || []).find(x => x.id === id); if (!d) return;
  agir(() => Object.assign(d, champs), () => req('/rest/v1/demandes?id=eq.' + id, { method:'PATCH', body: champs }), msg);
}
function carteDemandeArchi(d){
  const c = listeClientsSur().find(x => x.id === d.client_id) || { nom: 'Client', tel: '' };
  const l = (k, v) => v ? `<div class="ld"><span>${k}</span>${esc(v)}</div>` : '';
  return `<div class="card demande-a ${d.statut}"><div class="am-ln">${pilDemande(d)}<span class="dim">${ilYa(d.cree_le)}</span></div>
    <h3 style="margin:8px 0 2px">${esc(d.nom)}</h3><div class="dim" style="margin-bottom:6px">${esc(c.nom)}${c.tel ? ' · ' + esc(telAff(c.tel)) : ''}</div>
    ${l('Type', d.type)}${l('Lieu', d.lieu)}${l('Surface · niveaux', [d.surface, d.niveaux].filter(Boolean).join(' · '))}${l('Budget', d.budget)}${l('Démarrage', d.demarrage)}
    ${d.besoin ? `<div class="besoin">« ${esc(d.besoin)} »</div>` : ''}
    ${d.statut === 'attente' ? `<button class="bt large" style="margin-top:10px" onclick="majDemande('${d.id}', { statut: 'etude' }, 'Demande en étude : le client est prévenu')">Étudier</button>`
      : `<div class="act-d"><button class="bt ghost refus" onclick="refuserDemande('${d.id}')">Refuser</button><button class="bt" onclick="validerDemande('${d.id}')">Valider</button></div>
         ${c.tel ? `<button class="lien" style="display:block;margin:9px auto 0" onclick="ouvrirLien(waLien('${c.tel}','Bonjour, à propos de votre demande « ${esc(d.nom).replace(/'/g, '’')} » : '))">Écrire au client sur WhatsApp</button>` : ''}`}</div>`;
}
const listeClientsSur = () => (typeof listeClients === 'function' ? listeClients() : []);
function blocDemandesArchi(){
  const l = (S.demandes || []).filter(d => ['attente', 'etude'].includes(d.statut));
  return l.length ? `<div class="demandes-archi">${l.map(carteDemandeArchi).join('')}</div>` : '';
}
async function refuserDemande(id){
  const d = (S.demandes || []).find(x => x.id === id); if (!d) return;
  const v = await formulaire('Refuser « ' + esc(d.nom) + ' »', [{ k:'msg', l:'Message pour le client (facultatif)', ph:'Ex. : Mon planning est complet jusqu’en juin.' }], 'Refuser la demande');
  if (!v) return;
  majDemande(id, { statut: 'refusee', message: v.msg }, 'Demande refusée : le client est prévenu');
}
async function validerDemande(id){
  const d = (S.demandes || []).find(x => x.id === id); if (!d) return;
  const c = listeClientsSur().find(x => x.id === d.client_id) || {};
  const pid = await nouveauProjet({ titre: 'Valider : nouveau projet', nom: d.nom, lieu: d.lieu, programme: [d.type, d.niveaux, d.surface].filter(Boolean).join(' · '), client: c.nom, tel: c.tel });
  if (!pid) return;
  // 1.15.2 : la création du projet recharge S.demandes ; on met donc à jour la demande dans la liste ACTUELLE (sinon la carte restait affichée)
  const maj = () => { const x = (S.demandes || []).find(y => y.id === id); if (x) Object.assign(x, { statut: 'validee', projet_id: pid }); };
  maj();
  if (!DEMO) try { await req('/rest/v1/demandes?id=eq.' + id, { method:'PATCH', body: { statut: 'validee', projet_id: pid } }); await charger(); maj(); } catch(e){ toast(e.message); }
  render();
}
