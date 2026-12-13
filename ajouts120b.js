/* Smart Tribu Projets 1.20 (2e lot) : recherche, tableau du mois, relances groupées, rappels, calendrier, partage, affichage (SQL : supabase/v120.sql) */
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/* ---------- A1 : recherche globale ---------- */
function ouvrirRecherche(q){
  const m = $('#modal');
  m.innerHTML = `<div class="card rech"><div class="rech-champ">${PIC('loupe')}<input id="rech-q" placeholder="Client, projet, facture, document…" value="${esc(q || '')}" oninput="rechRes()"><button class="fx-x" onclick="fermer()">×</button></div><div id="rech-res"></div></div>`;
  m.classList.add('on', 'haut'); rechRes(); setTimeout(() => $('#rech-q').focus(), 50);
}
function rechRes(){
  const q = ($('#rech-q').value || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), ok = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q);
  if (q.length < 2){ $('#rech-res').innerHTML = '<p class="dim rech-vide">Tapez au moins 2 lettres</p>'; return; }
  const cl = listeClients().filter(c => ok(c.nom) || ok(c.tel)), pj = S.projets.filter(p => ok(p.nom) || ok(p.lieu) || ok(p.client.nom));
  const docs = []; S.projets.forEach(p => p.docs.forEach(d => { if (ok(d.t) || ok(p.client.nom)) docs.push({ p, d }); }));
  const fac = (S.factures || []).filter(f => ok(f.numero) || ok(f.objet) || ok(f.client_nom));
  const g = (t, l) => l.length ? `<div class="rech-g">${t} <small>${l.length}</small></div>${l.slice(0, 4).join('')}` : '';
  const li = (ic, t, s, f) => `<button class="rech-l" onclick="fermer();${f}"><span>${PIC(ic)}</span><span class="grow"><b>${t}</b><small>${s}</small></span><span class="chev">›</span></button>`;
  $('#rech-res').innerHTML = g('Clients', cl.map(c => li('clients', esc(c.nom), esc(telAff(c.tel)), `ficheClient('${c.id}')`)))
    + g('Projets', pj.map(p => li('accueil', esc(p.nom), esc(p.client.nom) + ' · ' + av(p) + ' %', `amProjet('${p.id}')`)))
    + g('Factures', fac.map(f => li('facture', 'N° ' + esc(f.numero), esc(f.objet || '') + ' · ' + F(f.total), `voirFacture('${f.id}')`)))
    + g('Documents', docs.map(x => li('documents', esc(x.d.t), esc(x.p.nom), `amProjet('${x.p.id}','documents')`)))
    || '<p class="dim rech-vide">Aucun résultat</p>';
}

/* ---------- chargement 1.20 (appelé par charger() ; tables de v120.sql, absentes = fonctions masquées) ---------- */
async function charger120(){
  if (DEMO) return;
  if (S.role === 'architecte'){
    try { S.rappels = await req('/rest/v1/rappels?select=*&fait=eq.false&order=quand'); S.rapOk = true; } catch(e){ S.rapOk = false; S.rappels = []; }
    try { const l = await req('/rest/v1/beta_a_nettoyer?select=chemin&limit=200');   // PDF des projets d'exemple des bêta testeurs expirés
      if (l.length){ await effacerPdfs(l.map(x => x.chemin)); await req('/rest/v1/beta_a_nettoyer?chemin=in.(' + l.map(x => '"' + x.chemin.replace(/"/g, '') + '"').join(',') + ')', { method: 'DELETE' }); } } catch(e){}
  } else {
    try { S.partages = await req('/rest/v1/partages?select=*&order=cree_le.desc'); S.ptOk = true; } catch(e){ S.ptOk = false; S.partages = []; }
  }
  try { S.remarques = await req('/rest/v1/remarques?select=*&order=cree_le'); S.remOk = true; } catch(e){ S.remOk = false; S.remarques = []; }
}

/* ---------- A2 + A3 : tableau de bord du mois et relances groupées (page Encaissements) ---------- */
function retards(){ const a = aujourdhui(), l = []; S.projets.forEach(p => p.echeances.forEach(e => { if (!e.paye && e.date && e.date < a) l.push({ p, e }); })); return l; }
function tableauMois(){
  const a = aujourdhui(), mois = a.slice(0, 7), dans30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const tous = []; S.projets.forEach(p => p.echeances.forEach(e => tous.push({ p, e })));
  const encMois = k => tous.filter(x => x.e.paye && String(x.e.paye).slice(0, 7) === k).reduce((s, x) => s + x.e.montant, 0);
  const enc = encMois(mois), bientot = tous.filter(x => !x.e.paye && x.e.date && x.e.date >= a && x.e.date <= dans30), r = retards();
  const d = new Date(a + 'T12:00'), barres = [];
  for (let i = 5; i >= 0; i--){ const m = new Date(d.getFullYear(), d.getMonth() - i, 15), k = m.toISOString().slice(0, 7); barres.push({ l: MOIS_C[m.getMonth()], v: encMois(k), on: i === 0 }); }
  const mx = Math.max(...barres.map(b => b.v), 1);
  return `<div class="card tb-mois"><div class="am-ln"><div class="k">Tableau de bord · ${new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div></div>
    <div class="tb-k"><div><small>Encaissé ce mois</small><b class="num" style="color:#99f6e4">${F(enc)}</b></div><div><small>À encaisser sous 30 j</small><b class="num" style="color:#fde68a">${F(bientot.reduce((s, x) => s + x.e.montant, 0))}</b><span>${bientot.length} échéance(s)</span></div><div class="${r.length ? 'rouge' : ''}"><small>En retard</small><b class="num">${F(r.reduce((s, x) => s + x.e.montant, 0))}</b><span>${r.length} échéance(s)</span></div></div>
    <div class="tb-g">${barres.map(b => `<div class="tb-b ${b.on ? 'on' : ''}"><i style="height:${Math.max(4, b.v / mx * 100)}%"></i><small>${b.l}</small></div>`).join('')}</div><div class="dim" style="font-size:11px;text-align:center;margin-top:4px">Encaissements des 6 derniers mois</div></div>
  ${r.length ? `<div class="card tb-ret"><h3 style="color:#fda4af">${PIC('alerte')} ${r.length} échéance(s) en retard</h3>${r.map(x => `<div class="ligne"><div class="grow"><div class="titre">${esc(x.p.client.nom)} · ${esc(x.e.lib)}</div><div class="dim">prévue le ${D(x.e.date)} · retard de ${-cvJours(x.e.date)} j</div></div><b class="num" style="color:#fda4af">${F(x.e.montant)}</b></div>`).join('')}
    <button class="bt large tb-rel" onclick="relancerTous()">${WA_PLEIN} Relancer tous les clients</button><p class="dim" style="font-size:11.5px;text-align:center;margin:6px 0 0">Une notification dans leur appli, et un message WhatsApp prérempli par client</p></div>` : ''}`;
}
// un message par client (toutes ses échéances en retard), plus la notification dans l'appli (rpc relancer de v1185.sql)
function relancerTous(){
  const r = retards(), par = {};
  r.forEach(x => { const k = x.p.client.id || x.p.client.nom; (par[k] = par[k] || { c: x.p.client, l: [] }).l.push(x); });
  const gr = Object.values(par);
  const msg = g => `Bonjour ${g.c.nom}, ` + (g.l.length > 1 ? 'les échéances suivantes sont en attente de règlement :\n' + g.l.map(x => `- ${x.e.lib} : ${F(x.e.montant)} (projet ${x.p.nom}, prévue le ${D(x.e.date)})`).join('\n')
    : `l’échéance « ${g.l[0].e.lib} » de ${F(g.l[0].e.montant)} (projet ${g.l[0].p.nom}) était prévue le ${D(g.l[0].e.date)}.`) + `\nVous pouvez la régler depuis votre espace Smart Tribu : ${URL_SITE}\nMerci.`;
  window._relWa = gr.map(g => waLien(g.c.tel, msg(g)));
  fenetre('Relancer ' + gr.length + ' client(s)', gr.map((g, i) => `<div class="rel-l"><div class="grow"><b>${esc(g.c.nom)}</b><span class="dim">${g.l.length} échéance(s) · ${F(g.l.reduce((s, x) => s + x.e.montant, 0))}</span></div>${g.c.tel ? `<button class="bt petit bt-wa" onclick="ouvrirLien(_relWa[${i}])">${WA_PLEIN} WhatsApp</button>` : ''}</div>`).join('')
    + `<p class="dim" style="font-size:12px;margin-top:10px">« Notifier dans l’appli » envoie une relance par échéance (une par jour au plus).</p>`,
    [{ t: 'Fermer', c: 'ghost' }, { t: 'Notifier dans l’appli', f: () => notifierRetards(r) }]);
}
async function notifierRetards(r){
  let ok = 0, ko = 0; attente(true);
  for (const x of r){
    if (relRecente(relDe(x.e.id, 'architecte'))){ ko++; continue; }
    try { const a = apercuRelance('paiement', x.e.id);
      if (DEMO){ const l = REL_DEMO(); l.unshift({ id: Date.now() + ok, projet_id: x.p.id, par: 'architecte', objet: 'paiement', objet_id: x.e.id, titre: a.t, texte: a.s, cree_le: new Date().toISOString() }); LS.set('st_demo_rel', l); S.relances = l; }
      else RELS().unshift(await req('/rest/v1/rpc/relancer', { method: 'POST', body: { p_objet: 'paiement', p_id: x.e.id } }));
      ok++; } catch(e){ ko++; }
  }
  attente(false); render();
  toast(ok + ' relance(s) envoyée(s)' + (ko ? ' · ' + ko + ' déjà relancée(s) aujourd’hui ou en échec' : ''));
}
const _amEnc0 = amEncaissements;
amEncaissements = function(){ const h = _amEnc0(), i = h.indexOf('<div class="card hero">'); return i < 0 ? h : h.slice(0, i) + tableauMois() + h.slice(i).replace(/<div class="card hero">[\s\S]*?<\/div><\/div>/, ''); };

/* ---------- A1 + A6 : en-tête (loupe) et rappels personnels sur l'accueil ---------- */
const RAP_DEMO = () => LS.get('st_demo_rap') || [{ id: 'r1', texte: 'Rappeler M. & Mme Ebongue pour les finitions', quand: new Date(Date.now() + 3 * 3600e3).toISOString(), client_id: 'c1' },
  { id: 'r2', texte: 'Déposer le DCE de l’immeuble', quand: new Date(Date.now() + 2 * 864e5).toISOString(), client_id: 'c2' }];
const RAPPELS = () => DEMO ? RAP_DEMO() : (S.rappels || []);
const rapQuand = d => { const x = new Date(d), j = Math.round((new Date(x.toDateString()) - new Date(new Date().toDateString())) / 864e5);
  return (j === 0 ? 'aujourd’hui' : j === 1 ? 'demain' : j === -1 ? 'hier' : x.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: j > 6 || j < 0 ? 'short' : undefined })) + ' à ' + x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
function carteRappels(){
  if (!DEMO && !S.rapOk) return '';
  const l = RAPPELS(); if (!l.length) return '';
  return `<div class="card rap"><h3>${PIC('activite')} Mes rappels <button class="mini" onclick="nouveauRappel()" title="Nouveau rappel">${PIC('crayon')}</button></h3>${l.slice(0, 4).map(r => { const c = (listeClients() || []).find(x => x.id === r.client_id);
    return `<div class="rap-l ${new Date(r.quand) < Date.now() ? 'passe' : ''}"><button class="rap-c" title="Marquer comme fait" onclick="rappelFait('${r.id}')"></button><div class="grow"><b>${esc(r.texte)}</b><span class="dim">${rapQuand(r.quand)}${c ? ' · ' + esc(c.nom) : ''}</span></div></div>`; }).join('')}${l.length > 4 ? `<div class="dim" style="font-size:12px;text-align:center">+ ${l.length - 4} autre(s)</div>` : ''}</div>`;
}
function rapRaccourci(b, k){
  const d = new Date();
  if (k === 'h1') d.setTime(Date.now() + 3600e3);
  if (k === 'soir') d.setHours(18, 0, 0, 0);
  if (k === 'demain'){ d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); }
  if (k === 'lundi'){ d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(8, 0, 0, 0); }
  $('#r-j').value = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); $('#r-h').value = d.toTimeString().slice(0, 5);
  document.querySelectorAll('#modal .pe').forEach(x => x.classList.toggle('on', x === b));
}
function nouveauRappel(){
  if (!DEMO && !S.rapOk){ toast('Rappels indisponibles : installer supabase/v120.sql'); return; }
  fenetre('Nouveau rappel', `<label>Me rappeler de<input id="r-t" maxlength="200" placeholder="Ex. : Rappeler M. Ebongue pour le devis"></label>
    <label>Client (facultatif)<select id="r-c" style="width:100%"><option value="">—</option>${(listeClients() || []).map(c => `<option value="${c.id}">${esc(c.nom)}</option>`).join('')}</select></label>
    <div style="display:flex;gap:8px"><label style="flex:1">Jour<input id="r-j" type="date" value="${aujourdhui()}"></label><label style="flex:1">Heure<input id="r-h" type="time" value="18:00"></label></div>
    <div class="puces-e" style="margin-top:8px"><button type="button" class="pe" onclick="rapRaccourci(this,'h1')">Dans 1 h</button><button type="button" class="pe on" onclick="rapRaccourci(this,'soir')">Ce soir</button><button type="button" class="pe" onclick="rapRaccourci(this,'demain')">Demain matin</button><button type="button" class="pe" onclick="rapRaccourci(this,'lundi')">Lundi</button></div>
    <p class="dim" style="font-size:12px;margin-top:10px">Une notification arrivera sur ton téléphone et ton ordinateur à l’heure choisie.</p>`,
    [{ t: 'Annuler', c: 'ghost' }, { t: 'Créer le rappel', garder: true, f: creerRappel }]);
  setTimeout(() => $('#r-t') && $('#r-t').focus(), 50);
}
async function creerRappel(){
  const t = $('#r-t').value.trim(), q = new Date($('#r-j').value + 'T' + ($('#r-h').value || '08:00'));
  if (!t){ toast('Écris le rappel'); return; }
  if (isNaN(q)){ toast('Date invalide'); return; }
  const corps = { texte: t, client_id: $('#r-c').value || null, quand: q.toISOString() };
  try {
    if (DEMO){ const l = RAP_DEMO(); l.push(Object.assign({ id: 'r' + Date.now() }, corps)); l.sort((a, b) => a.quand < b.quand ? -1 : 1); LS.set('st_demo_rap', l); }
    else { attente(true); await req('/rest/v1/rappels', { method: 'POST', body: corps }); S.rappels = await req('/rest/v1/rappels?select=*&fait=eq.false&order=quand'); }
    fermer(); render(); toast('Rappel créé · ' + rapQuand(corps.quand));
  } catch(e){ toast(e.message); } finally { attente(false); }
}
async function rappelFait(id){
  try {
    if (DEMO) LS.set('st_demo_rap', RAP_DEMO().filter(r => r.id !== id));
    else { await req('/rest/v1/rappels?id=eq.' + id, { method: 'PATCH', body: { fait: true } }); S.rappels = S.rappels.filter(r => r.id !== id); }
    vibrer(); render(); toast('Rappel fait');
  } catch(e){ toast(e.message); }
}
const _amProjets0 = amProjets;
amProjets = function(){
  return _amProjets0().replace('<button class="ib cloche"', `<button class="ib" title="Rechercher" onclick="ouvrirRecherche()">${PIC('loupe')}</button><button class="ib cloche"`)
    .replace('<div class="card hero">', carteRappels() + '<div class="card hero">');
};
const _ouvrirPlus1 = ouvrirPlus;
ouvrirPlus = function(){ _ouvrirPlus1(); const b = document.querySelectorAll('#modal .choix-plus'); if (b.length) b[b.length - 1].insertAdjacentHTML('afterend', `<button type="button" class="choix-plus" onclick="fermer();nouveauRappel()"><span class="cp-ic cp-d">${PIC('activite')}</span><span><b>Rappel</b><small>une notification pour toi, au jour et à l’heure voulus</small></span><span class="cp-fl">›</span></button>`); };

/* ---------- C3 : calendrier du projet (client, onglet Suivi) : échéances à payer et réunions ---------- */
const CAL = { m: 0 };
function evenementsProjet(p){
  const ev = [];
  p.echeances.forEach(e => { if (e.date && !e.paye) ev.push({ d: e.date, t: 'Échéance : ' + e.lib, s: F(e.montant), k: 'c-ech' }); });
  p.phases.forEach(f => { if (f.liv && f.av < 100) ev.push({ d: f.liv, t: 'Livraison : ' + f.n, s: f.liv < aujourdhui() ? 'délai dépassé' : 'délai de livraison', k: 'c-liv' }); });
  reunionsDe(p).forEach(r => { if (r.debut && r.statut !== 'annulee') ev.push({ d: r.debut.slice(0, 10), h: r.debut, duree: r.duree_min || 45, t: 'Réunion : ' + (r.objet || 'réunion'), s: new Date(r.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + (r.lien ? ' · en visio' : ''), k: 'c-reu' }); });
  return ev.sort((a, b) => a.d < b.d ? -1 : 1);
}
function calendrierProjet(p){
  const ev = evenementsProjet(p), a = aujourdhui(), t = new Date(a + 'T12:00'), d0 = new Date(t.getFullYear(), t.getMonth() + CAL.m, 1, 12);
  const ym = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0'), dec = (d0.getDay() + 6) % 7, nj = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const cases = []; for (let i = 0; i < dec; i++) cases.push('<span></span>');
  for (let j = 1; j <= nj; j++){ const k = ym + '-' + String(j).padStart(2, '0'), e = ev.filter(x => x.d === k);
    cases.push(`<span class="${k === a ? 'auj' : ''} ${e.length ? 'ev' : ''}">${j}${e.map(x => `<i class="${x.k}"></i>`).join('')}</span>`); }
  window._calEv = ev.filter(x => x.d >= a).slice(0, 4);
  return `<div class="card cal"><h3><button class="mini" onclick="CAL.m--;render()" title="Mois précédent">‹</button> Calendrier <small>${d0.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small> <button class="mini" onclick="CAL.m++;render()" title="Mois suivant">›</button></h3>
    <div class="cal-j">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${cases.join('')}</div>
    <div class="cal-leg"><span><i class="c-reu"></i>Réunion</span><span><i class="c-ech"></i>Échéance</span><span><i class="c-liv"></i>Livraison</span></div>
    ${_calEv.length ? _calEv.map((x, i) => { const dd = new Date(x.d + 'T12:00'); return `<div class="cal-l"><div class="cal-d ${x.k}"><small>${MOIS_C[dd.getMonth()].replace('.', '')}</small><b>${dd.getDate()}</b></div><div class="grow"><b>${esc(x.t)}</b><span class="dim">${esc(x.s)}</span></div><button class="mini" title="Ajouter à mon agenda" onclick="agendaUn(${i})">${PIC('reunions')}</button></div>`; }).join('')
      : '<p class="dim" style="font-size:12.5px;margin:8px 0 0">Aucune réunion, livraison ni échéance à venir.</p>'}
    ${_calEv.length > 1 && !window.Android ? `<button class="bt ghost large" style="margin-top:8px" onclick="agendaTout()">${PI('reunions')} Tout ajouter à mon agenda</button>` : ''}</div>`;
}
const icsDate = x => x.h ? new Date(x.h).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z' : x.d.replace(/-/g, '');
const icsFin = x => x.h ? new Date(new Date(x.h).getTime() + x.duree * 6e4).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z' : new Date(new Date(x.d + 'T12:00').getTime() + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
// un événement : Google Agenda (s'ouvre dans l'appli Agenda du téléphone)
function agendaUn(i){
  const x = _calEv[i]; if (!x) return;
  ouvrirLien('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(x.t) + '&dates=' + icsDate(x) + '/' + icsFin(x) + '&details=' + encodeURIComponent(x.s + ' · Smart Tribu Projets'));
}
// tous : fichier .ics (ordinateur)
function agendaTout(){
  const l = _calEv, e = s => String(s).replace(/[,;\\]/g, m => '\\' + m);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Smart Tribu//Projets//FR'].concat(...l.map((x, i) => ['BEGIN:VEVENT', 'UID:st' + Date.now() + i + '@smarttribu', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    (x.h ? 'DTSTART:' : 'DTSTART;VALUE=DATE:') + icsDate(x), (x.h ? 'DTEND:' : 'DTEND;VALUE=DATE:') + icsFin(x), 'SUMMARY:' + e(x.t), 'DESCRIPTION:' + e(x.s), 'END:VEVENT']), 'END:VCALENDAR').join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'calendrier_projet.ics'; document.body.appendChild(a); a.click(); a.remove();
}
const _cvSuivi0 = cvSuivi;
cvSuivi = function(p){ return calendrierProjet(p) + (DEMO || S.ptOk ? `<button class="card cv-partage" onclick="partagerProjet()"><span class="fc-li">${PIC('envoyer')}</span><span class="grow" style="text-align:left"><b>Partager mon projet</b><span class="dim" style="display:block">Un lien pour un proche, en lecture seule</span></span><span class="chev">›</span></button>` : '') + _cvSuivi0(p); };

/* ---------- démo ---------- */
if (DEMO) setTimeout(() => { const o = QS.get('ouvre2');
  if (o === 'cal'){ CV.onglet = 'suivi'; render(); }
  if (o === 'rech') ouvrirRecherche('ebo'); if (o === 'rappel') nouveauRappel(); if (o === 'relance') relancerTous(); }, 0);
const _fermer0 = fermer; fermer = function(){ $('#modal').classList.remove('haut', 'plein'); _fermer0(); };

/* ---------- C7 : partager son projet (un lien par personne, verrouillé sur le 1er téléphone, lecture seule, sans code) ---------- */
const PT_DEMO = () => LS.get('st_demo_pt') || [{ id: 'pt1', nom: 'Mme Ebongue (épouse)', voit_plans: true, voit_paiements: false, jeton: 'demo1', ouvert_le: new Date(Date.now() - 5 * 3600e3).toISOString(), appareil_nom: 'Samsung Galaxy A14', expire_le: '2027-01-07', coupe: false }];
const PARTAGES = () => (DEMO ? PT_DEMO() : (S.partages || [])).filter(x => !x.coupe && new Date(x.expire_le) > Date.now() && (DEMO || x.projet_id === P().id));
const lienPartage = j => URL_SITE + '?partage=' + j;
function partagerProjet(){
  const l = PARTAGES();
  fenetre('Partager mon projet', `<p class="dim" style="margin:0 0 10px">Créez un lien pour un proche : il suit le projet <b>sans compte</b> et <b>sans rien pouvoir modifier ni payer</b>. Chaque lien ne marche que sur le <b>premier téléphone</b> qui l’ouvre, pendant 30 jours.</p>
    ${l.map(x => `<div class="pt-l"><span class="pt-av">${ini2(x.nom)}</span><div class="grow"><b>${esc(x.nom)}</b><span class="dim">${x.ouvert_le ? `<i class="pt-vert"></i>ouvert ${ilYa(x.ouvert_le)}${x.appareil_nom ? ' · ' + esc(x.appareil_nom) : ''}` : 'pas encore ouvert'} · expire le ${D(x.expire_le)}</span><span class="pt-voit"><span class="chip">Avancement</span>${x.voit_plans ? '<span class="chip">Plans</span>' : ''}${x.voit_paiements ? '<span class="chip">Paiements</span>' : ''}</span></div>
      <div style="display:flex;flex-direction:column;gap:4px">${x.ouvert_le ? '' : `<button class="bt ghost petit" onclick="envoyerPartage('${x.jeton}','${esc(x.nom).replace(/'/g, '')}')">Renvoyer</button>`}<button class="bt ghost petit" onclick="couperPartage('${x.id}')">Couper</button></div></div>`).join('')}
    <div class="pt-new"><b>Nouveau lien</b>
      <label>Pour qui ?<input id="pt-nom" maxlength="80" placeholder="Ex. : Mme Ebongue (épouse)"></label>
      <div class="pt-q">Ce qu’il verra</div>
      <label class="interr"><span class="grow"><b>Avancement et étapes</b><span class="dim">toujours</span></span><input type="checkbox" class="sw-in" checked disabled></label>
      <label class="interr"><span class="grow"><b>Plans et documents débloqués</b></span><input id="pt-plans" type="checkbox" class="sw-in" checked></label>
      <label class="interr"><span class="grow"><b>Paiements</b><span class="dim">montants et échéances</span></span><input id="pt-pay" type="checkbox" class="sw-in"></label></div>`,
    [{ t: 'Fermer', c: 'ghost' }, { t: WA_PLEIN + ' Créer et envoyer', garder: true, f: creerPartage }]);
}
async function creerPartage(){
  const nom = $('#pt-nom').value.trim(); if (!nom){ toast('Indiquez pour qui est le lien'); return; }
  const corps = { projet_id: P().id, nom, voit_plans: $('#pt-plans').checked, voit_paiements: $('#pt-pay').checked };
  try {
    let x;
    if (DEMO){ x = Object.assign({ id: 'pt' + Date.now(), jeton: 'demo' + Date.now(), ouvert_le: null, appareil_nom: '', expire_le: new Date(Date.now() + 30 * 864e5).toISOString(), coupe: false }, corps); const l = PT_DEMO(); l.unshift(x); LS.set('st_demo_pt', l); }
    else { attente(true); x = (await req('/rest/v1/partages', { method: 'POST', body: corps, headers: { Prefer: 'return=representation' } }))[0]; S.partages.unshift(x); }
    fermer(); envoyerPartage(x.jeton, nom);
  } catch(e){ toast(e.message); } finally { attente(false); }
}
function envoyerPartage(jeton, nom){
  const t = `Bonjour, je vous partage l’avancement de mon projet « ${P().nom} » (Smart Tribu Projets). Ouvrez ce lien sur VOTRE téléphone : il ne marchera que sur le premier appareil qui l’ouvre.\n${lienPartage(jeton)}`;
  ouvrirLien('https://wa.me/?text=' + encodeURIComponent(t));
  toast('Lien pour ' + nom + ' prêt à envoyer');
}
function couperPartage(id){
  fenetre('Couper ce lien ?', '<p class="dim">La personne ne pourra plus voir le projet. Vous pourrez lui créer un nouveau lien.</p>', [{ t: 'Annuler', c: 'ghost' }, { t: 'Couper le lien', c: 'rouge', f: async () => {
    try { if (DEMO) LS.set('st_demo_pt', PT_DEMO().map(x => x.id === id ? Object.assign(x, { coupe: true }) : x));
      else { await req('/rest/v1/partages?id=eq.' + id, { method: 'PATCH', body: { coupe: true } }); S.partages = S.partages.filter(x => x.id !== id); }
      toast('Lien coupé'); setTimeout(partagerProjet, 60); } catch(e){ toast(e.message); } } }]);
}

/* ---- vue publique d'un lien (?partage=JETON) : sans compte, lecture seule ---- */
function appareilId(){ let a = LS.get('st_appareil'); if (!a || a.length < 16){ a = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); LS.set('st_appareil', a); } return a; }
function nomAppareil(){ const u = navigator.userAgent, m = u.match(/;\s*([^;()]+?)\s+Build\//) || u.match(/\(([^;)]+);/); return (m ? m[1] : 'Navigateur').trim().slice(0, 60); }
const PT = { d: null };
function vuePartage(err){
  if (err) return `<div class="pt-vue pt-ko"><div class="tuile-c">${tuile(64)}</div>${PIC('alerte')}<h2>${err === 'autre_appareil' ? 'Lien déjà utilisé sur un autre téléphone' : err === 'charge' ? 'Chargement…' : 'Lien expiré ou coupé'}</h2>
    <p>${err === 'autre_appareil' ? 'Ce lien de partage a été ouvert pour la première fois sur un autre appareil. Pour des raisons de sécurité, il ne fonctionne que sur celui-là.' : err === 'charge' ? '' : 'Ce lien n’est plus valable.'}</p>${err === 'charge' ? '' : '<p class="dim">Demandez à la personne qui vous l’a envoyé de vous créer votre propre lien.</p>'}</div>`;
  const d = PT.d, ph = d.phases || [], avg = ph.length ? Math.round(ph.reduce((s, f) => s + (+f.avancement || 0), 0) / ph.length) : 0, enc = ph.find(f => f.avancement > 0 && f.avancement < 100);
  return `<div class="pt-vue"><div class="pt-bandeau">${PIC('clients')}<span>Partagé par <b>${esc(d.client || 'le client')}</b> avec <b>${esc(d.nom)}</b> · lecture seule</span></div>
    <div class="card hero cv-hero"><span class="badge"><i></i>PROJET</span><h1 class="grad">${esc(d.projet.nom)}</h1><div class="lieu">${esc(d.projet.lieu || '')}${d.projet.programme ? ' · ' + esc(d.projet.programme) : ''}</div>
      <div class="rond">${anneau(avg, 76)}<div><div class="pc">${avg} %</div><span class="cv-chip">${avg >= 100 ? 'Terminé' : 'En cours' + (enc ? ' · ' + esc(enc.nom) : '')}</span></div></div></div>
    <div class="card"><h3>Étapes</h3>${ph.map(f => `<div class="am-ln" style="padding:5px 0"><span>${esc(f.nom)}</span><b style="color:${f.avancement >= 100 ? '#99f6e4' : f.avancement ? 'var(--cream)' : 'var(--muted)'}">${f.avancement} %</b></div>`).join('')}</div>
    ${(d.documents || []).length ? `<div class="card"><h3>Plans et documents</h3>${d.documents.map(x => `<button class="ligne" style="width:100%;text-align:left" onclick="ouvrirPartageDoc('${x.id}','${esc(x.titre).replace(/'/g, ' ')}')"><div class="icone">${I.pdf}</div><div class="grow"><div class="titre">${esc(x.titre)}</div><div class="dim">${x.taille ? taille(x.taille) : ''}</div></div><span class="chev">›</span></button>`).join('')}</div>` : ''}
    ${(d.echeances || []).length ? `<div class="card"><h3>Paiements</h3>${d.echeances.map(e => `<div class="am-ln" style="padding:5px 0"><span>${esc(e.libelle)}<small class="dim" style="display:block">${e.paye_le ? 'payée le ' + D(e.paye_le) : 'prévue ' + D(e.date)}</small></span><b style="color:${e.paye_le ? '#99f6e4' : 'var(--cream)'}">${F(e.montant)}</b></div>`).join('')}</div>` : ''}
    <p class="dim" style="text-align:center;font-size:12px">Lien valable sur ce téléphone jusqu’au ${D(d.expire_le)}</p></div>`;
}
async function ouvrirPartageDoc(id, titre){
  if (DEMO){ toast('Démo : le PDF « ' + titre + ' » s’ouvrirait ici'); return; }
  try { attente(true);
    const r = await req('/functions/v1/r2', { method: 'POST', auth: false, headers: { Authorization: 'Bearer ' + C.cle }, body: { action: 'lire_partage', jeton: QS.get('partage'), appareil: appareilId(), doc: id } });
    attente(false);
    if (window.lirePdf){ try { await lirePdf(r.url, titre, r.url); } catch(x){ ouvrirLien(r.url); } } else ouvrirLien(r.url);
  } catch(e){ toast(e.message || 'Document indisponible'); } finally { attente(false); }
}
function montrerPartage(err){ const a = document.getElementById('app'); a.innerHTML = vuePartage(err); document.querySelectorAll('nav').forEach(n => n.remove()); }
if (QS.get('partage')){
  render = () => montrerPartage(PT.d ? null : PT.err || 'charge');   // aucune autre page dans ce mode
  montrerPartage('charge');
  (async () => {
    if (DEMO){ const p = S.projets[0]; PT.d = { nom: 'Mme Ebongue (épouse)', client: p.client.nom, expire_le: '2027-01-07', projet: { nom: p.nom, lieu: p.lieu, programme: p.programme },
      phases: p.phases.map(f => ({ nom: f.n, avancement: f.av })), documents: p.docs.filter(d => libre(p, d)).slice(0, 4).map(d => ({ id: d.id, titre: d.t, taille: 2.4e6 })), echeances: [] };
      if (QS.get('partage') === 'refus') { PT.d = null; PT.err = 'autre_appareil'; } }
    else try { const r = await req('/rest/v1/rpc/lire_partage', { method: 'POST', auth: false, headers: { Authorization: 'Bearer ' + C.cle }, body: { p_jeton: QS.get('partage'), p_appareil: appareilId(), p_appareil_nom: nomAppareil() } });
      if (r && r.erreur) PT.err = r.erreur; else PT.d = r; } catch(e){ PT.err = 'introuvable'; }
    render();
  })();
}

/* ---------- C6 : affichage (thème sombre / clair, taille du texte) dans les Réglages du client ---------- */
function appliquerAffichage(){
  const th = QS.get('theme') || LS.get('st_theme') || 'sombre', ta = +(QS.get('taille') || LS.get('st_taille') || 1);
  document.documentElement.classList.toggle('clair', th === 'clair');
  try { if (window.Android && Android.barres) Android.barres(th === 'clair'); } catch(e){}
  document.documentElement.style.setProperty('--zoom', [1, 1.15, 1.3][ta - 1] || 1);
}
function blocAffichage(){
  const th = QS.get('theme') || LS.get('st_theme') || 'sombre', ta = +(QS.get('taille') || LS.get('st_taille') || 1);
  const seg = (k, v, l, on) => `<button class="${on ? 'on' : ''}" onclick="LS.set('${k}', ${typeof v === 'number' ? v : `'${v}'`});appliquerAffichage();reglagesClient()">${l}</button>`;
  return `<div class="aff"><div class="aff-t">Affichage</div>
    <div class="aff-l"><span>Thème</span><div class="seg">${seg('st_theme', 'sombre', 'Sombre', th !== 'clair')}${seg('st_theme', 'clair', 'Clair', th === 'clair')}</div></div>
    <div class="aff-l"><span>Taille du texte</span><div class="seg seg-a">${seg('st_taille', 1, '<span style="font-size:13px">A</span>', ta === 1)}${seg('st_taille', 2, '<span style="font-size:17px">A</span>', ta === 2)}${seg('st_taille', 3, '<span style="font-size:21px">A</span>', ta === 3)}</div></div>
    <p class="aff-ex">Aperçu : <b>Remise de l’APD · 1 300 000 F</b></p></div>`;
}
const _reglagesClient0 = reglagesClient;
reglagesClient = function(){ _reglagesClient0(); const h = document.querySelector('#modal .card > h3'); if (h) h.insertAdjacentHTML('afterend', blocAffichage()); };
appliquerAffichage();
if (DEMO && QS.get('ouvre4') === 'reglages') setTimeout(() => reglagesClient(), 40);

/* ---------- interrupteur clair / sombre (inspiré du modèle d'Hermann, couleurs Smart Tribu), sur toutes les interfaces ---------- */
const SOLEIL = '<svg viewBox="0 0 24 24" class="it-sol"><circle cx="12" cy="12" r="4.6"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/></svg>';
const LUNE = '<svg viewBox="0 0 40 24" class="it-lune"><path d="M17 4.5a8 8 0 1 0 6.5 12.6A7 7 0 0 1 17 4.5z"/><path class="et" d="M27 7.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6zM8 3.5l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4zM31 15.5l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4zM11 19.5l.3.8.8.3-.8.3-.3.8-.3-.8-.8-.3.8-.3z"/></svg>';
const themeActuel = () => QS.get('theme') || LS.get('st_theme') || 'sombre';
function interTheme(){
  const s = themeActuel() !== 'clair';
  return `<button class="it ${s ? 'sombre' : 'clair'}" role="switch" aria-checked="${s}" title="${s ? 'Passer en mode clair' : 'Passer en mode sombre'}" onclick="basculerTheme(this)"><span class="it-dec">${s ? LUNE : SOLEIL}</span><span class="it-bouton"></span></button>`;
}
function basculerTheme(b){
  const s = themeActuel() !== 'clair'; LS.set('st_theme', s ? 'clair' : 'sombre');
  b.classList.toggle('sombre', !s); b.classList.toggle('clair', s); b.querySelector('.it-dec').innerHTML = s ? SOLEIL : LUNE;
  setTimeout(() => { appliquerAffichage(); render(); }, 260);
}
const ligneTheme = () => `<div class="aff-l aff-th"><span><b>Mode ${themeActuel() === 'clair' ? 'clair' : 'sombre'}</b><small>pour tout l’affichage</small></span>${interTheme()}</div>`;
blocAffichage = function(){
  const ta = +(QS.get('taille') || LS.get('st_taille') || 1);
  const seg = (v, l) => `<button class="${ta === v ? 'on' : ''}" onclick="LS.set('st_taille', ${v});appliquerAffichage();reglagesClient()">${l}</button>`;
  return `<div class="aff"><div class="aff-t">Affichage</div>${ligneTheme()}
    <div class="aff-l"><span><b>Taille du texte</b></span><div class="seg seg-a">${seg(1, '<span style="font-size:13px">A</span>')}${seg(2, '<span style="font-size:17px">A</span>')}${seg(3, '<span style="font-size:21px">A</span>')}</div></div></div>`;
};
const _amCompte1 = amCompte;
amCompte = function(){ _amCompte1(); const h = document.querySelector('#modal .card > h3'); if (h) h.insertAdjacentHTML('afterend', `<div class="aff">${ligneTheme()}</div>`); };
if (DEMO && QS.get('ouvre4') === 'compte') setTimeout(() => amCompte(), 40);
if (DEMO && QS.get('ouvre4') === 'inter') setTimeout(() => { document.getElementById('app').innerHTML = `<div class="it-demo"><div>${interTheme()}<small>sombre</small></div><div class="clair-l">${interTheme().replace('it sombre', 'it clair').replace(LUNE, SOLEIL)}<small>clair</small></div></div>`; document.querySelectorAll('nav').forEach(n => n.remove()); }, 60);

/* ---------- C2 : remarques posées sur le plan (lecteur PDF) : le client pose, l'architecte répond et change le statut ---------- */
const REM = { doc: null, mode: false, tmp: null };
const REM_DEMO = () => LS.get('st_demo_rem') || [];
const REMS = () => (DEMO ? REM_DEMO() : (S.remarques || [])).filter(r => r.document_id === REM.doc).sort((a, b) => a.cree_le < b.cree_le ? -1 : 1);
const remOk = () => REM.doc && (DEMO || S.remOk);
const remArchi = () => DEMO ? vueDemo !== 'client' : S.role === 'architecte';
const REM_ST = { nouvelle: ['Nouvelle', 'du'], encours: ['En cours', 'du'], traitee: ['Traitée', 'ok'] };
const _ouvrirDoc120 = ouvrirDoc; ouvrirDoc = function(id){ REM.doc = id; REM.mode = false; return _ouvrirDoc120(id); };
const _lireDocArchi120 = lireDocArchi; lireDocArchi = function(id, ev){ REM.doc = id; REM.mode = false; return _lireDocArchi120(id, ev); };
const _lirePdf120 = lirePdf;
lirePdf = function(url, titre, dl){
  if (QS.get('partage')) REM.doc = null;
  const pr = _lirePdf120(url, titre, dl);              // la barre du lecteur est déjà créée (partie synchrone)
  barreRem();
  const c = $('#lc-pages'); if (c) c.addEventListener('click', poserRemarque);
  return pr;
};
const _mettreEnPage120 = mettreEnPage; mettreEnPage = async function(g){ await _mettreEnPage120(g); pinsRem(); };
const _fermerLecteur120 = fermerLecteur; fermerLecteur = function(s){ REM.doc = null; REM.mode = false; return _fermerLecteur120(s); };
function barreRem(){
  const b = document.querySelector('#lecteur .lc-barre'); if (!b) return;
  const x = b.querySelector('.lc-rem'); if (x) x.remove();
  const ai = document.querySelector('#lecteur .lc-aide'); if (ai) ai.remove();
  if (!remOk()) return;
  const n = REMS().length, nv = REMS().filter(r => r.statut !== 'traitee').length;
  b.lastElementChild.insertAdjacentHTML('beforebegin', `<button class="ib lc-rem ${REM.mode ? 'on' : ''}" title="Remarques sur le plan" onclick="listeRemarques()">${PIC('crayon')}${n ? `<i class="lc-rem-n">${nv || n}</i>` : ''}</button>`);
  if (REM.mode) b.insertAdjacentHTML('afterend', `<div class="lc-aide">${PIC('crayon')} Touchez le plan à l’endroit voulu <button onclick="modeRem(false)">Annuler</button></div>`);
}
function pinsRem(){
  document.querySelectorAll('#lecteur .pin').forEach(p => p.remove());
  if (!remOk()) return;
  REMS().forEach((r, i) => { const pg = document.querySelector(`#lecteur .lc-page[data-n="${r.page}"]`);
    if (pg) pg.insertAdjacentHTML('beforeend', `<button class="pin ${r.statut === 'traitee' ? 'fait' : r.statut === 'nouvelle' ? '' : 'cours'}" style="left:${r.x * 100}%;top:${r.y * 100}%" onclick="event.stopPropagation();voirRemarque('${r.id}')"><span>${i + 1}</span></button>`); });
  if (REM.tmp){ const pg = document.querySelector(`#lecteur .lc-page[data-n="${REM.tmp.page}"]`); if (pg) pg.insertAdjacentHTML('beforeend', `<span class="pin neuf" style="left:${REM.tmp.x * 100}%;top:${REM.tmp.y * 100}%"><span>+</span></span>`); }
}
function modeRem(on){ REM.mode = on; REM.tmp = null; barreRem(); pinsRem(); if (on) fermer(); }
function poserRemarque(ev){
  if (!REM.mode) return;
  const pg = ev.target.closest('.lc-page'); if (!pg) return;
  const r = pg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  REM.tmp = { page: +pg.dataset.n, x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4 }; pinsRem();
  fenetre('Remarque à cet endroit', `<p class="dim" style="margin:0 0 8px">Page ${REM.tmp.page} · votre architecte la verra sur son plan.</p><textarea id="rem-t" maxlength="1000" style="width:100%;min-height:90px" placeholder="Ex. : Peut-on ajouter un îlot dans la cuisine ?"></textarea>`,
    [{ t: 'Annuler', c: 'ghost', f: () => { REM.tmp = null; pinsRem(); } }, { t: 'Envoyer à l’architecte', garder: true, f: envoyerRemarque }]);
  setTimeout(() => $('#rem-t') && $('#rem-t').focus(), 50);
}
async function envoyerRemarque(){
  const t = $('#rem-t').value.trim(); if (!t){ toast('Écrivez votre remarque'); return; }
  const corps = Object.assign({ document_id: REM.doc, texte: t }, REM.tmp);
  try {
    if (DEMO){ const l = REM_DEMO(); l.push(Object.assign({ id: 'rm' + Date.now(), auteur: 'client', reponse: '', statut: 'nouvelle', cree_le: new Date().toISOString() }, corps)); LS.set('st_demo_rem', l); }
    else { attente(true); const x = await req('/rest/v1/remarques', { method: 'POST', body: corps, headers: { Prefer: 'return=representation' } }); S.remarques.push(x[0]); }
    fermer(); REM.tmp = null; REM.mode = false; barreRem(); pinsRem(); toast('Remarque envoyée à votre architecte');
  } catch(e){ toast(e.message); } finally { attente(false); }
}
const remAuteur = r => DEMO ? (r.auteur === 'client' ? (remArchi() ? 'Le client' : 'Vous') : 'Architecte') : (S.moi && r.auteur === S.moi.id ? 'Vous' : remArchi() ? 'Le client' : 'Architecte');
function ligneRem(r, i){
  const st = REM_ST[r.statut] || REM_ST.nouvelle;
  return `<button class="ann-r" style="width:100%;text-align:left" onclick="voirRemarque('${r.id}')"><span class="pin p">${i + 1}</span><div class="grow"><b>${esc(r.texte)}</b><span class="dim">${remAuteur(r)} · ${D(r.cree_le)} · page ${r.page}</span>${r.reponse ? `<span class="rep">Réponse : ${esc(r.reponse)}</span>` : ''}</div><span class="chip ${st[1]}">${st[0]}</span></button>`;
}
function listeRemarques(){
  const l = REMS();
  fenetre('Remarques sur ce plan', (l.length ? l.map(ligneRem).join('') : `<p class="dim">Aucune remarque pour l’instant.${remArchi() ? ' Le client peut en poser depuis son appli, en touchant le plan.' : ''}</p>`),
    remArchi() ? [{ t: 'Fermer', c: 'ghost' }] : [{ t: 'Fermer', c: 'ghost' }, { t: PI('crayon') + ' Poser une remarque', f: () => setTimeout(() => modeRem(true), 0) }]);
}
function voirRemarque(id){
  const l = REMS(), i = l.findIndex(r => r.id === id), r = l[i]; if (!r) return;
  const st = REM_ST[r.statut] || REM_ST.nouvelle;
  if (remArchi()){
    fenetre('Remarque n° ' + (i + 1), `<p style="margin:0 0 4px"><b>${esc(r.texte)}</b></p><p class="dim" style="margin:0 0 10px;font-size:12px">${remAuteur(r)} · ${D(r.cree_le)} · page ${r.page}</p>
      <label>Votre réponse<textarea id="rem-rep" maxlength="1000" style="width:100%;min-height:70px" placeholder="Ex. : fait dans la V2, +1,20 m">${esc(r.reponse || '')}</textarea></label>
      <div class="seg" style="margin-top:8px" id="rem-st">${Object.entries(REM_ST).map(([k, v]) => `<button type="button" class="${r.statut === k ? 'on' : ''}" data-k="${k}" onclick="this.parentNode.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===this))">${v[0]}</button>`).join('')}</div>`,
      [{ t: 'Fermer', c: 'ghost' }, { t: 'Enregistrer', garder: true, f: () => repondreRemarque(id) }]);
    return;
  }
  const bt = [{ t: 'Fermer', c: 'ghost' }];
  if (r.statut === 'nouvelle' && remAuteur(r) === 'Vous') bt.push({ t: 'Supprimer', c: 'ghost', f: () => supprimerRemarque(id) });
  fenetre('Remarque n° ' + (i + 1), `<p style="margin:0 0 4px"><b>${esc(r.texte)}</b></p><p class="dim" style="margin:0 0 10px;font-size:12px">${remAuteur(r)} · ${D(r.cree_le)} · <span class="chip ${st[1]}">${st[0]}</span></p>${r.reponse ? `<div class="ann-r"><span class="rep" style="margin:0">Réponse de l’architecte : ${esc(r.reponse)}</span></div>` : '<p class="dim">Pas encore de réponse.</p>'}`, bt);
}
async function repondreRemarque(id){
  const corps = { reponse: $('#rem-rep').value.trim(), statut: ($('#rem-st .on') || {}).dataset ? $('#rem-st .on').dataset.k : 'encours' };
  try {
    if (DEMO) LS.set('st_demo_rem', REM_DEMO().map(r => r.id === id ? Object.assign(r, corps) : r));
    else { attente(true); await req('/rest/v1/remarques?id=eq.' + id, { method: 'PATCH', body: corps }); Object.assign(S.remarques.find(r => r.id === id) || {}, corps); }
    fermer(); barreRem(); pinsRem(); toast('Réponse envoyée au client');
  } catch(e){ toast(e.message); } finally { attente(false); }
}
async function supprimerRemarque(id){
  try {
    if (DEMO) LS.set('st_demo_rem', REM_DEMO().filter(r => r.id !== id));
    else { await req('/rest/v1/remarques?id=eq.' + id, { method: 'DELETE' }); S.remarques = S.remarques.filter(r => r.id !== id); }
    barreRem(); pinsRem(); toast('Remarque supprimée');
  } catch(e){ toast(e.message); }
}

/* ---------- version ordinateur (Windows / navigateur) : même contenu que le téléphone ---------- */
const _rArchiBureau120 = rArchiBureau;
rArchiBureau = function(){
  let h = _rArchiBureau120();
  h = h.replace('<button class="mini" title="Compte" onclick="amCompte()">', `<button class="mini" title="Rechercher" onclick="ouvrirRecherche()">${PIC('loupe')}</button><button class="mini" title="Compte" onclick="amCompte()">`);
  if (M.page === 'projets' || M.page === 'projet'){ const extra = (window.carteMaj ? carteMaj() : '') + carteRappels(); if (extra) h = h.replace('<main class="main">', '<main class="main">' + extra); }
  return h;
};

/* 1.20 : icônes d'activité manquantes (le rappel s'affichait avec un simple point) */
(function(){
  const horloge = '<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M5 3 2 6M19 3l3 3"/></svg>';
  Object.assign(ICO_ACT, { rappel: horloge, paiement: PIC('valide'), document: PIC('documents'), facture: PIC('documents'), message: PIC('envoyer') });
})();

/* 1.20 : la frontière de la barre d'état n'apparaît qu'en défilant */
(function(){
  let f = null;
  const maj = () => { const d = window.scrollY > 4; if (d !== f){ f = d; document.documentElement.classList.toggle('defile', d); } };
  window.addEventListener('scroll', maj, { passive: true }); maj();
})();

/* 1.20 : fond de la barre d'état = copie des halos de la page, synchronisés (aucune cassure de couleur) */
(function(){
  const b = document.createElement('div'); b.id = 'barre-fond';
  const origs = [...document.querySelectorAll('body > .glow')];
  const copies = origs.map(g => { const c = g.cloneNode(); b.appendChild(c); return c; });
  document.body.appendChild(b);
  const sync = () => origs.forEach((g, i) => { try { const a = g.getAnimations()[0], c = copies[i].getAnimations()[0]; if (a && c) c.currentTime = a.currentTime; } catch(e){} });
  sync(); setTimeout(sync, 0); requestAnimationFrame(sync); setInterval(sync, 3000); window._syncBarre = sync;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
})();

/* 1.20 : le site se met à jour tout seul. À chaque retour dans l'appli (et toutes les 5 min),
   on relit index.html sans cache ; si la version des fichiers a changé, on recharge la page (hors fenêtre ou saisie en cours). */
(function(){
  const s = document.querySelector('script[src*="ajouts120b.js"]'); const m = s && s.src.match(/[?&]v=([^&]+)/); if (!m) return;
  const actuelle = m[1]; let enCours = false;
  async function verifier(){
    if (enCours || document.hidden || navigator.onLine === false) return; enCours = true;
    try {
      const r = await fetch('index.html?maj=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      const t = await r.text(); const v = (t.match(/ajouts120b\.js\?v=([^"'&]+)/) || [])[1];
      if (!v || v === actuelle) return;
      const occupe = document.querySelector('#modal.on, #lecteur.on, #charge') || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
      if (occupe) return;
      location.reload();
    } catch(e){} finally { enCours = false; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });
  setInterval(verifier, 5 * 60 * 1000); setTimeout(verifier, 8000);
})();

/* 1.20 : tableau de bord des encaissements informatif et cliquable.
   Chaque case ouvre la liste des échéances concernées ; chaque barre ouvre les encaissements du mois ;
   quand une case vaut 0, elle dit quand même quelque chose (dernier encaissement, prochaine échéance). */
const FC = n => n >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' k' : n ? String(Math.round(n)) : '';
function tbTous(){ const t = []; S.projets.forEach(p => p.echeances.forEach(e => t.push({ p, e }))); return t; }
function tbListe(titre, l, payeV, vide){
  window._tbL = l;
  const lig = (x, i) => `<div class="ligne" onclick="fermer();amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.client.nom)} · ${esc(x.e.lib)}</div><div class="dim">${esc(x.p.nom)} · ${payeV ? 'payé le ' + D(x.e.paye) + (x.e.mode ? ' · ' + esc(x.e.mode) : '') : (x.e.date ? (x.e.date < aujourdhui() ? 'prévue le ' + D(x.e.date) + ' · retard de ' + (-cvJours(x.e.date)) + ' j' : 'avant le ' + D(x.e.date)) : 'date à définir')}</div></div><b class="num">${F(x.e.montant)}</b></div>`;
  const total = l.reduce((s, x) => s + x.e.montant, 0);
  fenetre(titre, (l.length ? `<div class="dim" style="margin:-4px 0 8px">${l.length} échéance(s) · total ${F(total)}</div>` + l.map(lig).join('') + '<p class="dim" style="font-size:11.5px;text-align:center;margin:8px 0 0">Touchez une ligne pour ouvrir les paiements du projet</p>' : `<p class="dim">${vide}</p>`), [{ t: 'Fermer', c: 'ghost' }]);
}
function tbMois(k){
  const l = tbTous().filter(x => x.e.paye && String(x.e.paye).slice(0, 7) === k).sort((a, b) => a.e.paye < b.e.paye ? 1 : -1);
  const m = new Date(k + '-15T12:00');
  tbListe('Encaissé en ' + m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), l, true, 'Aucun encaissement ce mois-là.');
}
function tbBientot(){
  const a = aujourdhui(), d30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  tbListe('À encaisser sous 30 jours', tbTous().filter(x => !x.e.paye && x.e.date && x.e.date >= a && x.e.date <= d30).sort((x, y) => x.e.date < y.e.date ? -1 : 1), false, 'Aucune échéance dans les 30 prochains jours.');
}
function tbRetard(){ tbListe('Échéances en retard', retards().sort((x, y) => x.e.date < y.e.date ? -1 : 1), false, 'Aucun retard : tous les clients sont à jour.'); }
tableauMois = function(){
  const a = aujourdhui(), mois = a.slice(0, 7), d30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), tous = tbTous();
  const encMois = k => tous.filter(x => x.e.paye && String(x.e.paye).slice(0, 7) === k).reduce((s, x) => s + x.e.montant, 0);
  const d = new Date(a + 'T12:00'), kPrec = new Date(d.getFullYear(), d.getMonth() - 1, 15).toISOString().slice(0, 7);
  const enc = encMois(mois), prec = encMois(kPrec), r = retards();
  const bientot = tous.filter(x => !x.e.paye && x.e.date && x.e.date >= a && x.e.date <= d30);
  const dernier = tous.filter(x => x.e.paye).sort((x, y) => x.e.paye < y.e.paye ? 1 : -1)[0];
  const prochaine = tous.filter(x => !x.e.paye && x.e.date && x.e.date >= a).sort((x, y) => x.e.date < y.e.date ? -1 : 1)[0];
  const sansDate = tous.filter(x => !x.e.paye && !x.e.date);
  const nbMois = tous.filter(x => x.e.paye && String(x.e.paye).slice(0, 7) === mois).length;
  const ecart = enc - prec;
  const s1 = nbMois ? `${nbMois} paiement(s) · ${ecart === 0 ? 'comme' : (ecart > 0 ? '+' : '−') + FC(Math.abs(ecart)) + ' vs'} ${MOIS_C[new Date(kPrec + '-15').getMonth()]}`
    : dernier ? `dernier : ${FC(dernier.e.montant)} le ${new Date(String(dernier.e.paye).slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : 'aucun paiement reçu';
  const s2 = bientot.length ? `${bientot.length} échéance(s)` : prochaine ? `prochaine le ${new Date(prochaine.e.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : sansDate.length ? `${sansDate.length} sans date` : 'rien en attente';
  const s3 = r.length ? `${r.length} échéance(s)` : 'tous à jour';
  const barres = [];
  for (let i = 5; i >= 0; i--){ const m = new Date(d.getFullYear(), d.getMonth() - i, 15), k = m.toISOString().slice(0, 7); barres.push({ k, l: MOIS_C[m.getMonth()], v: encMois(k), on: i === 0 }); }
  const mx = Math.max(...barres.map(b => b.v), 1), tot6 = barres.reduce((s, b) => s + b.v, 0);
  return `<div class="card tb-mois"><div class="am-ln"><div class="k">Tableau de bord · ${new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</div></div>
    <div class="tb-k">
      <div class="tb-c" role="button" onclick="tbMois('${mois}')"><small>Encaissé ce mois</small><b class="num" style="color:#99f6e4">${F(enc)}</b><span>${s1}</span><em>›</em></div>
      <div class="tb-c" role="button" onclick="${bientot.length || !prochaine ? 'tbBientot()' : `fermer();amProjet('${prochaine.p.id}','paiements')`}"><small>À encaisser sous 30 j</small><b class="num" style="color:#fde68a">${F(bientot.reduce((s, x) => s + x.e.montant, 0))}</b><span>${s2}</span><em>›</em></div>
      <div class="tb-c ${r.length ? 'rouge' : ''}" role="button" onclick="tbRetard()"><small>En retard</small><b class="num">${F(r.reduce((s, x) => s + x.e.montant, 0))}</b><span>${s3}</span><em>›</em></div></div>
    <div class="tb-g">${barres.map(b => `<div class="tb-b ${b.on ? 'on' : ''}" role="button" onclick="tbMois('${b.k}')"><u>${FC(b.v)}</u><i style="height:${b.v ? Math.max(6, b.v / mx * 78) : 3}%"></i><small>${b.l}</small></div>`).join('')}</div>
    <div class="dim" style="font-size:11px;text-align:center;margin-top:4px">${tot6 ? `${F(tot6)} encaissés sur 6 mois · touchez un mois pour le détail` : 'Aucun encaissement sur les 6 derniers mois'}</div></div>
  ${r.length ? `<div class="card tb-ret"><h3 style="color:#fda4af">${PIC('alerte')} ${r.length} échéance(s) en retard</h3>${r.map(x => `<div class="ligne" onclick="amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.client.nom)} · ${esc(x.e.lib)}</div><div class="dim">prévue le ${D(x.e.date)} · retard de ${-cvJours(x.e.date)} j</div></div><b class="num" style="color:#fda4af">${F(x.e.montant)}</b></div>`).join('')}
    <button class="bt large tb-rel" onclick="relancerTous()">${WA_PLEIN} Relancer tous les clients</button><p class="dim" style="font-size:11.5px;text-align:center;margin:6px 0 0">Une notification dans leur appli, et un message WhatsApp prérempli par client</p></div>` : ''}`;
};

/* 1.20 : tableau de bord PRÉVISIONNEL (remplace le tableau du mois).
   Période réglable (3/6/12 mois), barres par mois : encaissé (réel), prévu (échéancier), retards ;
   courbe « probable » = échéances décalées du retard moyen de chaque client ; objectif mensuel ; détail par projet. */
if (!PIC_D.cible) PIC_D.cible = '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>';
const tbJ = (a, b) => Math.round((new Date(String(b).slice(0, 10) + 'T12:00') - new Date(String(a).slice(0, 10) + 'T12:00')) / 864e5);
const tbK = (d, n) => { const m = new Date(d.getFullYear(), d.getMonth() + n, 15); return m.toISOString().slice(0, 7); };
const tbNomMois = (k, long) => new Date(k + '-15T12:00').toLocaleDateString('fr-FR', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
function tbRetardClient(){   // retard moyen (jours) de chaque client sur ses paiements passés
  const s = {}; tbTous().forEach(x => { if (x.e.paye && x.e.date){ const k = x.p.client.id || x.p.client.nom; (s[k] = s[k] || []).push(Math.max(0, tbJ(x.e.date, x.e.paye))); } });
  const r = {}; Object.keys(s).forEach(k => r[k] = Math.min(90, Math.round(s[k].reduce((a, b) => a + b, 0) / s[k].length))); return r;
}
function tbPeriode(n){ LS.set('st_tb_per', n); render(); }
function tbObjectif(){
  const v = LS.get('st_objectif') || '';
  fenetre('Objectif mensuel', `<p class="dim" style="margin-top:0">Le montant que vous voulez encaisser chaque mois. Le tableau de bord suit ce qui est encaissé et ce qui est prévu par rapport à cet objectif.</p><label class="champ"><span>Montant (F CFA)</span><input id="tb-obj" type="number" inputmode="numeric" min="0" step="50000" value="${v}" placeholder="ex. 3000000"></label>`,
    [{ t: 'Annuler', c: 'ghost' }, ...(v ? [{ t: 'Retirer', c: 'ghost', f: () => { LS.set('st_objectif', 0); render(); } }] : []), { t: 'Enregistrer', f: () => { const n = Math.max(0, Math.round(+$('#tb-obj').value || 0)); LS.set('st_objectif', n); render(); } }]);
}
tbMois = function(k){
  const a = aujourdhui(), t = tbTous();
  const l = t.filter(x => x.e.paye ? String(x.e.paye).slice(0, 7) === k : x.e.date && x.e.date.slice(0, 7) === k).sort((x, y) => (x.e.paye || x.e.date) < (y.e.paye || y.e.date) ? -1 : 1);
  window._tbL = l;
  const enc = l.filter(x => x.e.paye).reduce((s, x) => s + x.e.montant, 0), du = l.filter(x => !x.e.paye).reduce((s, x) => s + x.e.montant, 0);
  const lig = x => `<div class="ligne" onclick="fermer();amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.client.nom)} · ${esc(x.e.lib)}</div><div class="dim">${esc(x.p.nom)} · ${x.e.paye ? 'payé le ' + D(x.e.paye) + (x.e.mode ? ' · ' + esc(x.e.mode) : '') : (x.e.date < a ? 'prévue le ' + D(x.e.date) + ' · en retard' : 'prévue le ' + D(x.e.date))}</div></div><b class="num" style="${x.e.paye ? 'color:var(--tb-enc)' : x.e.date < a ? 'color:var(--tb-ret)' : 'color:var(--tb-prev)'}">${F(x.e.montant)}</b></div>`;
  fenetre(tbNomMois(k, true).replace(/^./, c => c.toUpperCase()), l.length ? `<div class="tbm-res"><span><i style="background:var(--tb-enc)"></i>Encaissé <b class="num">${F(enc)}</b></span><span><i style="background:var(--tb-prev)"></i>Prévu <b class="num">${F(du)}</b></span></div>` + l.map(lig).join('') + '<p class="dim" style="font-size:11.5px;text-align:center;margin:8px 0 0">Touchez une ligne pour ouvrir les paiements du projet</p>' : '<p class="dim">Aucun paiement reçu ni prévu ce mois-là.</p>', [{ t: 'Fermer', c: 'ghost' }]);
};
tableauMois = function(){
  const a = aujourdhui(), d = new Date(a + 'T12:00'), N = +LS.get('st_tb_per') || 6, PASSE = 3, tous = tbTous(), dc = tbRetardClient();
  const kCour = tbK(d, 0), kPrec = tbK(d, -1), kFin = tbK(d, N - 1), mois = [];
  for (let i = -PASSE; i < N; i++) mois.push(tbK(d, i));
  const M0 = {}; mois.forEach(k => M0[k] = { enc: 0, prev: 0, ret: 0, prob: 0 });
  const r = retards(), sansDate = tous.filter(x => !x.e.paye && !x.e.date);
  tous.forEach(x => {
    const e = x.e;
    if (e.paye){ const k = String(e.paye).slice(0, 7); if (M0[k]) M0[k].enc += e.montant; return; }
    if (!e.date) return;
    if (e.date < a){ M0[kCour].ret += e.montant; }
    else { const k = e.date.slice(0, 7); if (M0[k]) M0[k].prev += e.montant; }
    // date probable : échéance + retard moyen du client (une échéance déjà en retard : dans les 15 jours)
    const dl = dc[x.p.client.id || x.p.client.nom] || 0;
    const pd = e.date < a ? new Date(d.getTime() + Math.max(15, dl) * 864e5) : new Date(new Date(e.date + 'T12:00').getTime() + dl * 864e5);
    const kp = pd.toISOString().slice(0, 7); if (M0[kp] && kp >= kCour) M0[kp].prob += e.montant;
  });
  const enc = M0[kCour].enc, prec = (M0[kPrec] || {}).enc || 0, ecart = enc - prec;
  const futurs = tous.filter(x => !x.e.paye && x.e.date && x.e.date >= a && x.e.date.slice(0, 7) <= kFin);
  const prevTot = futurs.reduce((s, x) => s + x.e.montant, 0);
  const probTot = mois.filter(k => k >= kCour).reduce((s, k) => s + M0[k].prob, 0);
  const retTot = r.reduce((s, x) => s + x.e.montant, 0);
  const obj = (DEMO && +QS.get('objectif')) || +LS.get('st_objectif') || 0;   // ?objectif= : captures de la démo
  // ---- graphique (SVG) ----
  const W = 340, H = 168, G = 8, Hb = 118, top = 20, n = mois.length, slot = (W - 2 * G) / n, bw = Math.min(26, slot * .6);
  const mx = Math.max(1, obj, ...mois.map(k => Math.max(M0[k].enc + M0[k].prev + M0[k].ret, M0[k].prob)));
  const y = v => top + Hb - v / mx * Hb, hh = v => v / mx * Hb;
  let svg = `<defs><pattern id="tbh" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" class="tbp-pf"/><line x1="0" y1="0" x2="0" y2="5" class="tbp-ph"/></pattern></defs>`;
  for (let g = 1; g <= 3; g++) svg += `<line x1="${G}" x2="${W - G}" y1="${(top + Hb - Hb * g / 3).toFixed(1)}" y2="${(top + Hb - Hb * g / 3).toFixed(1)}" class="tbp-grille"/>`;
  const iC = mois.indexOf(kCour), xC = G + slot * iC;
  svg += `<rect x="${xC.toFixed(1)}" y="${top - 14}" width="${slot.toFixed(1)}" height="${Hb + 30}" rx="8" class="tbp-cour"/>`;
  if (obj) svg += `<line x1="${G}" x2="${W - G}" y1="${y(obj).toFixed(1)}" y2="${y(obj).toFixed(1)}" class="tbp-obj"/><text x="${W - G}" y="${(y(obj) - 3).toFixed(1)}" text-anchor="end" class="tbp-objt">objectif ${FC(obj)}</text>`;
  const pts = [];
  mois.forEach((k, i) => {
    const m = M0[k], cx = G + slot * i + slot / 2, x0 = cx - bw / 2; let yb = top + Hb;
    const seg = (v, cl) => { if (!v) return ''; const h = Math.max(2, hh(v)); yb -= h; return `<rect x="${x0.toFixed(1)}" y="${yb.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" class="${cl}"/>`; };
    svg += seg(m.enc, 'tbp-enc') + seg(m.ret, 'tbp-ret') + seg(m.prev, 'tbp-prev');
    const tot = m.enc + m.prev + m.ret;
    if (!tot) svg += `<rect x="${x0.toFixed(1)}" y="${top + Hb - 2}" width="${bw.toFixed(1)}" height="2" rx="1" class="tbp-vide"/>`;
    if (tot && (n <= 9 || k === kCour || tot === mx)) svg += `<text x="${cx.toFixed(1)}" y="${(yb - 4).toFixed(1)}" text-anchor="middle" class="tbp-val ${k === kCour ? 'on' : ''}">${FC(tot)}</text>`;
    if (n <= 9 || i % 2 === (iC % 2)) svg += `<text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" class="tbp-mois ${k === kCour ? 'on' : ''}">${MOIS_C[+k.slice(5) - 1].replace('.', '')}</text>`;
    if (k >= kCour) pts.push([cx, y(m.prob + (k === kCour ? m.enc : 0))]);
    svg += `<rect x="${(G + slot * i).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" fill="transparent" class="tbp-zone" onclick="tbMois('${k}')"/>`;
  });
  if (pts.length > 1) svg += `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" class="tbp-prob"/>` + pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" class="tbp-probp"/>`).join('');
  // ---- objectif du mois ----
  const prevMois = M0[kCour].prev + M0[kCour].ret;
  const objBloc = obj ? `<div class="tbp-objb" role="button" onclick="tbObjectif()"><div class="tbp-objl"><span>Objectif de ${tbNomMois(kCour, false).replace('.', '')} · <b class="num">${F(obj)}</b></span><span class="num">${Math.round(enc / obj * 100)} % atteint</span></div>
      <div class="tbp-jauge"><i class="tbp-enc" style="width:${Math.min(100, enc / obj * 100).toFixed(1)}%"></i><i class="tbp-prevj" style="width:${Math.min(100 - Math.min(100, enc / obj * 100), prevMois / obj * 100).toFixed(1)}%"></i></div>
      <div class="dim" style="font-size:11px;margin-top:4px">${enc + prevMois >= obj ? 'Objectif atteignable si les échéances du mois sont payées' : `Il manque ${F(obj - enc - prevMois)} même si tout est payé`}</div></div>`
    : `<button class="tbp-objvide" onclick="tbObjectif()">${PIC('cible') || ''}Fixer un objectif mensuel<em>›</em></button>`;
  // ---- par projet ----
  const proj = S.projets.map(p => { const t = tot(p), pa = paye(p), re = p.echeances.filter(e => !e.paye && e.date && e.date < a).reduce((s, e) => s + e.montant, 0);
    const pro = p.echeances.filter(e => !e.paye && e.date && e.date >= a).sort((x, y2) => x.date < y2.date ? -1 : 1)[0]; return { p, t, pa, re, pro }; }).filter(o => o.t > 0).sort((x, y2) => (y2.t - y2.pa) - (x.t - x.pa));
  const parProjet = proj.map(o => `<div class="tbp-pr" role="button" onclick="amProjet('${o.p.id}','paiements')"><div class="tbp-prl"><b>${esc(o.p.nom)}</b><span class="num">${F(o.t - o.pa)} <small>à encaisser</small></span></div>
      <div class="tbp-jauge"><i class="tbp-enc" style="width:${(o.pa / o.t * 100).toFixed(1)}%"></i><i class="tbp-ret" style="width:${(o.re / o.t * 100).toFixed(1)}%"></i></div>
      <div class="dim tbp-prd"><span>${esc(o.p.client.nom)} · ${Math.round(o.pa / o.t * 100)} % encaissé</span><span>${o.re ? `<b style="color:var(--tb-ret)">${F(o.re)} en retard</b>` : o.pro ? `prochaine : ${FC(o.pro.montant)} le ${new Date(o.pro.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : 'aucune échéance datée'}</span></div></div>`).join('');
  const finTxt = tbNomMois(kFin, true);
  return `<div class="card tb-mois tbp"><div class="tbp-tete"><div class="k">Prévisionnel</div><div class="tbp-per">${[3, 6, 12].map(v => `<button class="${v === N ? 'on' : ''}" onclick="tbPeriode(${v})">${v} mois</button>`).join('')}</div></div>
    <div class="tb-k">
      <div class="tb-c" role="button" onclick="tbMois('${kCour}')"><small>Encaissé ce mois</small><b class="num" style="color:var(--tb-enc)">${F(enc)}</b><span>${ecart === 0 ? 'comme ' : (ecart > 0 ? '+' : '−') + FC(Math.abs(ecart)) + ' vs '}${tbNomMois(kPrec, false).replace('.', '')}</span><em>›</em></div>
      <div class="tb-c" role="button" onclick="tbBientot()"><small>Prévu sur ${N} mois</small><b class="num" style="color:var(--tb-prev)">${F(prevTot)}</b><span>${futurs.length} échéance(s)</span><em>›</em></div>
      <div class="tb-c ${r.length ? 'rouge' : ''}" role="button" onclick="tbRetard()"><small>En retard</small><b class="num">${F(retTot)}</b><span>${r.length ? r.length + ' échéance(s)' : 'tous à jour'}</span><em>›</em></div></div>
    <svg class="tbp-g" viewBox="0 0 ${W} ${H}" role="img" aria-label="Encaissements réels et prévus par mois">${svg}</svg>
    <div class="tbp-leg"><span><i class="tbp-enc"></i>Encaissé</span><span><i class="tbp-prev"></i>Prévu</span>${retTot ? '<span><i class="tbp-ret"></i>En retard</span>' : ''}<span><i class="tbp-l"></i>Probable</span></div>
    <div class="tbp-phrase">D’ici fin ${finTxt} : <b class="num" style="color:var(--tb-prev)">${F(prevTot + retTot)}</b> attendus à l’échéancier${retTot ? ' (retards compris)' : ''}. ${probTot >= prevTot + retTot ? 'Vos clients paient en moyenne à temps : tout devrait rentrer dans la période.' : `Au rythme habituel de vos clients, <b class="num">${F(probTot)}</b> devraient rentrer dans la période.`}${sansDate.length ? ` <span class="dim">Encore ${F(sansDate.reduce((s, x) => s + x.e.montant, 0))} sur ${sansDate.length} échéance${sansDate.length > 1 ? 's' : ''} sans date.</span>` : ''}</div>
    ${objBloc}
    ${proj.length ? `<div class="tbp-st">Par projet</div>${parProjet}` : ''}
    <div class="dim" style="font-size:11px;text-align:center;margin-top:8px">Touchez un mois du graphique pour son détail</div></div>
  ${r.length ? `<div class="card tb-ret"><h3 style="color:#fda4af">${PIC('alerte')} ${r.length} échéance(s) en retard</h3>${r.map(x => `<div class="ligne" onclick="amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.client.nom)} · ${esc(x.e.lib)}</div><div class="dim">prévue le ${D(x.e.date)} · retard de ${-cvJours(x.e.date)} j</div></div><b class="num" style="color:#fda4af">${F(x.e.montant)}</b></div>`).join('')}
    <button class="bt large tb-rel" onclick="relancerTous()">${WA_PLEIN} Relancer tous les clients</button><p class="dim" style="font-size:11.5px;text-align:center;margin:6px 0 0">Une notification dans leur appli, et un message WhatsApp prérempli par client</p></div>` : ''}`;
};

/* 1.20 : tableau de bord prévisionnel DYNAMIQUE (d'après la planche de référence d'Hermann) :
   carte héros qui suit le mois touché, note de santé /100, onglets de période, barres sélectionnables avec bulle,
   détail du mois sous le graphique, anneau de répartition par projet, objectif, projets en jauges. Tout se met à jour sans fenêtre. */
const TBP_COUL = ['#2dd4bf', '#f5b041', '#a78bfa', '#fb7185', '#38bdf8', '#a3e635'];
let tbSel = null, tbAnim = true;
function tbMaj(){ const z = document.getElementById('tbp-zone'); if (!z) return render(); const y = scrollY; z.outerHTML = tableauMois(); scrollTo(0, y); }
if (!PIC_D.horloge) PIC_D.horloge = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>';
function tbChoisir(k){ tbSel = k; tbAnim = false; tbMaj(); tbAnim = true; }
tbPeriode = function(n){ LS.set('st_tb_per', n); tbSel = null; tbAnim = true; tbMaj(); };
function tbDonnees(){
  const a = aujourdhui(), d = new Date(a + 'T12:00'), N = +LS.get('st_tb_per') || 6, tous = tbTous(), dc = tbRetardClient();
  const kCour = tbK(d, 0), mois = []; for (let i = -3; i < N; i++) mois.push(tbK(d, i));
  const M0 = {}; mois.forEach(k => M0[k] = { enc: 0, prev: 0, ret: 0, prob: 0, l: [] });
  tous.forEach(x => { const e = x.e;
    if (e.paye){ const k = String(e.paye).slice(0, 7); if (M0[k]){ M0[k].enc += e.montant; M0[k].l.push(x); } return; }
    if (!e.date) return;
    if (e.date < a){ M0[kCour].ret += e.montant; M0[kCour].l.push(x); } else { const k = e.date.slice(0, 7); if (M0[k]){ M0[k].prev += e.montant; M0[k].l.push(x); } }
    const dl = dc[x.p.client.id || x.p.client.nom] || 0;
    const pd = e.date < a ? new Date(d.getTime() + Math.max(15, dl) * 864e5) : new Date(new Date(e.date + 'T12:00').getTime() + dl * 864e5);
    const kp = pd.toISOString().slice(0, 7); if (M0[kp] && kp >= kCour) M0[kp].prob += e.montant; });
  return { a, d, N, tous, dc, kCour, mois, M0 };
}
function tbScore(o){   // santé des encaissements, sur 100
  const { tous, dc, M0, kCour, a } = o, r = retards(), retTot = r.reduce((s, x) => s + x.e.montant, 0);
  const du = tous.filter(x => !x.e.paye), duTot = du.reduce((s, x) => s + x.e.montant, 0) || 1;
  const delais = Object.values(dc), dMoy = delais.length ? delais.reduce((s, v) => s + v, 0) / delais.length : 0;
  const ponct = Math.max(0, 1 - dMoy / 30), sansRet = 1 - retTot / duTot, date = du.filter(x => x.e.date).reduce((s, x) => s + x.e.montant, 0) / duTot;
  const obj = (DEMO && +QS.get('objectif')) || +LS.get('st_objectif') || 0;
  const cible = obj ? Math.min(1, (M0[kCour].enc + M0[kCour].prev + M0[kCour].ret) / obj) : date;
  const n = Math.round(35 * ponct + 30 * sansRet + 15 * date + 20 * cible);
  return { n, lib: n >= 80 ? 'Excellente' : n >= 60 ? 'Bonne' : n >= 40 ? 'À surveiller' : 'Fragile', dMoy: Math.round(dMoy), retTot, date: Math.round(date * 100) };
}
function tbAnneau(n){ const r = 25, c = 2 * Math.PI * r;
  return `<svg class="tbp-score" viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="${r}" class="fond"/><circle cx="32" cy="32" r="${r}" class="arc ${tbAnim ? 'anim' : ''}" style="--c:${c.toFixed(1)};stroke-dasharray:${(c * n / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/><text x="32" y="33" text-anchor="middle" class="v">${n}</text><text x="32" y="45" text-anchor="middle" class="s">sur 100</text></svg>`; }
function tbScoreDetail(){
  const s = tbScore(tbDonnees());
  fenetre('Santé des encaissements · ' + s.n + ' sur 100', `<p class="dim" style="margin-top:0">Une note calculée sur vos échéances, mise à jour à chaque paiement.</p>
    <div class="tbs-l"><span>Ponctualité des clients</span><b>${s.dMoy ? 'retard moyen ' + s.dMoy + ' j' : 'à l’heure'}</b></div>
    <div class="tbs-l"><span>Montant en retard</span><b class="num">${F(s.retTot)}</b></div>
    <div class="tbs-l"><span>Échéances datées</span><b>${s.date} %</b></div>
    <div class="tbs-l"><span>Objectif du mois</span><b>${+LS.get('st_objectif') ? 'pris en compte' : 'non fixé'}</b></div>
    <p class="dim" style="font-size:12px">Pour l’améliorer : relancer les retards, dater toutes les échéances, fixer un objectif mensuel réaliste.</p>`, [{ t: 'Fermer', c: 'ghost' }]);
}
tableauMois = function(){
  const o = tbDonnees(), { a, N, tous, kCour, mois, M0 } = o, r = retards(), sc = tbScore(o);
  if (!tbSel || !M0[tbSel]) tbSel = kCour;
  const sel = M0[tbSel], selFutur = tbSel > kCour, selPasse = tbSel < kCour, nomSel = tbNomMois(tbSel, true);
  const kFin = mois[mois.length - 1], kPrec = mois[2];
  const prevTot = mois.filter(k => k >= kCour).reduce((s, k) => s + M0[k].prev, 0) + M0[kCour].ret;
  const probTot = mois.filter(k => k >= kCour).reduce((s, k) => s + M0[k].prob, 0);
  // héros : suit le mois choisi
  const hVal = selPasse ? sel.enc : tbSel === kCour ? sel.enc + sel.prev + sel.ret : sel.prev;
  const hLib = selPasse ? 'Encaissé en ' + nomSel : tbSel === kCour ? 'Attendu en ' + nomSel : 'Prévu en ' + nomSel;
  const iSel = mois.indexOf(tbSel), avant = iSel > 0 ? M0[mois[iSel - 1]] : null, vAv = avant ? (mois[iSel - 1] < kCour ? avant.enc : avant.enc + avant.prev + avant.ret) : 0;
  const ev = vAv ? Math.round((hVal - vAv) / vAv * 100) : null;
  const hSous = tbSel === kCour ? `${F(sel.enc)} déjà encaissés · ${F(sel.prev + sel.ret)} à venir` : selPasse ? `${sel.l.length} paiement${sel.l.length > 1 ? 's' : ''} reçu${sel.l.length > 1 ? 's' : ''}` : `${sel.l.length} échéance${sel.l.length > 1 ? 's' : ''} · probable : ${F(sel.prob)}`;
  // graphique
  const W = 340, H = 176, G = 6, Hb = 120, top = 30, n = mois.length, slot = (W - 2 * G) / n, bw = Math.min(24, slot * .56);
  const obj = (DEMO && +QS.get('objectif')) || +LS.get('st_objectif') || 0;
  const mx = Math.max(1, obj, ...mois.map(k => Math.max(M0[k].enc + M0[k].prev + M0[k].ret, M0[k].prob)));
  const y = v => top + Hb - v / mx * Hb;
  let svg = `<defs><pattern id="tbh" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" class="tbp-pf"/><line x1="0" y1="0" x2="0" y2="5" class="tbp-ph"/></pattern></defs>`;
  for (let g = 0; g <= 3; g++){ const yy = top + Hb - Hb * g / 3; svg += `<line x1="${G}" x2="${W - G}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" class="tbp-grille"/>`; }
  if (obj) svg += `<line x1="${G}" x2="${W - G}" y1="${y(obj).toFixed(1)}" y2="${y(obj).toFixed(1)}" class="tbp-obj"/><text x="${G + 2}" y="${(y(obj) - 4).toFixed(1)}" class="tbp-objt">objectif ${FC(obj)}</text>`;
  const pts = []; let bulle = '';
  mois.forEach((k, i) => { const m = M0[k], cx = G + slot * i + slot / 2, x0 = cx - bw / 2, on = k === tbSel; let yb = top + Hb;
    const seg = (v, cl) => { if (!v) return ''; const h = Math.max(2, v / mx * Hb); yb -= h; return `<rect x="${x0.toFixed(1)}" y="${yb.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4" class="${cl}"/>`; };
    const barres = seg(m.enc, 'tbp-enc') + seg(m.ret, 'tbp-ret') + seg(m.prev, 'tbp-prev');
    svg += `<g class="tbp-bar ${on ? 'on' : ''} ${tbAnim ? 'anim' : ''}" style="--d:${i * 45}ms">${barres || `<rect x="${x0.toFixed(1)}" y="${top + Hb - 3}" width="${bw.toFixed(1)}" height="3" rx="1.5" class="tbp-vide"/>`}</g>`;
    const tot = m.enc + m.prev + m.ret;
    if (on){ const t = FC(tot) || '0', bwB = Math.max(34, t.length * 7 + 14), bx = Math.min(W - G - bwB, Math.max(G, cx - bwB / 2)), by = Math.max(2, yb - 27);
      bulle = `<g class="tbp-bulle"><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bwB}" height="20" rx="10"/><path d="M${(cx - 4).toFixed(1)} ${(by + 20).toFixed(1)}l4 4.5 4-4.5z"/><text x="${(bx + bwB / 2).toFixed(1)}" y="${(by + 14).toFixed(1)}" text-anchor="middle">${t}</text></g>`; }
    svg += `<text x="${cx.toFixed(1)}" y="${H - 4}" text-anchor="middle" class="tbp-mois ${on ? 'on' : ''} ${k === kCour ? 'cour' : ''}">${n <= 9 || i % 2 === iSel % 2 || on ? MOIS_C[+k.slice(5) - 1].replace('.', '') : ''}</text>`;
    if (k >= kCour) pts.push([cx, y(m.prob + (k === kCour ? m.enc : 0))]);
    svg += `<rect x="${(G + slot * i).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" fill="transparent" class="tbp-zone" onclick="tbChoisir('${k}')"/>`; });
  svg += bulle;
  // détail du mois choisi
  const lig = x => `<div class="tbp-li" onclick="amProjet('${x.p.id}','paiements')"><i class="tbp-pt ${x.e.paye ? 'enc' : x.e.date < a ? 'ret' : 'prev'}">${PIC(x.e.paye ? 'coche' : x.e.date < a ? 'alerte' : 'horloge')}</i><div class="grow"><b>${esc(x.e.lib)}</b><span>${esc(x.p.nom)} · ${x.e.paye ? 'payé le ' + new Date(String(x.e.paye).slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : (x.e.date < a ? 'en retard depuis le ' : 'prévue le ') + new Date(x.e.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span></div><b class="num tbp-m ${x.e.paye ? 'enc' : x.e.date < a ? 'ret' : 'prev'}">${x.e.paye ? '+ ' : ''}${F(x.e.montant)}</b></div>`;
  const detail = sel.l.sort((p, q) => (p.e.paye || p.e.date) < (q.e.paye || q.e.date) ? -1 : 1).map(lig).join('') || `<p class="dim" style="font-size:12.5px;margin:6px 0 2px">Aucun paiement ${selPasse ? 'reçu' : 'prévu'} en ${nomSel}.</p>`;
  // répartition du reste à encaisser par projet (anneau)
  const rep = S.projets.map(p => ({ p, v: p.echeances.filter(e => !e.paye).reduce((s, e) => s + e.montant, 0) })).filter(x => x.v > 0).sort((p, q) => q.v - p.v);
  const repTot = rep.reduce((s, x) => s + x.v, 0); let acc = 0; const R = 46, C = 2 * Math.PI * R;
  const arcs = rep.map((x, i) => { const l = x.v / repTot * C, s = `<circle cx="60" cy="60" r="${R}" fill="none" stroke="${TBP_COUL[i % 6]}" stroke-width="15" stroke-dasharray="${Math.max(0, l - 2).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 60 60)"/>`; acc += l; return s; }).join('');
  const repart = rep.length ? `<div class="card tbp-rep"><h3>Reste à encaisser par projet</h3><div class="tbp-rep-in"><svg viewBox="0 0 120 120" width="126" height="126">${arcs}<text x="60" y="58" text-anchor="middle" class="v">${FC(repTot)}</text><text x="60" y="73" text-anchor="middle" class="s">à encaisser</text></svg>
      <div class="tbp-rep-l">${rep.map((x, i) => `<div onclick="amProjet('${x.p.id}','paiements')"><i style="background:${TBP_COUL[i % 6]}"></i><span>${esc(x.p.nom)}</span><b>${Math.round(x.v / repTot * 100)} %</b></div>`).join('')}</div></div></div>` : '';
  // objectif (façon « budget mensuel »)
  const encM = M0[kCour].enc, venirM = M0[kCour].prev + M0[kCour].ret;
  const objBloc = obj ? `<div class="card hero tbp-objh" onclick="tbObjectif()"><div class="tbp-objt1"><span>Objectif de ${tbNomMois(kCour, true)}</span><em>Modifier</em></div><b class="num">${F(obj)}</b>
      <div class="tbp-jauge2"><i class="e" style="width:${Math.min(100, encM / obj * 100).toFixed(1)}%"></i><i class="p" style="width:${Math.min(100 - Math.min(100, encM / obj * 100), venirM / obj * 100).toFixed(1)}%"></i></div>
      <div class="tbp-objt2"><span>${F(encM)} encaissés</span><span>${encM >= obj ? 'objectif atteint' : F(obj - encM) + ' restants'}</span></div></div>`
    : `<button class="tbp-objvide" onclick="tbObjectif()">${PIC('cible')}Fixer un objectif mensuel<em>›</em></button>`;
  // projets (façon « objectifs »)
  const proj = S.projets.map(p => ({ p, t: tot(p), pa: paye(p), re: p.echeances.filter(e => !e.paye && e.date && e.date < a).reduce((s, e) => s + e.montant, 0) })).filter(x => x.t > 0);
  const projets = proj.map((x, i) => `<div class="tbp-pj" onclick="amProjet('${x.p.id}','paiements')"><i class="tbp-pji" style="--c:${TBP_COUL[rep.findIndex(y2 => y2.p === x.p) % 6] || TBP_COUL[0]}">${PIC('accueil')}</i><div class="grow"><div class="tbp-pjl"><b>${esc(x.p.nom)}</b><em>›</em></div><span class="dim">${F(x.pa)} / ${F(x.t)}${x.re ? ` · <b style="color:var(--tb-ret)">${FC(x.re)} en retard</b>` : ''}</span>
      <div class="tbp-pjb"><div class="tbp-jauge"><i class="tbp-enc" style="width:${(x.pa / x.t * 100).toFixed(1)}%"></i><i class="tbp-ret" style="width:${(x.re / x.t * 100).toFixed(1)}%"></i></div><b>${Math.round(x.pa / x.t * 100)} %</b></div></div></div>`).join('');
  return `<div id="tbp-zone">
    <div class="card hero tbp-hero"><div class="tbp-h1"><div><div class="k">${hLib}</div><div class="gros num tbp-hv">${F(hVal)}</div>
      <div class="tbp-ev">${ev === null ? '' : `<span class="${ev >= 0 ? 'up' : 'down'}">${ev >= 0 ? '↑' : '↓'} ${ev > 200 ? '× ' + (hVal / vAv).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : Math.abs(ev) + ' %'}</span> vs ${tbNomMois(mois[iSel - 1], false).replace('.', '')}`}</div></div>
      <button class="tbp-sc" onclick="tbScoreDetail()" title="Santé des encaissements">${tbAnneau(sc.n)}<small>${sc.lib}</small></button></div>
      <div class="tbp-h2">${hSous}</div></div>
    <div class="card tb-mois tbp"><div class="tbp-per">${[3, 6, 12].map(v => `<button class="${v === N ? 'on' : ''}" onclick="tbPeriode(${v})">${v} mois</button>`).join('')}</div>
      <div class="tbp-kp"><div><small>Prévu sur ${N} mois</small><b class="num" style="color:var(--tb-prev)">${F(prevTot)}</b></div><div><small>Probable</small><b class="num">${F(probTot)}</b></div><div class="${r.length ? 'r' : ''}" onclick="tbRetard()"><small>En retard</small><b class="num">${F(r.reduce((s, x) => s + x.e.montant, 0))}</b></div></div>
      <svg class="tbp-g" viewBox="0 0 ${W} ${H}" role="img" aria-label="Encaissements par mois">${svg}</svg>
      <div class="tbp-leg"><span><i class="tbp-enc"></i>Encaissé</span><span><i class="tbp-prev"></i>Prévu</span>${r.length ? '<span><i class="tbp-ret"></i>Retard</span>' : ''}</div>
      <div class="tbp-dt"><div class="tbp-dtt"><b>${nomSel.replace(/^./, c => c.toUpperCase())}</b><span class="dim">${sel.l.length} ligne${sel.l.length > 1 ? 's' : ''}</span></div>${detail}</div></div>
    ${objBloc}${repart}
    ${proj.length ? `<div class="card tbp-pjs"><h3>Projets</h3>${projets}</div>` : ''}
    ${r.length ? `<div class="card tb-ret"><h3 style="color:#fda4af">${PIC('alerte')} ${r.length} échéance(s) en retard</h3>${r.map(x => `<div class="ligne" onclick="amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.client.nom)} · ${esc(x.e.lib)}</div><div class="dim">prévue le ${D(x.e.date)} · retard de ${-cvJours(x.e.date)} j</div></div><b class="num" style="color:#fda4af">${F(x.e.montant)}</b></div>`).join('')}
    <button class="bt large tb-rel" onclick="relancerTous()">${WA_PLEIN} Relancer tous les clients</button></div>` : ''}</div>`;
};

/* 1.20 : INDISPONIBILITÉS de l'architecte (table indispos, supabase/v120b.sql).
   Architecte : calendrier sur 3 mois (mois en cours + 2), un toucher = jour indisponible, avec un motif.
   Client : alerte sur l'accueil quand l'architecte sera absent, calendrier de ses jours disponibles,
   et dans « Demander une réunion », un toucher sur un jour disponible le propose. Le dimanche n'est pas ouvré. */
const IND_MOTIFS = ['Congés', 'Sur chantier', 'En déplacement', 'Formation', 'Indisponible'];
function indDemo(){ const l = LS.get('st_demo_indispo'); if (l) return l;
  const d = new Date(), j = (n, m) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return { jour: x.toISOString().slice(0, 10), motif: m }; };
  return [j(3, 'Sur chantier'), j(13, 'Congés'), j(14, 'Congés'), j(15, 'Congés'), j(16, 'Congés'), j(17, 'Congés'), j(29, 'En déplacement'), j(30, 'En déplacement')]; }
function indListe(){ return DEMO ? indDemo() : (S.indispos || []); }
const indMap = () => { const m = {}; indListe().forEach(x => m[x.jour] = x.motif || 'Indisponible'); return m; };
const indJour = s => new Date(s + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
const indCourt = s => new Date(s + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '');
const charger120_0 = charger120;
charger120 = async function(){ await charger120_0();
  if (DEMO) return;
  try { const d = new Date(); S.indispos = await req('/rest/v1/indispos?select=jour,motif&jour=gte.' + new Date(d.getFullYear(), d.getMonth(), 1, 12).toISOString().slice(0, 10) + '&order=jour'); S.indOk = true; } catch(e){ S.indOk = false; S.indispos = []; } };
// périodes d'absence à venir, jours consécutifs regroupés (dimanches compris dans un bloc)
function indPeriodes(){
  const m = indMap(), a = aujourdhui(), jours = Object.keys(m).filter(j => j >= a).sort(), r = [];
  jours.forEach(j => { const der = r[r.length - 1];
    if (der){ const s = new Date(der.fin + 'T12:00'); s.setDate(s.getDate() + 1); if (s.getDay() === 0 && !m[s.toISOString().slice(0, 10)]) s.setDate(s.getDate() + 1);
      if (s.toISOString().slice(0, 10) === j && m[j] === der.motif){ der.fin = j; der.n++; return; } }
    r.push({ deb: j, fin: j, motif: m[j], n: 1 }); });
  return r;
}
function indProchainDispo(depuis){ const m = indMap(), d = new Date((depuis || aujourdhui()) + 'T12:00');
  for (let i = 0; i < 120; i++){ const k = d.toISOString().slice(0, 10); if (d.getDay() !== 0 && !m[k]) return k; d.setDate(d.getDate() + 1); } return null; }
const indTexte = p => p.deb === p.fin ? 'le ' + indJour(p.deb) : 'du ' + indCourt(p.deb) + ' au ' + indCourt(p.fin);
// calendrier de 3 mois. mode : 'edit' (architecte), 'voir' (client), 'choisir' (demande de réunion)
function indCalendrier(mode, sel){
  const m = indMap(), a = aujourdhui(), d0 = new Date(), sem = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  let h = '';
  for (let k = 0; k < 3; k++){
    const p = new Date(d0.getFullYear(), d0.getMonth() + k, 1, 12), nbj = new Date(p.getFullYear(), p.getMonth() + 1, 0).getDate(), dec = (p.getDay() + 6) % 7;
    let cases = '', nbDispo = 0;
    for (let i = 0; i < dec; i++) cases += '<i></i>';
    for (let j = 1; j <= nbj; j++){
      const x = new Date(p.getFullYear(), p.getMonth(), j, 12), s = x.toISOString().slice(0, 10), dim = x.getDay() === 0, passe = s < a, ind = m[s];
      const etat = passe ? 'passe' : dim ? 'ferme' : ind ? 'ind' : 'dispo'; if (etat === 'dispo') nbDispo++;
      const clic = mode === 'edit' ? (!passe && !dim ? `onclick="indBasculer('${s}')"` : '') : mode === 'choisir' && etat === 'dispo' ? `onclick="indProposer('${s}')"` : '';
      cases += `<button class="ic-j ${etat}${s === a ? ' auj' : ''}${sel && sel.includes(s) ? ' sel' : ''}" ${clic} ${clic ? '' : 'tabindex="-1"'} title="${ind ? esc(ind) : ''}">${j}</button>`;
    }
    h += `<div class="ic-mois"><div class="ic-t"><b>${p.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase())}</b><span>${nbDispo} jour${nbDispo > 1 ? 's' : ''} disponible${nbDispo > 1 ? 's' : ''}</span></div>
      <div class="ic-g">${sem.map(x => `<em>${x}</em>`).join('')}${cases}</div></div>`;
  }
  return `<div class="ic">${h}<div class="ic-leg"><span><i class="dispo"></i>Disponible</span><span><i class="ind"></i>Indisponible</span><span><i class="ferme"></i>Dimanche</span></div></div>`;
}
// ---------- architecte ----------
let indEd = null;
function ouvrirIndispos(){
  indEd = { m: indMap(), motif: IND_MOTIFS[0] };
  window._indAvant = JSON.stringify(indEd.m);
  indDessiner();
}
function indDessiner(){
  const sauve = indListe; indListe = () => Object.keys(indEd.m).map(j => ({ jour: j, motif: indEd.m[j] }));
  const cal = indCalendrier('edit'), per = indPeriodes(); indListe = sauve;
  fenetre('Mes disponibilités', `<p class="dim" style="margin:-2px 0 10px;font-size:12.5px">Touchez un jour pour le rendre indisponible (ou de nouveau disponible). Vos clients voient une alerte et vos jours libres.</p>
    <div class="ic-motifs">${IND_MOTIFS.map(x => `<button class="${x === indEd.motif ? 'on' : ''}" onclick="indEd.motif='${x}';indDessiner()">${x}</button>`).join('')}</div>
    ${cal}
    ${per.length ? `<div class="ic-per"><b>Absences à venir</b>${per.map(p => `<div><span>${indTexte(p)}</span><em>${esc(p.motif)}</em></div>`).join('')}</div>` : '<p class="dim" style="font-size:12px;text-align:center">Aucune absence prévue : vous êtes disponible tous les jours ouvrés.</p>'}`,
    [{ t: 'Annuler', c: 'ghost' }, { t: 'Enregistrer', f: indEnregistrer }]);
}
function indBasculer(s){ if (indEd.m[s]) delete indEd.m[s]; else indEd.m[s] = indEd.motif; const y = ($('#modal .card') || {}).scrollTop || 0; indDessiner(); const c = $('#modal .card'); if (c) c.scrollTop = y; }
async function indEnregistrer(){
  const av = JSON.parse(window._indAvant || '{}'), ap = indEd.m;
  const ajout = Object.keys(ap).filter(j => av[j] !== ap[j]).map(j => ({ jour: j, motif: ap[j] })), retrait = Object.keys(av).filter(j => !ap[j]);
  if (!ajout.length && !retrait.length) return;
  if (DEMO){ LS.set('st_demo_indispo', Object.keys(ap).sort().map(j => ({ jour: j, motif: ap[j] }))); render(); toast('Disponibilités enregistrées'); return; }
  attente(true);
  try {
    if (retrait.length) await req('/rest/v1/indispos?jour=in.(' + retrait.join(',') + ')', { method: 'DELETE' });
    if (ajout.length) await req('/rest/v1/indispos?on_conflict=jour', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: ajout });
    S.indispos = Object.keys(ap).sort().map(j => ({ jour: j, motif: ap[j] }));
    toast('Disponibilités enregistrées : vos clients sont prévenus');
  } catch(e){ toast(S.indOk === false ? 'Exécutez d’abord supabase/v120b.sql' : 'Échec de l’enregistrement'); }
  attente(false); render();
}
// carte sur l'accueil de l'architecte et bouton sur la page Réunions
function carteIndArchi(){
  const per = indPeriodes(), p = per[0];
  return `<button class="card ind-carte archi" onclick="ouvrirIndispos()"><span class="ind-ic">${PIC('reunions')}</span><span class="grow"><b>Mes disponibilités</b><span class="dim">${p ? 'Absent ' + indTexte(p) + ' · ' + esc(p.motif) + (per.length > 1 ? ' · +' + (per.length - 1) + ' autre' + (per.length > 2 ? 's' : '') : '') : 'Aucune absence prévue · touchez pour en ajouter'}</span></span><span class="chev">›</span></button>`;
}
const _amReu0 = amReunions;
amReunions = function(){ return _amReu0().replace('</div></div>', '</div></div>' + carteIndArchi()); };
// ---------- client ----------
function nomArchi(){ const a = typeof ARCHI === 'function' ? ARCHI() : {}; return a.nom ? a.nom.split(' ')[0] : 'Votre architecte'; }
function alerteIndClient(){
  const per = indPeriodes(), a = aujourdhui(), lim = new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10), p = per.find(x => x.deb <= lim);
  if (!p) return '';
  const encours = p.deb <= a, pro = indProchainDispo(p.fin);
  return `<div class="card ind-alerte ${encours ? 'now' : ''}" onclick="voirDispos()"><span class="ind-ic">${PIC('alerte')}</span><span class="grow"><b>${encours ? `${esc(nomArchi())} est indisponible ${p.deb === p.fin ? 'aujourd’hui' : 'jusqu’au ' + indCourt(p.fin)}` : `${esc(nomArchi())} sera indisponible ${indTexte(p)}`}</b><span class="dim">${esc(p.motif)}${pro ? ' · de retour le ' + indJour(pro) : ''}</span></span><span class="ind-bt">Ses disponibilités</span></div>`;
}
function voirDispos(){
  fenetre('Disponibilités de ' + esc(nomArchi()), `<p class="dim" style="margin:-2px 0 10px;font-size:12.5px">Les jours en vert sont libres pour une réunion ou un rendez-vous.</p>${indCalendrier('voir')}`,
    [{ t: 'Fermer', c: 'ghost' }, ...(P() ? [{ t: 'Demander une réunion', f: () => setTimeout(demanderReunion, 80) }] : [])]);
}
const _cvAcc0 = cvAccueil;
cvAccueil = function(p, v){ return alerteIndClient() + _cvAcc0(p, v); };
// demande de réunion : calendrier des jours libres, un toucher ajoute le jour aux disponibilités
const _demReu0 = demanderReunion;
demanderReunion = function(){ _demReu0(); const t = $('#rq-cren'); if (!t) return;
  t.closest('label').insertAdjacentHTML('beforebegin', `<div class="lbl-avis" style="margin-top:12px">JOURS DISPONIBLES DE ${esc(nomArchi()).toUpperCase()}</div><div id="rq-cal">${indCalendrier('choisir', [])}</div>`); };
function indProposer(s){
  const t = $('#rq-cren'), txt = new Date(s + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const l = t.value.split(/\s*,\s*/).filter(Boolean), i = l.indexOf(txt);
  if (i >= 0) l.splice(i, 1); else l.push(txt);
  t.value = l.join(', ');
  const sel = [...document.querySelectorAll('#rq-cal .ic-j.sel')].map(b => b.getAttribute('onclick').match(/'(.+)'/)[1]);
  const j = sel.indexOf(s); if (j >= 0) sel.splice(j, 1); else sel.push(s);
  $('#rq-cal').innerHTML = indCalendrier('choisir', sel);
}

/* 1.20 : PLANNING de l'architecte (page Réunions), même calendrier que celui du client (Suivi) mais pour tous les projets :
   réunions, délais de livraison des étapes, échéances de paiement, et jours d'indisponibilité. Un toucher sur un jour = sa liste. */
const PL = { m: 0, j: null, f: 'tout' };
if (DEMO) setTimeout(() => { const a = new Date(); (S.projets || []).forEach((p, k) => { let n = 0;   // démo : délais de livraison des étapes non terminées
  p.phases.forEach(f => { if (f.av < 100 && !f.liv){ const d = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6 + k * 9 + n * 24, 12); f.liv = d.toISOString().slice(0, 10); n++; } }); }); render(); }, 0);
function evenementsTous(){
  const ev = [], a = aujourdhui();
  S.projets.forEach(p => {
    p.echeances.forEach(e => { if (e.date && !e.paye) ev.push({ d: e.date, t: e.lib, s: F(e.montant) + (e.date < a ? ' · en retard' : ''), k: 'c-ech', f: 'ech', p, o: 'paiements', ret: e.date < a }); });
    p.phases.forEach(f => { if (f.liv && f.av < 100) ev.push({ d: f.liv, t: 'Livraison · ' + f.n, s: f.av + ' % réalisé' + (f.liv < a ? ' · délai dépassé' : ''), k: 'c-liv', f: 'liv', p, o: 'etapes', ret: f.liv < a }); });
    reunionsDe(p).forEach(r => { if (r.debut && r.statut !== 'annulee') ev.push({ d: r.debut.slice(0, 10), h: r.debut, t: r.objet || 'Réunion', s: new Date(r.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + (r.lieu === 'agence' ? ' · à l’agence' : ' · en visio'), k: 'c-reu', f: 'reu', p, o: 'reunions' }); });
  });
  return ev.sort((x, y) => (x.h || x.d) < (y.h || y.d) ? -1 : 1);
}
function plAller(n){ PL.m += n; PL.j = null; render(); }
function plJour(k){ PL.j = PL.j === k ? null : k; render(); }
function plFiltre(f){ PL.f = f; render(); }
function planningArchi(){
  const tous = evenementsTous(), ev = PL.f === 'tout' ? tous : tous.filter(x => x.f === PL.f), ind = indMap(), a = aujourdhui();
  const t = new Date(a + 'T12:00'), d0 = new Date(t.getFullYear(), t.getMonth() + PL.m, 1, 12);
  const ym = d0.toISOString().slice(0, 7), dec = (d0.getDay() + 6) % 7, nj = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const cases = []; for (let i = 0; i < dec; i++) cases.push('<span></span>');
  for (let j = 1; j <= nj; j++){ const k = ym + '-' + String(j).padStart(2, '0'), e = ev.filter(x => x.d === k), types = [...new Set(e.map(x => x.k))];
    cases.push(`<span class="${k === a ? 'auj' : ''} ${e.length ? 'ev' : ''} ${ind[k] ? 'pl-ind' : ''} ${PL.j === k ? 'pl-sel' : ''}" onclick="plJour('${k}')">${j}${types.map(c => `<i class="${c}"></i>`).join('')}</span>`); }
  const liste = PL.j ? ev.filter(x => x.d === PL.j) : ev.filter(x => x.d >= a || x.ret).slice(0, 6);
  const nb = f => (f === 'tout' ? tous : tous.filter(x => x.f === f)).filter(x => x.d >= a || x.ret).length;
  const titreL = PL.j ? new Date(PL.j + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()) + (ind[PL.j] ? ` · <span class="liv-ret">${esc(ind[PL.j])}</span>` : '') : 'À venir';
  return `<div class="card cal pl"><h3><button class="mini" onclick="plAller(-1)" title="Mois précédent">‹</button> Planning <small>${d0.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small> <button class="mini" onclick="plAller(1)" title="Mois suivant">›</button></h3>
    <div class="pl-f">${[['tout', 'Tout'], ['reu', 'Réunions'], ['liv', 'Livraisons'], ['ech', 'Échéances']].map(([k, l]) => `<button class="${PL.f === k ? 'on' : ''}" onclick="plFiltre('${k}')">${l}<em>${nb(k)}</em></button>`).join('')}</div>
    <div class="cal-j">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${cases.join('')}</div>
    <div class="cal-leg"><span><i class="c-reu"></i>Réunion</span><span><i class="c-liv"></i>Livraison</span><span><i class="c-ech"></i>Échéance</span><span><i class="pl-li"></i>Indisponible</span></div>
    <div class="pl-tl"><b>${titreL}</b>${PL.j ? '<button class="lien" onclick="plJour(PL.j)">Tout voir</button>' : ''}</div>
    ${liste.map(x => { const dd = new Date(x.d + 'T12:00'); return `<div class="cal-l" onclick="amProjet('${x.p.id}','${x.o}')" style="cursor:pointer"><div class="cal-d ${x.k}"><small>${MOIS_C[dd.getMonth()].replace('.', '')}</small><b>${dd.getDate()}</b></div><div class="grow"><b>${esc(x.t)}</b><span class="dim">${esc(x.p.nom)} · ${x.ret ? `<span class="liv-ret">${esc(x.s)}</span>` : esc(x.s)}</span></div><span class="chev">›</span></div>`; }).join('')
      || `<p class="dim" style="font-size:12.5px;margin:8px 0 0">${PL.j ? 'Rien ce jour-là.' : 'Rien à venir.'}</p>`}</div>`;
}
amReunions = function(){ return _amReu0().replace('</div></div>', '</div></div>' + planningArchi() + carteIndArchi()); };
// version ordinateur (Windows / navigateur) : la page Réunions n'avait ni le planning ni « Mes disponibilités »
const _rArchiBureauInd = rArchiBureau;
rArchiBureau = function(){
  const h = _rArchiBureauInd();
  return M.page === 'reunions' ? h.replace('<div class="col-reu large">', '<div class="col-reu large">' + planningArchi() + carteIndArchi()) : h;
};
