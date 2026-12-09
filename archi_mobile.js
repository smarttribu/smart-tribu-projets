'use strict';
/* =====================================================================
   Espace architecte – version TÉLÉPHONE (validée par Hermann le 01/12, maquette « 5 écrans »)
   Barre du bas : Projets · Activité · ＋ · Encaissements · Clients
   Dans un projet : onglets Aperçu · Paiements · Documents · Étapes · Messages · Client
   Réutilise les actions de app.js (marquer, deposer, lierDoc, supprimerDoc, editerEcheance…).
   ===================================================================== */
const estMobile = () => window.innerWidth < 760;
let M = { page: 'projets', projet: null, onglet: 'apercu', filtreProjets: 'cours', filtreDocs: 'tous' };
const LOGO_WA = '<img src="logo_whatsapp.png" alt="WhatsApp" class="am-wa">';

function amAller(page){ M.page = page; M.projet = null; navPousser(); if (page === 'activite') return ouvrirActiviteMobile(); render(); window.scrollTo(0, 0); }
function amProjet(id, onglet){ S.sel = id; LS.set('st_sel', id); M.page = 'projet'; M.projet = id; M.onglet = onglet || 'apercu'; navPousser(); render(); window.scrollTo(0, 0); }
function amOnglet(o, sens){ if (o === M.onglet) return; M.onglet = o; navPousser(true); render(); window.scrollTo(0, 0);
  if (sens){ const c = document.querySelector('.am'); if (c){ c.classList.remove('glisse-g', 'glisse-d'); void c.offsetWidth; c.classList.add(sens > 0 ? 'glisse-g' : 'glisse-d'); } } }

/* ---------- Gestes : le « retour » du téléphone (geste depuis le bord ou bouton) revient à l'écran précédent ----------
   Chaque écran est noté dans l'historique : le retour du navigateur ou d'Android y revient au lieu de quitter l'appli.
   Les onglets d'un même projet remplacent l'entrée (le retour ramène à la liste des projets). */
let navRestaure = false;
const navEtat = () => ({ st: 1, page: M.page, projet: M.projet, onglet: M.onglet, client: M.client });
function navPousser(remplacer){
  if (navRestaure) return;
  try { const n = (history.state && history.state.n) || 0;
    if (remplacer && history.state && history.state.st) history.replaceState(Object.assign(navEtat(), { n }), '');
    else history.pushState(Object.assign(navEtat(), { n: n + 1 }), ''); } catch(e){}
}
window.addEventListener('popstate', ev => {
  if (window.lecteurOuvert && lecteurOuvert()){ fermerLecteur(true); return; }      // retour = fermer le lecteur PDF
  if ($('#modal').classList.contains('on')){ fermer(); try { history.pushState(Object.assign(navEtat(), { n: ((ev.state && ev.state.n) || 0) + 1 }), ''); } catch(e){} return; }
  const s = ev.state; if (!s || !s.st || S.role !== 'architecte') return;
  navRestaure = true; M.page = s.page; M.projet = s.projet; M.onglet = s.onglet || 'apercu'; M.client = s.client; if (s.projet) S.sel = s.projet;
  render(); window.scrollTo(0, 0); navRestaure = false;
});
try { if (!history.state) history.replaceState(Object.assign(navEtat(), { n: 0 }), ''); } catch(e){}
// Android (MainActivity.onBackPressed) : 1 = géré dans l'appli, 0 = quitter
window.retourAndroid = function(){
  if (window.lecteurOuvert && lecteurOuvert()){ fermerLecteur(); return 1; }
  if ($('#modal').classList.contains('on')){ fermer(); return 1; }
  if (history.state && history.state.n > 0){ history.back(); return 1; }
  if (S.role === 'architecte' && estMobile() && M.page !== 'projets'){ M.page = 'projets'; M.projet = null; render(); return 1; }
  return 0;
};
// glisser à gauche / à droite dans un projet = onglet suivant / précédent
const GESTE = { x: 0, y: 0, t: 0, ok: false };
document.addEventListener('touchstart', e => {
  const t = e.touches[0]; GESTE.ok = e.touches.length === 1 && M.page === 'projet' && estMobile() && S.role === 'architecte' && !$('#modal').classList.contains('on')
    && !e.target.closest('input,textarea,select,.am-tri,.stack,.nav') && t.clientX > 24 && t.clientX < innerWidth - 24;   // les bords restent au geste « retour » du téléphone
  GESTE.x = t.clientX; GESTE.y = t.clientY; GESTE.t = Date.now();
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!GESTE.ok || (typeof TRI !== 'undefined' && TRI.actif)) return;
  const t = e.changedTouches[0], dx = t.clientX - GESTE.x, dy = t.clientY - GESTE.y;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - GESTE.t > 700) return;
  const i = ORDRE_ONG.indexOf(M.onglet), j = i + (dx < 0 ? 1 : -1);
  if (j >= 0 && j < ORDRE_ONG.length) amOnglet(ORDRE_ONG[j], dx < 0 ? 1 : -1);
}, { passive: true });
function ouvrirActiviteMobile(){
  M.page = 'activite'; M.projet = null; S.filtreAct = S.filtreAct || { type: '', client: '' };
  const max = (S.activites || []).reduce((m, a) => Math.max(m, a.id), 0); if (max) LS.set('st_act_vue', max);
  render(); window.scrollTo(0, 0);
}
let _redim; window.addEventListener('resize', () => { clearTimeout(_redim); _redim = setTimeout(() => { if (S.role === 'architecte' || (DEMO && vueDemo === 'archi')) render(); }, 200); });

/* ---------- petits outils ---------- */
function ilYa(d){
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 3600) return 'il y a ' + Math.max(1, Math.round(s / 60)) + ' min';
  if (s < 86400) return 'il y a ' + Math.round(s / 3600) + ' h';
  if (s < 172800) return 'hier';
  return 'le ' + new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const derniereAct = p => (S.activites || []).find(a => a.client_id === p.client.id);
const prochaine = p => p.echeances.find(e => !e.paye);
const termine = p => av(p) >= 100 && !prochaine(p);
const barreM = p => { const T = tot(p) || 1, pr = prochaine(p); return `<div class="am-barre"><i style="width:${paye(p) / T * 100}%;background:var(--rev)"></i><i style="width:${(pr ? pr.montant : 0) / T * 100}%;background:var(--epa)"></i></div>`; };
const navM = () => {
  const n = nonLues(), b = (k, i, t) => `<button class="${M.page === k ? 'on' : ''}" onclick="amAller('${k}')"><span class="am-ic">${i}</span>${t}${k === 'activite' && n && M.page !== 'activite' ? `<span class="am-pas">${n}</span>` : ''}</button>`;
  const nr = toutesReunions().filter(x => x.statut === 'demandee').length;
  const b2 = (k, i, t, cpt) => b(k, PIC(i), t).replace('</button>', cpt && M.page !== k ? `<span class="am-pas">${cpt}</span></button>` : '</button>');
  return `<nav class="nav am-nav"><div class="in">${b2('projets', 'accueil', 'Projets', (S.demandes || []).filter(d => d.statut === 'attente').length)}${b2('reunions', 'reunions', 'Réunions', nr)}<button class="fab" title="Nouveau projet ou client" onclick="ouvrirPlus()"><svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>${b2('encaissements', 'encaissements', 'Encaissements')}${b2('clients', 'clients', 'Clients')}</div></nav>`;
};

/* ---------- ① Projets ---------- */
function amProjets(){
  const gT = S.projets.reduce((a, x) => a + tot(x), 0), gP = S.projets.reduce((a, x) => a + paye(x), 0);
  const f = M.filtreProjets, liste = S.projets.filter(p => f === 'tous' || (f === 'cours' ? !termine(p) : termine(p)));
  const nbC = S.projets.filter(p => !termine(p)).length;
  const puce = (k, t) => `<button class="puce ${f === k ? 'on' : ''}" onclick="M.filtreProjets='${k}';render()">${t}</button>`;
  return `<div class="am">
    <div class="hdr hdr-moi"><button class="moi" title="Mon profil (vu par les clients)" onclick="profilArchitecte()"><span class="av-badge">${avatarArchi(60, true)}${BADGE(22)}</span><span class="t"><small>Bonjour</small><b class="nom-v"><span>${esc(String(ARCHI().nom || (S.moi && S.moi.nom) || 'Architecte'))}</span></b></span></button><button class="ib cloche" title="Activité des clients" onclick="amAller('activite')">${PIC('activite')}${nonLues() ? `<span class="am-pas">${nonLues()}</span>` : ''}</button><button class="ib" title="Compte" onclick="amCompte()">${PIC('reglages')}</button></div>
    ${blocDemandesArchi()}${window.carteMaj ? carteMaj() : ''}<div class="card hero"><div class="k">Reste à encaisser · ${S.projets.length} projet(s)</div><div class="gros num" style="margin:6px 0 2px">${F(gT - gP)}</div><div class="muted">Encaissé : ${F(gP)}</div></div>
    ${jaugeR2()}
    <div class="filtres-act">${puce('cours', `En cours (${nbC})`)}${puce('fini', 'Terminés')}${puce('tous', 'Tous')}</div>
    ${liste.map(p => { const pr = prochaine(p), a = derniereAct(p);
      return `<button class="card am-pj" onclick="amProjet('${p.id}')"><div class="am-ln"><b>${esc(p.nom)}</b>${pr ? '<span class="chip du">À payer</span>' : '<span class="chip ok">À jour</span>'}</div>
        <div class="dim">${esc(p.client.nom)}${p.lieu ? ' · ' + esc(p.lieu) : ''}</div>${barreM(p)}
        <div class="dim am-ln" style="margin-top:6px"><span>${av(p)} % fait</span><span>${a ? (a.type === 'connexion' ? '<i class="pt-vert"></i>connecté ' : PI('telecharge') + ' PDF ouvert ') + ilYa(a.cree_le) : ''}</span></div></button>`; }).join('') || '<div class="card vide">Aucun projet ici.<br>Touchez ＋ pour en créer un.</div>'}
  </div>${navM()}`;
}

/* ---------- ② à ⑦ un projet ---------- */
const sv = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO_ONG = {
  apercu: sv('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  paiements: sv('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>'),
  documents: sv('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  etapes: sv('<path d="M4 19h4v-4h4v-4h4V7h4"/>'),
  messages: sv('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
  client: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>') };
const ORDRE_ONG = ['apercu', 'paiements', 'documents', 'etapes', 'messages', 'client'];
function amEnteteProjet(p){
  const o = (k, t, n) => `<button class="onglet ${M.onglet === k ? 'on' : ''}" onclick="amOnglet('${k}')">${ICO_ONG[k]}<span>${t}</span>${n ? `<span class="n">${n}</span>` : ''}</button>`;
  const nbAPayer = p.echeances.filter(e => !e.paye && e.date && e.date <= new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)).length || (prochaine(p) ? 1 : 0);
  return `<div class="am-retour"><button class="ib" onclick="amAller('projets')">‹</button><div><b>${esc(p.nom)}</b><span>${esc(p.client.nom)}${p.lieu ? ' · ' + esc(p.lieu) : ''}</span></div></div>
    <div class="am-onglets">${o('apercu', 'Aperçu')}${o('paiements', 'Paiements', nbAPayer)}${o('documents', 'Documents')}${o('etapes', 'Étapes')}${o('messages', 'Messages')}${o('client', 'Client')}</div>`;
}
function amApercu(p){
  const pr = prochaine(p), T = tot(p), Pa = paye(p), n = pr ? p.docs.filter(d => d.e === pr.id).length : 0;
  return `<div class="card hero"><div class="am-ln"><div><div class="k">Reste dû</div><div class="gros num" style="color:var(--epa);margin:4px 0 0">${F(T - Pa)}</div></div><div style="text-align:right"><div class="k">Avancement</div><div class="gros num" style="color:var(--cream);margin:4px 0 0">${av(p)} %</div></div></div>${barreM(p)}</div>
    <div class="am-actions"><button onclick="amOnglet('paiements')"><span>${PIC('valide')}</span>Marquer payé</button>
      <label><span>${PIC('documents')}</span>Déposer un PDF<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
      <button onclick="ouvrirLien(waLien('${p.client.tel}','Bonjour, du nouveau sur votre projet ${esc(p.nom).replace(/&#39;/g, '’')} : connectez-vous à votre espace Smart Tribu.'))">${LOGO_WA}WhatsApp au client</button></div>
    ${pr ? `<div class="card"><h3>Prochaine échéance <small>${pr.date ? D(pr.date) : ''}</small></h3><div class="ligne"><div class="grow"><div class="titre">${esc(pr.lib)}</div><div class="dim">${n ? 'débloquera ' + n + ' document(s)' : 'aucun document lié'}</div></div><span class="montant" style="font-weight:700">${F(pr.montant)}</span></div></div>` : '<div class="card"><h3>Paiements</h3><p class="dim">Toutes les échéances sont payées.</p></div>'}
    ${jaugeProjet(p)}
    ${rActiviteProjet(p)}`;
}
const STATUT_OK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const STATUT_DU = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>';
function amPaiements(p){
  const pr = prochaine(p), nbP = p.echeances.filter(e => e.paye).length;
  return `<div class="card"><div class="am-ln"><div><div class="dim">Encaissé</div><b class="num" style="font-size:18px;color:#99f6e4">${F(paye(p))}</b></div><div style="text-align:right"><div class="dim">Reste dû</div><b class="num" style="font-size:18px;color:#fde68a">${F(tot(p) - paye(p))}</b></div></div>
      ${barreM(p)}<div class="dim" style="margin-top:6px">${nbP} échéance(s) payée(s) sur ${p.echeances.length}</div></div>
    <div class="card am-liste-tri am-pai" data-table="echeances">${p.echeances.map(e => { const st = e.paye ? 'ok' : e === pr ? 'du' : 'av';
      return `<div class="ligne am-tri pai-${st}" data-id="${e.id}">
      <span class="am-poignee" title="Maintenir pour déplacer">⋮⋮</span>
      <span class="am-statut ${st}">${st === 'ok' ? STATUT_OK : st === 'du' ? STATUT_DU : ''}</span>
      <div class="grow"><div class="titre">${esc(e.lib)}</div>
        <div class="dim">${e.paye ? `<span class="pai-date">Payé le ${D(e.paye)}</span>${e.mode ? ' · ' + esc(e.mode) : ''}` : (e.date ? (st === 'du' ? 'À régler avant le ' : 'Prévu le ') + D(e.date) : 'Date à définir') + (p.docs.some(d => d.e === e.id) ? ' · ' + p.docs.filter(d => d.e === e.id).length + ' doc. liés' : '')}</div></div>
      <div class="pai-droite"><b class="num pai-montant">${F(e.montant)}</b>${e.paye ? ((DEMO || S.recusOk) ? `<button class="bt ghost petit bt-recu ${e.recu ? 'fait' : ''}" onclick="menuRecu('${e.id}')">${e.recu ? I.pdf + ' ' + esc(e.recu.numero) : '＋ Reçu'}</button>` : '') : `<button class="bt ${st === 'du' ? 'rev' : 'ghost'} petit" onclick="amChoisirMode('${e.id}')">Marquer payé</button>`}</div>
      <button class="mini am-crayon" title="Modifier" onclick="amEditerEcheance('${e.id}')">${I.edit}</button>${(DEMO || S.relOk) ? `<div class="pai-plus">${!e.paye && (st === 'du' || (e.date && e.date <= aujourdhui())) ? btRelancer('paiement', e.id) : ''}</div>` : ''}</div>`; }).join('')}</div>
    <button class="bt ghost large" onclick="editerEcheance()">＋ Ajouter une échéance</button>
    ${window.blocFacturesProjet ? blocFacturesProjet(p) : ''}
    <p class="dim" style="text-align:center;margin-top:10px">Touchez le crayon pour modifier (montant, dates, mode) ou annuler un paiement · maintenez une échéance appuyée puis glissez-la pour changer l’ordre</p>`;
}
/* amChoisirMode : dans recu.js (v1.17 : référence de la transaction + reçu) */
/* modifier une échéance : libellé, montant, date prévue ; et, si elle est payée, la vraie date et le mode de paiement */
async function amEditerEcheance(id){
  const e = trouverEch(id); if (!e) return;
  const champs = [{ k:'lib', l:'Libellé', v:e.lib }, { k:'montant', l:'Montant (F CFA)', type:'number', v:e.montant }, { k:'date', l:'Date prévue', type:'date', v:e.date }];
  if (e.paye) champs.push({ k:'paye', l:'Payé le', type:'date', v: String(e.paye).slice(0, 10) }, { k:'mode', l:'Mode de paiement', v:e.mode, ph:'Orange Money, MTN MoMo, Virement…' });
  const v = await formulaire('Modifier l’échéance', champs, 'Enregistrer',
    (e.paye ? `<button class="lien" style="color:#fde68a;margin-right:14px" onclick="fermer();annuler('${e.id}')">Annuler ce paiement</button>` : '') + `<button class="lien" style="color:#fda4af" onclick="fermer();supprimerEcheance('${e.id}')">Supprimer cette échéance</button>`);
  if (!v || !v.lib) return;
  const corps = { libelle: v.lib, montant: Math.max(0, Math.round(+v.montant || 0)), date_prevue: v.date || null };
  if (e.paye){ if (v.paye) corps.paye_le = v.paye; corps.mode = v.mode || ''; }
  agir(() => Object.assign(e, { lib: corps.libelle, montant: corps.montant, date: v.date }, e.paye ? { paye: corps.paye_le || e.paye, mode: corps.mode } : {}),
       () => patch('echeances', id, corps), 'Échéance enregistrée');
}
// 1.19 : tuiles de catégories de documents (client et architecte)
function grilleDocs(cats, actif, action){
  return `<div class="dc-cats n${cats.length}">${cats.map(([k, ic, l, n, alerte]) => `<button class="dc-cat ${actif === k ? 'on' : ''} ${alerte ? 'alerte' : ''}" onclick="${action.replace('$', k)}"><span class="dc-ic">${PIC(ic)}</span><b>${l}</b><small>${n || 0}</small></button>`).join('')}</div>`;
}
function amDocuments(p){
  const estF = window.estFacture || (() => false), cat = M.catDocs || 'plans';
  const recus = p.docs.filter(estRecu).reverse(), nFac = typeof facturesDe === 'function' ? facturesDe(p).length : p.docs.filter(estF).length, nPc = typeof piecesDe === 'function' ? piecesDe(p).length : 0;
  const tuiles = grilleDocs([['plans', 'plans', 'Plans', derniers(p).filter(d => !estRecu(d) && !estF(d)).length], ['pieces', 'pieces', 'Pièces client', nPc],
    ['factures', 'facture', 'Factures', nFac], ['recus', 'recu', 'Reçus', recus.length]], cat, "M.catDocs='$';render()");
  if (cat === 'pieces') return tuiles + (window.blocPiecesArchi ? blocPiecesArchi(p) : '<div class="card vide">Pièces indisponibles.</div>');
  if (cat === 'factures') return tuiles + (window.blocFacturesProjet ? blocFacturesProjet(p) : '');
  if (cat === 'recus') return tuiles + `<div class="card"><h3>Reçus de paiement <small>${recus.length}</small></h3>${recus.map(d => `<div class="ligne doc libre" onclick="lireDocArchi('${d.id}')"><div class="icone">${I.pdf}</div><div class="grow"><div class="titre">${esc(d.t)}</div><div class="dim">${D(String(d.le || '').slice(0, 10))} · ${esc(d.taille)}</div></div></div>`).join('') || '<p class="dim">Aucun reçu : il se crée quand vous marquez une échéance payée.</p>'}</div>`;
  const f = M.filtreDocs, dern = derniers(p).filter(d => !estRecu(d) && !estF(d)), vis = dern.filter(d => libre(p, d)), ver = dern.filter(d => !libre(p, d));
  const liste = f === 'visibles' ? vis : f === 'verrouilles' ? ver : dern;
  const puce = (k, t) => `<button class="puce ${f === k ? 'on' : ''}" onclick="M.filtreDocs='${k}';render()">${t}</button>`;
  const n = k => dern.filter(d => etatDoc(d) === k).length, nAt = n('attente'), nMo = n('modifs') + n('refuse'), nOk = n('approuve');
  const ordre = d => ({ attente: 0, modifs: 1, refuse: 1 })[etatDoc(d)] ?? 2;
  return `${tuiles}<label class="bt large shine" style="margin-bottom:10px;cursor:pointer">＋ Déposer un PDF ou une nouvelle version<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
    ${jaugeProjet(p)}
    ${nAt + nMo + nOk ? `<div class="compteurs"><div><b style="color:#fde68a">${nAt}</b><span>en attente</span></div><div><b style="color:#fda4af">${nMo}</b><span>à reprendre</span></div><div><b style="color:#99f6e4">${nOk}</b><span>approuvé${nOk > 1 ? 's' : ''}</span></div></div>` : ''}
    <div class="filtres-act">${puce('tous', `Tous (${dern.length})`)}${puce('visibles', `Visibles (${vis.length})`)}${puce('verrouilles', `Verrouillés (${ver.length})`)}</div>
    <div class="card">${[...liste].sort((x, y) => ordre(x) - ordre(y)).map(d => { const ok = libre(p, d), e = ech(p, d.e), et = etatDoc(d);
      const sous = et === 'attente' ? 'Envoyé le ' + D(String(d.le || '').slice(0, 10)) + (ok ? '' : ' · verrouillé : après ' + esc(e.lib))
        : (et === 'modifs' || et === 'refuse') && d.val.com ? `<span style="color:#fda4af">« ${esc(d.val.com)} »</span>`
        : et === 'approuve' ? 'Approuvé le ' + D(d.val.le.slice(0, 10))
        : (e ? 'après ' + esc(e.lib) + (ok ? '' : ' (' + F(e.montant) + ')') : 'libre') + ' · ' + esc(d.taille) + (d.av === false && (d.v || 1) === 1 ? '' : '');
      return `<div class="ligne doc ${ok ? 'libre' : 'ferme'}" onclick="amDoc('${d.id}')"><div class="icone">${ok ? I.pdf : I.lock}</div><div class="grow"><div class="titre">${esc(d.t)} ${VER(d)}</div><div class="dim">${sous}</div><div class="doc-etat">${et ? pilEtat(d, true) : ok ? '<span class="chip ok">Visible</span>' : '<span class="chip lock">Verrouillé</span>'}</div></div><button class="bt-lire" title="Lire le PDF" onclick="lireDocArchi('${d.id}', event)">${OEIL} Lire</button></div>`; }).join('') || '<p class="dim">Aucun document.</p>'}</div>
    <p class="dim" style="text-align:center">« Lire » ouvre le PDF · touchez la ligne pour modifier</p>`;
}
function amDoc(id){
  const [p, d] = trouverDoc(id), versions = serieDe(p, d), et = etatDoc(d);
  const relance = `Bonjour, la version ${d.v || 1} de « ${d.t} » vous attend dans votre espace Smart Tribu : pouvez-vous me donner votre avis ?`;
  setTimeout(() => apercuDoc(id), 60);
  fenetre(esc(d.t) + ' ' + VER(d), `<div class="ap-doc" id="ap-doc"><button class="ap-page" title="Lire le PDF" onclick="fermer();lireDocArchi('${d.id}')">${I.pdf}</button>
      <div class="grow"><b class="ap-n">${esc(d.taille || 'PDF')}</b><div class="dim">${d.le ? 'Déposé le ' + D(String(d.le).slice(0, 10)) : 'Document PDF'}</div>
      <button class="bt large ap-lire" onclick="fermer();lireDocArchi('${d.id}')">${OEIL} Lire le PDF</button></div></div>
    ${versions.length > 1 || d.av ? `<div class="sous-card" style="margin-top:0"><h4>Suivi des versions <small>${versions.length} version${versions.length > 1 ? 's' : ''}</small></h4>${frise(p, d, true)}</div>` : ''}
    <label class="dim" style="display:block;margin:10px 0 6px">Visible par le client</label>
    <select id="am-lien" style="width:100%"><option value="">Toujours (document libre)</option>${p.echeances.map(e => `<option value="${e.id}" ${d.e === e.id ? 'selected' : ''}>Après : ${esc(e.lib)}</option>`).join('')}</select>
    ${!d.val ? `<label class="interr doc-interr"><span class="grow"><b>Demander l’avis du client</b><span class="dim">sur cette version (V${d.v || 1})</span></span><input type="checkbox" id="am-avis" class="sw-in" ${d.av ? 'checked' : ''}></label>` : ''}
    ${et === 'attente' ? btRelancer('document', d.id, 'large') : ''}
    ${et === 'attente' ? `<button class="bt bt-wa large" style="margin-top:10px" onclick="ouvrirLien(waLien('${p.client.tel}', ${esc(JSON.stringify(relance))}))">${LOGO_WA} Relancer sur WhatsApp</button>` : ''}
    <div class="doc-boutons un"><label class="bt ghost">＋ Nouvelle version<input type="file" accept="application/pdf" hidden onchange="fermer();deposer(this,'${d.serie || d.id}')"></label></div>
    <button class="lien doc-suppr" onclick="fermer();supprimerDoc('${d.id}')">${I.del} Supprimer ce document</button>`,
    [{ t: 'Fermer', c: 'ghost' },
     { t: 'Enregistrer', f: () => { const v = $('#am-lien').value, a = $('#am-avis') ? $('#am-avis').checked : d.av;
         if (v !== d.e) lierDoc(id, v);
         if (a !== d.av) agir(() => { d.av = a; }, () => patch('documents', id, { a_valider: a }), a ? 'Avis du client demandé' : 'Document pour information'); } }]);
}
function amEtapes(p){
  if (!p.phases.length) return `<div class="card vide-etapes"><div class="ve-ic">${I.steps}</div><b>Aucune étape pour l’instant</b><div class="dim">Ajoute seulement les étapes prévues pour ce projet.</div><button class="bt large" onclick="choisirEtapes()">+ Ajouter une étape</button></div>`;
  return `<div class="card hero"><div class="k">Avancement global</div><div class="gros num" style="color:var(--cream);margin:4px 0 8px">${av(p)} %</div><div class="am-barre"><i style="width:${av(p)}%;background:var(--cream)"></i></div></div>
    <div class="card am-liste-tri" data-table="phases">${p.phases.map(f => `<div class="ligne am-tri" data-id="${f.id}" style="flex-wrap:wrap;cursor:default">
      <span class="am-poignee" title="Maintenir pour déplacer">⋮⋮</span>
      <div class="grow"><div class="titre">${esc(f.n)}</div><div class="dim">${f.av >= 100 ? 'terminé' : f.av > 0 ? 'en cours' : 'à venir'}${f.liv ? ` · <span class="${f.av < 100 && f.liv < aujourdhui() ? 'liv-ret' : 'liv-ok'}">livraison ${f.av < 100 && f.liv < aujourdhui() ? 'dépassée : ' : 'le '}${D(f.liv)}</span>` : ''}</div></div>
      <span class="montant" style="font-weight:700;color:${f.av >= 100 ? '#99f6e4' : f.av > 0 ? 'var(--cream)' : 'var(--muted)'}">${f.av} %</span>
      <button class="mini am-crayon" title="Modifier" onclick="amEditerEtape('${f.id}')">${I.edit}</button>
      <input type="range" min="0" max="100" step="10" value="${f.av}" style="width:100%" oninput="this.parentNode.querySelector('.montant').textContent=this.value+' %'" onchange="avancement('${f.id}',+this.value)"></div>`).join('') || '<p class="dim">Aucune étape.</p>'}</div>
    <button class="bt ghost large" onclick="choisirEtapes()">＋ Ajouter une étape</button>
    <p class="dim" style="text-align:center;margin-top:10px">Touchez le crayon pour modifier · maintenez une étape appuyée puis glissez-la pour changer l’ordre</p>`;
}
/* déplacer une étape ou une échéance d'un cran (renumérote l'ordre et n'enregistre que ce qui change) */
function amDeplacer(table, id, sens){
  const p = P(), liste = table === 'phases' ? p.phases : p.echeances;
  const i = liste.findIndex(x => x.id === id), j = i + sens;
  if (i < 0 || j < 0 || j >= liste.length) return;
  const nouvelle = liste.slice(); [nouvelle[i], nouvelle[j]] = [nouvelle[j], nouvelle[i]];
  const changes = nouvelle.map((x, k) => ({ x, ordre: k + 1 })).filter(c => c.x.ordre !== c.ordre);
  agir(() => { nouvelle.forEach((x, k) => x.ordre = k + 1); if (table === 'phases') p.phases = nouvelle; else p.echeances = nouvelle; },
       async () => { for (const c of changes) await patch(table, c.x.id, { ordre: c.ordre }); });
}
async function amEditerEtape(id){
  const p = P(), f = id ? p.phases.find(x => x.id === id) : null;
  const v = await formulaire(f ? 'Modifier l’étape' : 'Nouvelle étape', [{ k:'nom', l:'Nom de l’étape', v: f ? f.n : '', ph:'Ex. : Études techniques' }, { k:'liv', l:'Délai de livraison (facultatif)', type:'date', v: f ? f.liv || '' : '', ph:'' }], f ? 'Enregistrer' : 'Ajouter',
    f ? `<button class="lien" style="color:#fda4af" onclick="fermer();amSupprimerEtape('${f.id}')">Supprimer cette étape</button>` : '');
  if (!v || !v.nom) return;
  if (f) agir(() => { f.n = v.nom; f.liv = v.liv || ''; }, () => patch('phases', id, { nom: v.nom, livraison: v.liv || null }), 'Étape enregistrée');
  else {
    const ordre = p.phases.reduce((mx, x) => Math.max(mx, x.ordre || 0), 0) + 1;
    agir(() => p.phases.push({ id: 'f' + Date.now(), n: v.nom, av: 0, ordre, liv: v.liv || '' }),
         () => req('/rest/v1/phases', { method:'POST', body: Object.assign({ projet_id: p.id, nom: v.nom, ordre, avancement: 0 }, v.liv ? { livraison: v.liv } : {}) }), 'Étape ajoutée');
  }
}
async function amSupprimerEtape(id){
  const p = P(), f = p.phases.find(x => x.id === id);
  if (!await confirmer('Supprimer l’étape « ' + f.n + ' » ? Le client ne la verra plus.', 'Supprimer')) return;
  agir(() => { p.phases = p.phases.filter(x => x.id !== id); }, () => req('/rest/v1/phases?id=eq.' + id, { method:'DELETE' }), 'Étape supprimée');
}
function amMessages(p){
  return `<div class="card"><h3>Nouvelle pour le client <small>il est notifié</small></h3><textarea id="actu" placeholder="Ex. : Les plans de l’APD sont prêts, réunion le…"></textarea>
    <div style="text-align:right;margin-top:8px"><button class="bt petit" onclick="publier()">Publier</button></div></div>
    <div class="card"><h3>Publiées</h3>${p.actus.map(n => `<div class="actu" style="display:flex;gap:6px"><div style="flex:1"><div class="dim">${D(n.d)}</div>${esc(n.t).replace(/\n/g, '<br>')}</div><button class="mini" onclick="supprimerActu('${n.id}')">${I.del}</button></div>`).join('') || '<p class="dim">Aucune nouvelle publiée.</p>'}</div>`;
}
function amClient(p){
  const a = derniereAct(p);
  return `<div class="card"><h3>${esc(p.client.nom)}</h3>
      <div class="ligne"><div class="grow"><div class="dim">Identifiant de connexion</div><b class="num">${esc(telAff(p.client.tel))}</b></div><span class="chip ok">Actif</span></div>
      <div class="ligne"><div class="grow"><div class="dim">Dernière activité</div><b>${a ? esc(a.titre.replace(/^.*? (s’est|se sont|s'est|a|ont) /, '$1 ')) + ' · ' + ilYa(a.cree_le) : 'pas encore connecté'}</b></div></div></div>
    <button class="bt ghost large" style="margin-bottom:8px" onclick="modifierClient('${p.client.id}')">${I.edit} Modifier le nom ou le numéro</button>
    <button class="bt ghost large" style="margin-bottom:8px" onclick="reinitialiser()">${PI('cle')} Nouveau mot de passe provisoire</button>
    <button class="bt ghost large" onclick="ouvrirLien(waLien('${p.client.tel}','Bonjour, voici le lien de votre espace projet Smart Tribu : https://smarttribu.github.io/smart-tribu-projets/'))">${LOGO_WA} Envoyer le lien par WhatsApp</button>
    <div class="card danger" style="margin-top:16px"><h3 style="color:#fda4af">Zone sensible</h3><div class="ligne"><div class="grow"><div class="titre">Supprimer ce projet</div><div class="dim">phases, échéances, PDF et messages</div></div><button class="bt petit supp" onclick="supprimerProjet()">Supprimer</button></div></div>${zoneSuppressionCompte(p.client)}`;
}
function amPageProjet(){
  const p = S.projets.find(x => x.id === M.projet);
  if (!p){ M.page = 'projets'; return amProjets(); }
  const corps = { apercu: amApercu, paiements: amPaiements, documents: amDocuments, etapes: amEtapes, messages: amMessages, client: amClient }[M.onglet] || amApercu;
  return `<div class="am">${amEnteteProjet(p)}${corps(p)}</div>${navM()}`;
}

/* ---------- ⑤ Activité, Encaissements, Clients, Compte ---------- */
function amActivite(){ return `<div class="am am-act">${rActivite().replace('<main class="view">', '').replace(/<\/main>\s*$/, '')}</div>${navM()}`; }
function amEncaissements(){
  const tous = []; S.projets.forEach(p => p.echeances.forEach(e => tous.push({ p, e })));
  const mois = aujourdhui().slice(0, 7), ceMois = tous.filter(x => x.e.paye && String(x.e.paye).slice(0, 7) === mois).reduce((a, x) => a + x.e.montant, 0);
  const gT = S.projets.reduce((a, x) => a + tot(x), 0), gP = S.projets.reduce((a, x) => a + paye(x), 0);
  const aVenir = tous.filter(x => !x.e.paye).sort((a, b) => (a.e.date || '9') < (b.e.date || '9') ? -1 : 1).slice(0, 6);
  const recus = tous.filter(x => x.e.paye).sort((a, b) => a.e.paye < b.e.paye ? 1 : -1).slice(0, 6);
  const l = (x, payeV) => `<div class="ligne" onclick="amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.nom)} · ${esc(x.e.lib)}</div><div class="dim">${payeV ? D(x.e.paye) + (x.e.mode ? ' · ' + esc(x.e.mode) : '') : (x.e.date ? 'avant le ' + D(x.e.date) : 'date à définir')}</div></div><span class="montant" style="font-weight:700;${payeV ? 'color:#99f6e4' : ''}">${F(x.e.montant)}${!payeV && x.e.date && x.e.date < aujourdhui() ? btRelancer('paiement', x.e.id, 'mini') : ''}</span></div>`;
  return `<div class="am"><div class="hdr"><div class="t"><small>Tous les projets</small><b>Encaissements</b></div></div>
    <div class="card hero"><div class="k">Encaissé ce mois-ci</div><div class="gros num" style="color:#99f6e4;margin:6px 0 2px">${F(ceMois)}</div><div class="muted">Reste à encaisser : ${F(gT - gP)} · total encaissé : ${F(gP)}</div></div>
    <div class="card"><h3>À encaisser bientôt</h3>${aVenir.map(x => l(x, false)).join('') || '<p class="dim">Rien en attente.</p>'}</div>
    <div class="card"><h3>Derniers encaissements</h3>${recus.map(x => l(x, true)).join('') || '<p class="dim">Aucun encaissement.</p>'}</div>
    ${window.blocFacturesArchi ? blocFacturesArchi() : ''}
    ${window.blocRecusArchi ? blocRecusArchi() : ''}</div>${navM()}`;
}
function listeClients(){
  const cl = [];
  S.projets.forEach(p => { let c = cl.find(x => x.id === p.client.id); if (!c){ c = { id: p.client.id, nom: p.client.nom, tel: p.client.tel, note: '', projets: [] }; cl.push(c); } c.projets.push(p); });
  (S.clients || []).forEach(x => { const c = cl.find(y => y.id === x.id); if (c) c.note = x.note || ''; else cl.push({ id: x.id, nom: x.nom || 'Client', tel: x.telephone || '', note: x.note || '', projets: [] }); });
  return cl;
}
const initiales = n => esc(String(n || '?').replace(/^(M\.|Mme|SCI|&)\s*/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase());
function amClients(){
  const cl = listeClients().sort((a, b) => (a.projets.length ? 1 : 0) - (b.projets.length ? 1 : 0) || a.nom.localeCompare(b.nom));
  const nbPot = cl.filter(c => !c.projets.length).length;
  return `<div class="am"><div class="hdr"><div class="t"><small>${cl.length} client(s)${nbPot ? ' · ' + nbPot + ' potentiel(s)' : ''}</small><b>Clients</b></div><button class="ib" title="Ajouter un client potentiel" onclick="nouveauClient()">${PIC('clients')}</button></div>
    <div class="card">${cl.map(c => { const a = (S.activites || []).find(x => x.client_id === c.id);
      return `<div class="ligne" onclick="ficheClient('${c.id}')"><div class="av">${initiales(c.nom)}</div><div class="grow"><div class="titre">${esc(c.nom)}</div><div class="dim">${esc(telAff(c.tel))} · ${c.projets.length ? c.projets.map(p => esc(p.nom)).join(', ') : (c.note ? esc(c.note) : 'aucun projet')}</div></div>${c.projets.length ? `<span class="chip ok">${c.projets.length} projet${c.projets.length > 1 ? 's' : ''}</span>` : '<span class="chip du">Potentiel</span>'}</div>`; }).join('') || '<p class="dim">Aucun client.</p>'}</div>
    <p class="dim" style="text-align:center">Touchez un client pour sa fiche</p></div>${navM()}`;
}
function ficheClient(id){ M.page = 'fiche'; M.client = id; M.projet = null; navPousser(); render(); window.scrollTo(0, 0); }
function amFicheClient(){
  const c = listeClients().find(x => x.id === M.client);
  if (!c){ M.page = 'clients'; return amClients(); }
  const dem = (S.demandes || []).filter(d => d.client_id === c.id && ['attente', 'etude'].includes(d.statut));
  return `<div class="am"><div class="am-retour"><button class="ib" onclick="amAller('clients')">‹</button><div><b>${esc(c.nom)}</b><span>${c.projets.length ? c.projets.length + ' projet(s)' : 'client potentiel · sans projet'}</span></div></div>
    <div class="card"><div class="ligne"><div class="grow"><div class="dim">Identifiant de connexion</div><b class="num">${esc(telAff(c.tel))}</b></div>${c.projets.length ? '<span class="chip ok">Client</span>' : '<span class="chip du">Potentiel</span>'}</div>
      ${c.note ? `<div class="ligne"><div class="grow"><div class="dim">Note</div><b style="font-weight:500">${esc(c.note)}</b></div></div>` : ''}</div>
    ${dem.map(carteDemandeArchi).join('')}
    ${c.projets.length ? `<div class="card"><h3>Ses projets</h3>${c.projets.map(p => `<div class="ligne" onclick="amProjet('${p.id}')"><div class="grow"><div class="titre">${esc(p.nom)}</div><div class="dim">${esc(p.lieu || '')}</div></div><b>${av(p)} %</b></div>`).join('')}</div>` : ''}
    <button class="bt large" style="margin-bottom:8px" onclick="nouveauProjet({ client: '${esc(c.nom).replace(/'/g, '&#39;')}', tel: '${c.tel}' })">+ Créer un projet pour ce client</button>
    <button class="bt ghost large" style="margin-bottom:8px" onclick="modifierClient('${c.id}')">${I.edit} Modifier le nom ou le numéro</button>
    <button class="bt ghost large" style="margin-bottom:8px" onclick="noteClient('${c.id}')">${I.edit} Modifier la note</button>
    <button class="bt ghost large" style="margin-bottom:8px" onclick="nouveauMdp('${c.id}')">${PI('cle')} Nouveau mot de passe provisoire</button>
    <button class="bt ghost large" onclick="ouvrirLien(waLien('${c.tel}','Bonjour ${esc(c.nom).replace(/'/g, '’')}, '))">${LOGO_WA} Écrire sur WhatsApp</button>
    ${zoneSuppressionCompte(c)}</div>${navM()}`;
}
function amCompte(){
  fenetre('Compte', `${rJauges().replace('class="card jauges"', 'class="jauges" style="margin-bottom:10px"')}${blocApk()}${ligneNotifsRapides()}
    <button class="bt ghost large" style="margin-top:8px" onclick="fermer();setTimeout(ouvrirMaj, 80)">${I.dl} Mises à jour</button>
    <button class="bt ghost large" style="margin-top:8px" onclick="fermer();setTimeout(changerMdp, 80)">${PI('cle')} Changer mon mot de passe</button>
    <div style="margin-top:8px">${typeof ligneSonIntro === 'function' ? ligneSonIntro() : ''}</div>
    <button class="bt ghost large" style="margin-top:8px" onclick="fermer();setTimeout(() => montrerCgu(false), 80)">${PI('documents')} Conditions d’utilisation</button>${ligneVersion()}`,
    [{ t: PI('sortie') + ' Se déconnecter', c: 'ghost', f: () => deconnexion() }, { t: 'Fermer' }]);
}

function amReunions(){
  return `<div class="am"><div class="hdr"><div class="t"><small>Agenda</small><b>Réunions</b></div></div>${panneauReunions()}</div>${navM()}`;
}
function rArchiMobile(){
  if (M.page === 'reunions') return amReunions();
  if (M.page === 'projet') return amPageProjet();
  if (M.page === 'activite') return amActivite();
  if (M.page === 'encaissements') return amEncaissements();
  if (M.page === 'clients') return amClients();
  if (M.page === 'fiche') return amFicheClient();
  return amProjets();
}


/* =====================================================================
   Espace architecte – version ORDINATEUR (maquette validée le 01/12 : colonne de gauche + onglets soulignés)
   ===================================================================== */
const sansNav = h => h.replace(/<nav class="nav am-nav">[\s\S]*<\/nav>$/, '').replace('<div class="am">', '<div class="am am-large">');
function rArchiBureau(){
  const p = P(), n = nonLues();
  const it = (k, i, t, extra) => `<button class="mn ${M.page === k || (k === 'projets' && M.page === 'projet') ? 'on' : ''}" onclick="${k === 'activite' ? 'ouvrirActiviteMobile()' : `amAller('${k}')`}"><span>${i}</span>${t}${extra || ''}</button>`;
  const enCours = S.projets.filter(x => !termine(x)), finis = S.projets.filter(termine);
  const pj = x => `<button class="pj2 ${(M.page === 'projets' || M.page === 'projet') && p && x.id === p.id ? 'on' : ''}" onclick="amProjet('${x.id}', M.onglet)">${esc(x.nom)}<small>${esc(x.client.nom)}</small></button>`;
  const aside = `<aside class="side">
    <div class="mq"><button class="ib-av" title="Mon profil (vu par les clients)" onclick="profilArchitecte()">${avatarArchi(48, true)}</button><div style="flex:1"><span>Bonjour</span><b>${esc(String(ARCHI().nom || (S.moi && S.moi.nom) || 'Architecte').split(' ')[0])}</b></div><button class="mini" title="Compte" onclick="amCompte()">${PIC('reglages')}</button></div>
    ${(() => { const gT = S.projets.reduce((a, x) => a + tot(x), 0), gP = S.projets.reduce((a, x) => a + paye(x), 0);
      return `<button class="side-total" title="Voir les encaissements" onclick="amAller('encaissements')"><span class="k">Reste à encaisser · ${S.projets.length} projet(s)</span><b class="num">${F(gT - gP)}</b><span class="muted">Encaissé : ${F(gP)}</span>${gT ? `<span class="side-barre"><i style="width:${Math.round(gP / gT * 100)}%"></i></span>` : ''}</button>`; })()}
    ${jaugeR2().replace('card am-quota am-r2', 'am-quota am-r2 side-r2')}
    ${it('projets', PIC('accueil'), 'Projets')}${it('activite', PIC('activite'), 'Activité des clients', n && M.page !== 'activite' ? `<span class="pas">${n}</span>` : '')}${it('reunions', PIC('reunions'), 'Réunions', toutesReunions().some(x => x.statut === 'demandee') && M.page !== 'reunions' ? `<span class="pas">${toutesReunions().filter(x => x.statut === 'demandee').length}</span>` : '')}${it('encaissements', PIC('encaissements'), 'Encaissements')}${it('clients', PIC('clients'), 'Clients')}
    <div class="sep"></div><div class="sous">PROJETS EN COURS</div>${enCours.map(pj).join('') || '<p class="dim" style="padding:0 12px">Aucun</p>'}
    ${finis.length ? `<div class="sous" style="margin-top:10px">TERMINÉS</div>${finis.map(pj).join('')}` : ''}
    <button class="bt large shine bt-n" onclick="nouveauProjet()">+ Nouveau projet</button><button class="bt ghost large bt-n" style="margin-top:6px" onclick="nouveauClient()">+ Client potentiel</button>${blocNotifsWeb()}${blocApk()}${ligneVersion()}</aside>`;
  let corps;
  if (M.page === 'activite') corps = `<div class="deux-col"><div>${rActivite().replace('<main class="view">', '<div class="view">').replace(/<\/main>\s*$/, '</div>')}</div><aside class="col-reu"><h3 class="titre-col">${PIC('reunions')} Réunions</h3>${panneauReunions()}</aside></div>`;
  else if (M.page === 'reunions') corps = `<div class="entete"><div><span class="badge"><i></i>AGENDA</span><h1 class="grad">Réunions</h1></div></div><div class="col-reu large">${panneauReunions()}</div>`;
  else if (M.page === 'encaissements') corps = sansNav(amEncaissements());
  else if (M.page === 'clients') corps = sansNav(amClients());
  else if (M.page === 'fiche') corps = sansNav(amFicheClient());
  else if (!p) corps = '<div class="card vide">Aucun projet pour l’instant.<br>Créez le premier avec « + Nouveau projet ».</div>';
  else corps = bureauProjet(p);
  if (M.page === 'projets' || M.page === 'projet') corps = blocDemandesArchi() + corps;
  return `<div class="bureau">${aside}<main class="main">${corps}</main></div>`;
}
function bureauProjet(p){
  const T = tot(p), Pa = paye(p), pr = prochaine(p);
  const o = (k, t, nb) => `<button class="tab ${M.onglet === k ? 'on' : ''}" onclick="amOnglet('${k}')">${t}${nb ? `<span class="n">${nb}</span>` : ''}</button>`;
  const entete = `<div class="top"><div><span class="badge"><i></i>PROJET</span><h1 class="grad">${esc(p.nom)} <button class="mini" style="display:inline-grid;vertical-align:middle" title="Modifier le projet" onclick="editerProjet()">${I.edit}</button></h1>
      <div class="muted">${esc([p.client.nom, p.lieu, p.programme].filter(Boolean).join(' · '))}</div></div>
    <div class="bts">${DEMO ? `<button class="bo1" onclick="vue('client')">Voir comme le client</button>` : ''}<button class="bo1 bo-wa" onclick="ouvrirLien(waLien('${p.client.tel}','Bonjour, du nouveau sur votre projet ${esc(p.nom).replace(/&#39;/g, '’')} : connectez-vous à votre espace Smart Tribu.'))">${LOGO_WA} Prévenir sur WhatsApp</button></div></div>
    <div class="tabs">${o('apercu', 'Aperçu')}${o('paiements', 'Paiements', pr ? 1 : 0)}${o('documents', 'Documents')}${o('etapes', 'Étapes')}${o('messages', 'Messages')}${o('client', 'Client')}</div>`;
  if (M.onglet !== 'apercu'){
    const f = { paiements: amPaiements, documents: amDocuments, etapes: amEtapes, messages: amMessages, client: amClient }[M.onglet];
    return entete + `<div class="am-large-corps">${f ? f(p) : ''}</div>`;
  }
  const n = pr ? p.docs.filter(d => d.e === pr.id) : [];
  return entete + `
    <div class="kpis"><div class="kpi"><span class="muted">Honoraires</span><b class="num">${F(T)}</b></div><div class="kpi"><span class="muted">Encaissé</span><b class="num" style="color:var(--rev)">${F(Pa)}</b></div>
      <div class="kpi"><span class="muted">Reste dû</span><b class="num" style="color:var(--epa)">${F(T - Pa)}</b></div><div class="kpi"><span class="muted">Avancement</span><b class="num" style="color:var(--cream)">${av(p)} %</b></div></div>
    ${jaugeProjet(p)}
    <div class="deux-b"><div>
      <div class="card"><h3>Actions rapides</h3><div class="am-actions bureau-actions">
        <button onclick="${pr ? `amChoisirMode('${pr.id}')` : `amOnglet('paiements')`}"><span>${PIC('valide')}</span>Marquer payé</button>
        <label><span>${PIC('documents')}</span>Déposer un PDF<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
        <button onclick="amOnglet('messages')"><span>${PIC('crayon')}</span>Publier une nouvelle</button></div></div>
      <div class="card"><h3>Prochaine échéance <small>${pr && pr.date ? 'avant le ' + D(pr.date) : ''}</small></h3>
        ${pr ? `<div class="ligne"><div class="grow"><div class="titre">${esc(pr.lib)}</div><div class="dim">${n.length ? 'débloquera ' + n.length + ' document(s) : ' + n.map(d => esc(d.t)).join(', ') : 'aucun document lié'}</div></div><span class="montant" style="font-weight:700">${F(pr.montant)}</span><button class="bt rev petit" onclick="amChoisirMode('${pr.id}')">Marquer payé</button></div>` : '<p class="dim">Toutes les échéances sont payées.</p>'}
        ${barreM(p)}</div>
    </div><div>${rActiviteProjet(p)}</div></div>`;
}


/* ---------- Réordonner par appui long + glisser (doigt ou souris) ---------- */
function amReordonner(table, ids){
  const p = P(), liste = table === 'phases' ? p.phases : p.echeances;
  const nouvelle = ids.map(id => liste.find(x => x.id === id)).filter(Boolean);
  if (nouvelle.length !== liste.length) return render();
  const changes = nouvelle.map((x, k) => ({ x, ordre: k + 1 })).filter(c => c.x.ordre !== c.ordre);
  if (!changes.length && nouvelle.every((x, k) => x === liste[k])) return render();
  agir(() => { nouvelle.forEach((x, k) => x.ordre = k + 1); if (table === 'phases') p.phases = nouvelle; else p.echeances = nouvelle; },
       async () => { for (const c of changes) await patch(table, c.x.id, { ordre: c.ordre }); }, 'Ordre enregistré');
}
const TRI = { ligne: null, liste: null, minuterie: null, x0: 0, y0: 0, actif: false, ignorerClic: false };
function triPoint(ev){ const t = ev.touches ? ev.touches[0] : ev; return { x: t.clientX, y: t.clientY }; }
function triDebut(ev){
  const ligne = ev.target.closest && ev.target.closest('.am-tri');
  if (!ligne || ev.target.closest('input,select,textarea') || (ev.button !== undefined && ev.button !== 0)) return;
  const pt = triPoint(ev); TRI.ligne = ligne; TRI.liste = ligne.closest('.am-liste-tri'); TRI.x0 = pt.x; TRI.y0 = pt.y; TRI.actif = false;
  clearTimeout(TRI.minuterie);
  TRI.minuterie = setTimeout(() => {                       // appui long : la ligne est « saisie »
    TRI.actif = true; ligne.classList.add('am-glisse'); TRI.liste.classList.add('am-tri-en-cours');
    try { navigator.vibrate && navigator.vibrate(25); } catch(e){}
  }, 380);
}
function triBouge(ev){
  if (!TRI.ligne) return;
  const pt = triPoint(ev);
  if (!TRI.actif){ if (Math.abs(pt.x - TRI.x0) > 8 || Math.abs(pt.y - TRI.y0) > 8){ clearTimeout(TRI.minuterie); TRI.ligne = null; } return; }
  ev.preventDefault();                                     // pendant le glisser : pas de défilement de la page
  const cible = document.elementFromPoint(pt.x, pt.y); const autre = cible && cible.closest('.am-tri');
  if (autre && autre !== TRI.ligne && autre.parentNode === TRI.liste){
    const r = autre.getBoundingClientRect();
    TRI.liste.insertBefore(TRI.ligne, pt.y < r.top + r.height / 2 ? autre : autre.nextSibling);
  }
  const r2 = TRI.liste.getBoundingClientRect();             // défilement automatique près des bords de l'écran
  if (pt.y < 70) window.scrollBy(0, -12); else if (pt.y > innerHeight - 110) window.scrollBy(0, 12);
}
function triFin(){
  clearTimeout(TRI.minuterie);
  if (TRI.ligne && TRI.actif){
    TRI.ligne.classList.remove('am-glisse'); TRI.liste.classList.remove('am-tri-en-cours');
    TRI.ignorerClic = true; setTimeout(() => TRI.ignorerClic = false, 350);
    const ids = [...TRI.liste.querySelectorAll('.am-tri')].map(x => x.dataset.id);
    amReordonner(TRI.liste.dataset.table, ids);
  }
  TRI.ligne = null; TRI.actif = false;
}
document.addEventListener('touchstart', triDebut, { passive: true });
document.addEventListener('touchmove', triBouge, { passive: false });
document.addEventListener('touchend', triFin); document.addEventListener('touchcancel', triFin);
document.addEventListener('mousedown', triDebut); document.addEventListener('mousemove', triBouge); document.addEventListener('mouseup', triFin);
document.addEventListener('click', ev => { if (TRI.ignorerClic){ ev.stopPropagation(); ev.preventDefault(); TRI.ignorerClic = false; } }, true);
document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('.am-tri')) ev.preventDefault(); });
