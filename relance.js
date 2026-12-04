/* =====================================================================
   1.18.5 : RELANCES des deux côtés (notification + alerte, pas WhatsApp)
   - l'architecte relance : paiement en retard / à venir, plan en attente de décision
   - le client relance : réunion ou demande en attente, nouvelle version attendue, paiement à valider
   SQL : supabase/v1185.sql (table relances + rpc relancer). Sans ce SQL, les boutons n'apparaissent pas.
   ===================================================================== */
const relArchi = () => DEMO ? vueDemo !== 'client' : S.role === 'architecte';
const REL_DEMO = () => LS.get('st_demo_rel') || [];
async function chargerRelances(){
  if (DEMO){ S.relances = REL_DEMO(); S.relOk = true; return; }
  try { S.relances = await req('/rest/v1/relances?select=*&order=id.desc&limit=300'); S.relOk = true; }
  catch(e){ S.relOk = false; S.relances = []; }
}
const RELS = () => { if (DEMO && !S.relances) S.relances = REL_DEMO(); return S.relances || []; };
const relDe = (id, par) => RELS().find(r => r.objet_id === id && (!par || r.par === par));
const relRecente = r => r && Date.now() - new Date(r.cree_le) < 20 * 3600e3;
const relQuand = r => { const h = Math.round((Date.now() - new Date(r.cree_le)) / 3600e3); return h < 1 ? 'à l’instant' : h < 24 ? 'il y a ' + h + ' h' : 'il y a ' + Math.round(h / 24) + ' j'; };
const RELANCE_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="M19 3.5c1.2.9 2 2.2 2.3 3.6M5 3.5C3.8 4.4 3 5.7 2.7 7.1"/></svg>';

/* bouton « Relancer » (ou « Relancé il y a 2 h » si déjà fait aujourd'hui) */
function btRelancer(objet, id, cls){
  if (!DEMO && !S.relOk) return '';
  const par = relArchi() ? 'architecte' : 'client', r = relDe(id, par);
  if (relRecente(r)) return `<span class="bt-rel fait ${cls || ''}" title="Une relance par jour au plus">${I.ok} Relancé ${relQuand(r)}</span>`;
  return `<button class="bt-rel ${cls || ''}" onclick="event.stopPropagation();relancer('${objet}','${id}')">${RELANCE_IC} ${relArchi() ? 'Relancer' : objet === 'paiement' ? 'J’ai payé · prévenir' : 'Relancer'}${r ? `<small>dernière ${relQuand(r)}</small>` : ''}</button>`;
}

/* ce que l'autre partie va recevoir (aperçu avant envoi) */
function apercuRelance(objet, id){
  const archi = relArchi(), auj = aujourdhui();
  if (objet === 'paiement'){
    const e = trouverEch(id), j = e.date ? Math.round((new Date(auj) - new Date(e.date)) / 864e5) : null;
    if (!archi) return { t: 'Paiement signalé : à valider', s: e.lib + ' – ' + F(e.montant) + ' · le client indique avoir payé' };
    return { t: j > 0 ? `Paiement en retard de ${j} jour${j > 1 ? 's' : ''}` : j === 0 ? 'Paiement attendu aujourd’hui' : 'Rappel de paiement',
             s: e.lib + ' – ' + F(e.montant) + (j > 0 ? ' · le délai est dépassé depuis le ' + D(e.date) : e.date ? ' · avant le ' + D(e.date) : ''), retard: j > 0 };
  }
  if (objet === 'document'){
    const [, d] = trouverDoc(id), j = Math.max(0, Math.round((Date.now() - new Date(d.le || Date.now())) / 864e5));
    return archi ? { t: 'Plan en attente de votre décision', s: `${d.t}${(d.v || 1) > 1 ? ' (version ' + d.v + ')' : ''} · envoyé il y a ${j} jour${j > 1 ? 's' : ''} – approuvez ou demandez des modifications` }
                 : { t: 'Nouvelle version attendue', s: d.t + ' · le client attend la version corrigée' };
  }
  if (objet === 'reunion'){ let x = {}; S.projets.forEach(q => reunionsDe(q).forEach(r => { if (r.id === id) x = r; }));
    return archi ? { t: 'Réunion à confirmer', s: (x.objet || 'Réunion') + ' – merci de confirmer' } : { t: 'Demande de réunion en attente', s: (x.objet || 'Réunion') + ' – le client attend votre réponse' }; }
  const d = (S.demandes || []).find(x => x.id === id) || {};
  return { t: 'Demande de projet en attente', s: (d.nom || 'Nouveau projet') + ' – le client attend votre réponse' };
}

function relancer(objet, id){
  const a = apercuRelance(objet, id), archi = relArchi();
  const qui = archi ? 'Le client' : 'Votre architecte';
  fenetre(archi ? 'Relancer le client' : objet === 'paiement' ? 'Prévenir de votre paiement' : 'Relancer l’architecte',
    `<p class="dim" style="margin-bottom:10px">${qui} reçoit tout de suite une <b>notification</b> sur son téléphone${archi ? ' et une <b>alerte</b> en haut de son espace' : ''} :</p>
     <div class="rel-apercu ${a.retard ? 'retard' : ''}"><span class="rel-ic">${RELANCE_IC}</span><span class="grow"><b>${esc(a.t)}</b><span>${esc(a.s)}</span></span></div>
     <p class="dim" style="margin-top:10px;font-size:12.5px">Une relance par jour au plus. Elle reste visible jusqu’à ce que ce soit réglé.</p>`,
    [{ t: 'Envoyer la relance', f: () => envoyerRelance(objet, id, a) }, { t: 'Annuler', c: 'ghost' }]);
}
async function envoyerRelance(objet, id, a){
  const p = P(), par = relArchi() ? 'architecte' : 'client';
  try {
    attente(true);
    let r;
    if (DEMO){
      const pr = S.projets.find(x => x.echeances.some(e => e.id === id) || x.docs.some(d => d.id === id)) || p;
      r = { id: Date.now(), projet_id: pr && pr.id, par, objet, objet_id: id, titre: a.t, texte: a.s, cree_le: new Date().toISOString() };
      const l = REL_DEMO(); l.unshift(r); LS.set('st_demo_rel', l);
    } else r = await req('/rest/v1/rpc/relancer', { method:'POST', body: { p_objet: objet, p_id: id } });
    if (!DEMO) RELS().unshift(r); else S.relances = REL_DEMO();
    attente(false); render();
    toast(par === 'architecte' ? 'Relance envoyée : notification + alerte chez le client' : 'Relance envoyée à votre architecte');
  } catch(err){ attente(false); toast(err.message || 'Relance non envoyée'); }
}

/* ---------- côté client : alertes en haut de l'accueil ---------- */
function relEnCours(p, r){
  if (r.objet === 'paiement'){ const e = p.echeances.find(x => x.id === r.objet_id); return e && !e.paye; }
  if (r.objet === 'document'){ const d = p.docs.find(x => x.id === r.objet_id); return d && etatDoc(d) === 'attente'; }
  if (r.objet === 'reunion'){ const x = reunionsDe(p).find(y => y.id === r.objet_id); return x && x.statut === 'demandee'; }
  return false;
}
function cvAlertes(p){
  const vus = new Set(), l = RELS().filter(r => r.par === 'architecte' && r.projet_id === p.id && Date.now() - new Date(r.cree_le) < 45 * 864e5)
    .filter(r => !vus.has(r.objet_id) && vus.add(r.objet_id) && relEnCours(p, r));
  if (!l.length) return '';
  return l.map(r => { const ret = /retard/i.test(r.titre), dest = r.objet === 'paiement' ? "cvAller('paiements')" : r.objet === 'document' ? "cvAller('plans','valider')" : "cvAller('suivi')";
    return `<button class="cv-alerte ${ret ? 'retard' : ''}" onclick="${dest}"><span class="rel-ic">${ret ? '!' : RELANCE_IC}</span><span class="grow"><small>RELANCE DE L’ARCHITECTE · ${esc(relQuand(r)).toUpperCase()}</small><b>${esc(r.titre)}</b><span>${esc(r.texte)}</span></span><span class="chev">›</span></button>`; }).join('');
}
