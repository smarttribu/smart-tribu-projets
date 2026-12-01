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

function amAller(page){ M.page = page; M.projet = null; if (page === 'activite') return ouvrirActiviteMobile(); render(); window.scrollTo(0, 0); }
function amProjet(id, onglet){ S.sel = id; LS.set('st_sel', id); M.page = 'projet'; M.projet = id; M.onglet = onglet || 'apercu'; render(); window.scrollTo(0, 0); }
function amOnglet(o){ M.onglet = o; render(); window.scrollTo(0, 0); }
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
  return `<nav class="nav am-nav"><div class="in">${b('projets', '🏠', 'Projets')}${b('activite', '🔔', 'Activité')}<button class="fab" title="Nouveau projet" onclick="nouveauProjet()"><svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>${b('encaissements', '💰', 'Encaissements')}${b('clients', '👤', 'Clients')}</div></nav>`;
};

/* ---------- ① Projets ---------- */
function amProjets(){
  const gT = S.projets.reduce((a, x) => a + tot(x), 0), gP = S.projets.reduce((a, x) => a + paye(x), 0);
  const f = M.filtreProjets, liste = S.projets.filter(p => f === 'tous' || (f === 'cours' ? !termine(p) : termine(p)));
  const nbC = S.projets.filter(p => !termine(p)).length;
  const puce = (k, t) => `<button class="puce ${f === k ? 'on' : ''}" onclick="M.filtreProjets='${k}';render()">${t}</button>`;
  return `<div class="am">
    <div class="hdr">${tuile(40)}<div class="t"><small>Bonjour,</small><b>${esc((S.moi && S.moi.nom) || 'Architecte').split(' ')[0]}</b></div><button class="ib" title="Compte" onclick="amCompte()">⚙️</button></div>
    <div class="card hero"><div class="k">Reste à encaisser · ${S.projets.length} projet(s)</div><div class="gros num" style="margin:6px 0 2px">${F(gT - gP)}</div><div class="muted">Encaissé : ${F(gP)}</div></div>
    <div class="filtres-act">${puce('cours', `En cours (${nbC})`)}${puce('fini', 'Terminés')}${puce('tous', 'Tous')}</div>
    ${liste.map(p => { const pr = prochaine(p), a = derniereAct(p);
      return `<button class="card am-pj" onclick="amProjet('${p.id}')"><div class="am-ln"><b>${esc(p.nom)}</b>${pr ? '<span class="chip du">À payer</span>' : '<span class="chip ok">À jour</span>'}</div>
        <div class="dim">${esc(p.client.nom)}${p.lieu ? ' · ' + esc(p.lieu) : ''}</div>${barreM(p)}
        <div class="dim am-ln" style="margin-top:6px"><span>${av(p)} % fait</span><span>${a ? (a.type === 'connexion' ? '🟢 connecté ' : '⬇️ PDF ouvert ') + ilYa(a.cree_le) : ''}</span></div></button>`; }).join('') || '<div class="card vide">Aucun projet ici.<br>Touchez ＋ pour en créer un.</div>'}
  </div>${navM()}`;
}

/* ---------- ② à ⑦ un projet ---------- */
function amEnteteProjet(p){
  const o = (k, t, n) => `<button class="onglet ${M.onglet === k ? 'on' : ''}" onclick="amOnglet('${k}')">${t}${n ? `<span class="n">${n}</span>` : ''}</button>`;
  const nbAPayer = p.echeances.filter(e => !e.paye && e.date && e.date <= new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)).length || (prochaine(p) ? 1 : 0);
  return `<div class="am-retour"><button class="ib" onclick="amAller('projets')">‹</button><div><b>${esc(p.nom)}</b><span>${esc(p.client.nom)}${p.lieu ? ' · ' + esc(p.lieu) : ''}</span></div></div>
    <div class="am-onglets">${o('apercu', 'Aperçu')}${o('paiements', 'Paiements', nbAPayer)}${o('documents', 'Documents')}${o('etapes', 'Étapes')}${o('messages', 'Messages')}${o('client', 'Client')}</div>`;
}
function amApercu(p){
  const pr = prochaine(p), T = tot(p), Pa = paye(p), n = pr ? p.docs.filter(d => d.e === pr.id).length : 0;
  return `<div class="card hero"><div class="am-ln"><div><div class="k">Reste dû</div><div class="gros num" style="color:var(--epa);margin:4px 0 0">${F(T - Pa)}</div></div><div style="text-align:right"><div class="k">Avancement</div><div class="gros num" style="color:var(--cream);margin:4px 0 0">${av(p)} %</div></div></div>${barreM(p)}</div>
    <div class="am-actions"><button onclick="amOnglet('paiements')"><span>✅</span>Marquer payé</button>
      <label><span>📄</span>Déposer un PDF<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
      <button onclick="ouvrirLien(waLien('${p.client.tel}','Bonjour, du nouveau sur votre projet ${esc(p.nom).replace(/&#39;/g, '’')} : connectez-vous à votre espace Smart Tribu.'))">${LOGO_WA}WhatsApp au client</button></div>
    ${pr ? `<div class="card"><h3>Prochaine échéance <small>${pr.date ? D(pr.date) : ''}</small></h3><div class="ligne"><div class="grow"><div class="titre">${esc(pr.lib)}</div><div class="dim">${n ? 'débloquera ' + n + ' document(s)' : 'aucun document lié'}</div></div><span class="montant" style="font-weight:700">${F(pr.montant)}</span></div></div>` : '<div class="card"><h3>Paiements</h3><p class="dim">Toutes les échéances sont payées.</p></div>'}
    ${rActiviteProjet(p)}`;
}
function amPaiements(p){
  const pr = prochaine(p);
  return `<div class="card"><div class="am-ln"><div><div class="dim">Encaissé</div><b class="num" style="font-size:18px;color:#99f6e4">${F(paye(p))}</b></div><div style="text-align:right"><div class="dim">Reste dû</div><b class="num" style="font-size:18px;color:#fde68a">${F(tot(p) - paye(p))}</b></div></div></div>
    <div class="card">${p.echeances.map(e => `<div class="ligne ${e === pr ? 'am-prochaine' : ''}" onclick="editerEcheance('${e.id}')"><div class="grow"><div class="titre">${esc(e.lib)}</div><div class="dim">${e.paye ? 'payé le ' + D(e.paye) + (e.mode ? ' · ' + esc(e.mode) : '') : (e.date ? 'avant le ' + D(e.date) : 'date à définir') + (p.docs.some(d => d.e === e.id) ? ' · ' + p.docs.filter(d => d.e === e.id).length + ' doc. liés' : '')}</div><div class="montant dim" style="font-weight:600">${F(e.montant)}</div></div>
      ${e.paye ? `<button class="chip ok" onclick="event.stopPropagation();annuler('${e.id}')">${I.ok} Payé</button>` : e === pr ? `<button class="bt rev petit" onclick="event.stopPropagation();amChoisirMode('${e.id}')">Marquer payé</button>` : '<span class="chip avenir">À venir</span>'}</div>`).join('')}</div>
    <button class="bt ghost large" onclick="editerEcheance()">＋ Ajouter une échéance</button>
    <p class="dim" style="text-align:center;margin-top:10px">Touchez une échéance pour la modifier · « Payé » pour annuler</p>`;
}
function amChoisirMode(id){
  const e = trouverEch(id), modes = ['Orange Money', 'MTN MoMo', 'Virement', 'Espèces', 'Chèque'];
  fenetre('Marquer payé', `<p style="font-size:14px;line-height:1.5">« ${esc(e.lib)} » – <b>${F(e.montant)}</b><br><span class="dim">Comment le client a-t-il payé ?</span></p>`,
    modes.map(m => ({ t: m, c: m === 'Orange Money' ? '' : 'ghost', f: () => marquer(id, m) })).concat([{ t: 'Annuler', c: 'ghost' }]));
}
function amDocuments(p){
  const f = M.filtreDocs, vis = p.docs.filter(d => libre(p, d)), ver = p.docs.filter(d => !libre(p, d));
  const liste = f === 'visibles' ? vis : f === 'verrouilles' ? ver : p.docs;
  const puce = (k, t) => `<button class="puce ${f === k ? 'on' : ''}" onclick="M.filtreDocs='${k}';render()">${t}</button>`;
  return `<label class="bt large shine" style="margin-bottom:10px;cursor:pointer">＋ Déposer des PDF<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
    <div class="filtres-act">${puce('tous', `Tous (${p.docs.length})`)}${puce('visibles', `Visibles (${vis.length})`)}${puce('verrouilles', `Verrouillés (${ver.length})`)}</div>
    <div class="card">${liste.map(d => { const ok = libre(p, d), e = ech(p, d.e); return `<div class="ligne doc ${ok ? 'libre' : 'ferme'}" onclick="amDoc('${d.id}')"><div class="icone">${ok ? I.pdf : I.lock}</div><div class="grow"><div class="titre">${esc(d.t)}</div><div class="dim">${e ? 'après ' + esc(e.lib) + (ok ? '' : ' (' + F(e.montant) + ')') : 'libre'} · ${esc(d.taille)}</div></div>${ok ? '<span class="chip ok">Visible</span>' : '<span class="chip lock">Verrouillé</span>'}</div>`; }).join('') || '<p class="dim">Aucun document.</p>'}</div>
    <p class="dim" style="text-align:center">Touchez un document pour le lier, l’ouvrir ou le supprimer</p>`;
}
function amDoc(id){
  const [p, d] = trouverDoc(id);
  fenetre(esc(d.t), `<label class="dim" style="display:block;margin-bottom:6px">Visible par le client</label>
    <select id="am-lien" style="width:100%"><option value="">Toujours (document libre)</option>${p.echeances.map(e => `<option value="${e.id}" ${d.e === e.id ? 'selected' : ''}>Après : ${esc(e.lib)}</option>`).join('')}</select>`,
    [{ t: 'Enregistrer le lien', f: () => { const v = $('#am-lien').value; if (v !== d.e) lierDoc(id, v); } },
     { t: I.dl + ' Ouvrir', c: 'ghost', f: () => ouvrirDocArchi(id) },
     { t: I.del + ' Supprimer', c: 'ghost', f: () => supprimerDoc(id) },
     { t: 'Fermer', c: 'ghost' }]);
}
function amEtapes(p){
  return `<div class="card hero"><div class="k">Avancement global</div><div class="gros num" style="color:var(--cream);margin:4px 0 8px">${av(p)} %</div><div class="am-barre"><i style="width:${av(p)}%;background:var(--cream)"></i></div></div>
    <div class="card">${p.phases.map(f => `<div class="ligne" style="flex-wrap:wrap"><div class="grow"><div class="titre">${esc(f.n)}</div><div class="dim">${f.av >= 100 ? 'terminé' : f.av > 0 ? 'en cours' : 'à venir'}</div></div><span class="montant" style="font-weight:700;color:${f.av >= 100 ? '#99f6e4' : f.av > 0 ? 'var(--cream)' : 'var(--muted)'}">${f.av} %</span>
      <input type="range" min="0" max="100" step="10" value="${f.av}" style="width:100%" oninput="this.parentNode.querySelector('.montant').textContent=this.value+' %'" onchange="avancement('${f.id}',+this.value)"></div>`).join('')}</div>`;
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
    <button class="bt ghost large" style="margin-bottom:8px" onclick="modifierClient()">✏️ Modifier le nom ou le numéro</button>
    <button class="bt ghost large" style="margin-bottom:8px" onclick="reinitialiser()">🔑 Nouveau mot de passe provisoire</button>
    <button class="bt ghost large" onclick="ouvrirLien(waLien('${p.client.tel}','Bonjour, voici le lien de votre espace projet Smart Tribu : https://smarttribu.github.io/smart-tribu-projets/'))">${LOGO_WA} Envoyer le lien par WhatsApp</button>
    <div class="card danger" style="margin-top:16px"><h3 style="color:#fda4af">Zone sensible</h3><div class="ligne"><div class="grow"><div class="titre">Supprimer ce projet</div><div class="dim">phases, échéances, PDF et messages</div></div><button class="bt petit supp" onclick="supprimerProjet()">Supprimer</button></div></div>`;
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
  const l = (x, payeV) => `<div class="ligne" onclick="amProjet('${x.p.id}','paiements')"><div class="grow"><div class="titre">${esc(x.p.nom)} · ${esc(x.e.lib)}</div><div class="dim">${payeV ? D(x.e.paye) + (x.e.mode ? ' · ' + esc(x.e.mode) : '') : (x.e.date ? 'avant le ' + D(x.e.date) : 'date à définir')}</div></div><span class="montant" style="font-weight:700;${payeV ? 'color:#99f6e4' : ''}">${F(x.e.montant)}</span></div>`;
  return `<div class="am"><div class="hdr"><div class="t"><small>Tous les projets</small><b>Encaissements</b></div></div>
    <div class="card hero"><div class="k">Encaissé ce mois-ci</div><div class="gros num" style="color:#99f6e4;margin:6px 0 2px">${F(ceMois)}</div><div class="muted">Reste à encaisser : ${F(gT - gP)} · total encaissé : ${F(gP)}</div></div>
    <div class="card"><h3>À encaisser bientôt</h3>${aVenir.map(x => l(x, false)).join('') || '<p class="dim">Rien en attente.</p>'}</div>
    <div class="card"><h3>Derniers encaissements</h3>${recus.map(x => l(x, true)).join('') || '<p class="dim">Aucun encaissement.</p>'}</div></div>${navM()}`;
}
function amClients(){
  const cl = []; S.projets.forEach(p => { let c = cl.find(x => x.id === p.client.id); if (!c){ c = { id: p.client.id, nom: p.client.nom, tel: p.client.tel, projets: [] }; cl.push(c); } c.projets.push(p); });
  return `<div class="am"><div class="hdr"><div class="t"><small>${cl.length} client(s)</small><b>Clients</b></div></div>
    <div class="card">${cl.map(c => { const a = (S.activites || []).find(x => x.client_id === c.id);
      return `<div class="ligne" onclick="amProjet('${c.projets[0].id}','client')"><div class="av">${esc(c.nom.replace(/^(M\.|Mme|SCI|&)\s*/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase())}</div><div class="grow"><div class="titre">${esc(c.nom)}</div><div class="dim">${esc(telAff(c.tel))} · ${c.projets.map(p => esc(p.nom)).join(', ')}</div></div><span class="dim" style="white-space:nowrap">${a ? ilYa(a.cree_le) : ''}</span></div>`; }).join('') || '<p class="dim">Aucun client.</p>'}</div>
    <p class="dim" style="text-align:center">Touchez un client pour ses accès et son projet</p></div>${navM()}`;
}
function amCompte(){
  fenetre('Compte', `${rJauges().replace('class="card jauges"', 'class="jauges" style="margin-bottom:10px"')}`,
    [{ t: '🔑 Changer mon mot de passe', c: 'ghost', f: () => changerMdp() }, { t: '↩ Se déconnecter', c: 'ghost', f: () => deconnexion() }, { t: 'Fermer' }]);
}

function rArchiMobile(){
  if (M.page === 'projet') return amPageProjet();
  if (M.page === 'activite') return amActivite();
  if (M.page === 'encaissements') return amEncaissements();
  if (M.page === 'clients') return amClients();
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
    <div class="mq">${tuile(42)}<div style="flex:1"><b>Smart Tribu</b><span>Espace architecte</span></div><button class="mini" title="Compte" onclick="amCompte()">⚙️</button></div>
    ${it('projets', '🏠', 'Projets')}${it('activite', '🔔', 'Activité des clients', n && M.page !== 'activite' ? `<span class="pas">${n}</span>` : '')}${it('encaissements', '💰', 'Encaissements')}${it('clients', '👤', 'Clients')}
    <div class="sep"></div><div class="sous">PROJETS EN COURS</div>${enCours.map(pj).join('') || '<p class="dim" style="padding:0 12px">Aucun</p>'}
    ${finis.length ? `<div class="sous" style="margin-top:10px">TERMINÉS</div>${finis.map(pj).join('')}` : ''}
    <button class="bt large shine bt-n" onclick="nouveauProjet()">+ Nouveau projet</button></aside>`;
  let corps;
  if (M.page === 'activite') corps = rActivite().replace('<main class="view">', '<div class="view">').replace(/<\/main>\s*$/, '</div>');
  else if (M.page === 'encaissements') corps = sansNav(amEncaissements());
  else if (M.page === 'clients') corps = sansNav(amClients());
  else if (!p) corps = '<div class="card vide">Aucun projet pour l’instant.<br>Créez le premier avec « + Nouveau projet ».</div>';
  else corps = bureauProjet(p);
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
    <div class="deux-b"><div>
      <div class="card"><h3>Actions rapides</h3><div class="am-actions bureau-actions">
        <button onclick="${pr ? `amChoisirMode('${pr.id}')` : `amOnglet('paiements')`}"><span>✅</span>Marquer payé</button>
        <label><span>📄</span>Déposer un PDF<input type="file" accept="application/pdf" multiple hidden onchange="deposer(this)"></label>
        <button onclick="amOnglet('messages')"><span>📝</span>Publier une nouvelle</button></div></div>
      <div class="card"><h3>Prochaine échéance <small>${pr && pr.date ? 'avant le ' + D(pr.date) : ''}</small></h3>
        ${pr ? `<div class="ligne"><div class="grow"><div class="titre">${esc(pr.lib)}</div><div class="dim">${n.length ? 'débloquera ' + n.length + ' document(s) : ' + n.map(d => esc(d.t)).join(', ') : 'aucun document lié'}</div></div><span class="montant" style="font-weight:700">${F(pr.montant)}</span><button class="bt rev petit" onclick="amChoisirMode('${pr.id}')">Marquer payé</button></div>` : '<p class="dim">Toutes les échéances sont payées.</p>'}
        ${barreM(p)}</div>
    </div><div>${rActiviteProjet(p)}</div></div>`;
}
