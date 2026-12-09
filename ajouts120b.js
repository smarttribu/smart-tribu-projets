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
    <div class="cal-leg"><span><i class="c-reu"></i>Réunion</span><span><i class="c-ech"></i>Échéance</span></div>
    ${_calEv.length ? _calEv.map((x, i) => { const dd = new Date(x.d + 'T12:00'); return `<div class="cal-l"><div class="cal-d ${x.k}"><small>${MOIS_C[dd.getMonth()].replace('.', '')}</small><b>${dd.getDate()}</b></div><div class="grow"><b>${esc(x.t)}</b><span class="dim">${esc(x.s)}</span></div><button class="mini" title="Ajouter à mon agenda" onclick="agendaUn(${i})">${PIC('reunions')}</button></div>`; }).join('')
      : '<p class="dim" style="font-size:12.5px;margin:8px 0 0">Aucune réunion ni échéance à venir.</p>'}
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
