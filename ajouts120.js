/* Smart Tribu Projets 1.20 : profil client revu, bêta testeurs, suggestions d'échéances, suppression de facture publiée
   Chargé APRÈS app.js : remplace quelques fonctions (ouvrirPlus, amClients, amFicheClient, listeClients, editerEcheance…). */

const ini2 = n => esc(String(n || '?').split(/\s+/).filter(w => w && !/^(M\.?|Mme|Mlle|SCI|&|et)$/i.test(w)).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?');
/* ---------- bêta testeurs : compte temporaire supprimé 3 jours après la 1re connexion ---------- */
const BETA_JOURS = 3;
// c.beta = { premiere, jours } (profils.beta, beta_premiere, beta_jours : v120.sql)
const betaDe = x => x && x.beta ? (typeof x.beta === 'object' ? x.beta : { premiere: x.beta_premiere || null, jours: x.beta_jours || BETA_JOURS }) : null;
const betaFin = c => { const b = betaDe(c); return b && b.premiere ? new Date(new Date(b.premiere).getTime() + (b.jours || BETA_JOURS) * 864e5) : null; };
function betaReste(fin){
  const s = Math.max(0, (fin - Date.now()) / 1000), j = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
  return j ? `${j} j ${h} h` : `${h} h ${Math.floor(s % 3600 / 60)} min`;
}
const betaChip = c => { if (!c.beta) return ''; const fin = betaFin(c);
  return `<span class="chip beta">${PI('beta')} Bêta${fin ? ' · ' + betaReste(fin) : ' · pas connecté'}</span>`; };

function ouvrirPlus(){
  const fab = document.querySelector('.am-nav .fab'); if (fab) fab.classList.add('x');
  fenetre('Que veux-tu créer ?', `<button type="button" class="choix-plus" onclick="fermer();nouveauProjet()"><span class="cp-ic cp-a">${PIC('accueil')}</span><span><b>Nouveau projet</b><small>nom, lieu, client, honoraires</small></span><span class="cp-fl">›</span></button>
    <button type="button" class="choix-plus" onclick="fermer();nouveauClient()"><span class="cp-ic cp-b">${PIC('clients')}</span><span><b>Client potentiel</b><small>juste son nom et son numéro, sans projet</small></span><span class="cp-fl">›</span></button>
    <button type="button" class="choix-plus" onclick="fermer();nouveauBeta()"><span class="cp-ic cp-c">${PIC('beta')}</span><span><b>Bêta testeur</b><small>profil temporaire, supprimé 3 jours après sa 1re connexion</small></span><span class="cp-fl">›</span></button>`,
    [{ t: 'Fermer', c: 'ghost' }]);
  $('#modal').classList.add('feuille');
  const obs = new MutationObserver(() => { if (!$('#modal').classList.contains('on')){ $('#modal').classList.remove('feuille'); if (fab) fab.classList.remove('x'); obs.disconnect(); } });
  obs.observe($('#modal'), { attributes: true, attributeFilter: ['class'] });
}
function nouveauBeta(){
  if (!DEMO && !S.betaOk){ toast('Installez d’abord supabase/v120.sql'); return; }
  fenetre('Nouveau bêta testeur', `
    <label>Nom<input id="b-nom" placeholder="Ex. : Junior Mbappe"></label>
    <label>Téléphone (son identifiant)<input id="b-tel" type="tel" placeholder="699 00 00 00"></label>
    <label class="interr"><span class="grow"><b>Projet d’exemple</b><span class="dim">Villa R+1 fictive avec étapes, échéances et nouvelles, pour tout essayer</span></span><input type="checkbox" id="b-ex" class="sw-in" checked></label>
    <div class="beta-info">${PIC('sablier')}<div><b>Profil temporaire de 3 jours</b><span>Le compteur démarre à sa <b>première connexion</b>. Ensuite, son compte, son projet d’exemple et ses fichiers sont supprimés automatiquement. Il le voit dans son espace.</span></div></div>`,
    [{ t: 'Annuler', c: 'ghost' }, { t: 'Créer le profil bêta', garder: true, f: creerBeta }]);
}
const EX_PHASES = [['Esquisse', 100], ['Avant-projet sommaire (APS)', 100], ['Avant-projet détaillé (APD)', 60], ['Permis de construire', 0], ['Dossier de consultation (DCE)', 0], ['Suivi de chantier', 0]];
const EX_ECH = [['Acompte à la signature', 1300000, -90, true], ['Esquisse', 975000, -60, true], ['Avant-projet sommaire (APS)', 650000, -30, true], ['Avant-projet détaillé (APD)', 1300000, 7, false], ['Permis de construire', 975000, 40, false], ['Dossier de consultation (DCE)', 650000, 80, false], ['Suivi de chantier (solde)', 650000, null, false]];
async function creerBeta(){
  const nom = ($('#b-nom').value || '').trim(), tel = chiffres($('#b-tel').value), ex = $('#b-ex').checked;
  if (!nom || tel.length < 11){ toast('Nom et téléphone valides obligatoires'); return; }
  const mdp = mdpProvisoire(), jour = d => d == null ? null : new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
  let id;
  try {
    attente(true);
    if (DEMO){ id = 'c' + tel; S.clients = (S.clients || []).concat({ id, nom, telephone: tel, note: '', beta: true, beta_premiere: null, beta_jours: 3 }); }
    else {
      try { const j = await req('/auth/v1/signup', { method:'POST', auth:false, body: { email: versEmail(tel), password: mdp, data: { nom, telephone: tel } } }); id = (j.user || j).id; }
      catch(e){ if (/déjà un compte/.test(e.message)) throw new Error('Ce numéro a déjà un compte : cherchez-le dans Clients.'); throw e; }
      if (!id) throw new Error('Compte non créé.');
      await req('/rest/v1/rpc/regler_beta', { method:'POST', body: { p_client: id, p_action: 'activer' } });
      if (ex){
        const [pr] = await req('/rest/v1/projets', { method:'POST', headers: { Prefer: 'return=representation' }, body: { client_id: id, nom: 'Villa R+1 (exemple)', lieu: 'Kotto, Douala', programme: 'Maison individuelle R+1 · 280 m² · projet d’essai' } });
        await req('/rest/v1/phases', { method:'POST', body: EX_PHASES.map(([n, a], i) => ({ projet_id: pr.id, nom: n, avancement: a, ordre: i + 1 })) });
        await req('/rest/v1/echeances', { method:'POST', body: EX_ECH.map(([l, m, d, p], i) => Object.assign({ projet_id: pr.id, libelle: l, montant: m, ordre: i + 1, date_prevue: jour(d) }, p ? { paye_le: jour(d + 1), mode: 'Orange Money' } : {})) });
        await req('/rest/v1/actualites', { method:'POST', body: { projet_id: pr.id, texte: 'Bienvenue dans ce projet d’essai ! Parcourez les onglets, demandez une réunion, posez une remarque : rien n’est réel.' } });
      }
      await charger();
    }
  } catch(e){ attente(false); toast(e.message); return; }
  attente(false); fermer();
  M.page = 'fiche'; M.client = id; navPousser(); render(); window.scrollTo(0, 0);
  montrerAcces(nom, tel, mdp, 'Bêta testeur créé. Voici ses accès :');
}
async function reglerBeta(id, action){
  const txt = { prolonger: 'Prolonger de 3 jours ce profil bêta ?', garder: 'Garder ce client ? Son profil ne sera plus supprimé automatiquement.' }[action];
  if (!await confirmer(txt, action === 'garder' ? 'Garder' : 'Prolonger')) return;
  const x = (S.clients || []).find(y => y.id === id);
  agir(() => { if (!x) return; if (action === 'garder') x.beta = false; else x.beta_jours = (x.beta_jours || 3) + 3; },
       () => req('/rest/v1/rpc/regler_beta', { method:'POST', body: { p_client: id, p_action: action } }), action === 'garder' ? 'Client gardé' : 'Profil prolongé de 3 jours');
}

/* ---------- liste des clients : étiquette Bêta ---------- */
function amClients(){
  const cl = listeClients().sort((a, b) => (a.projets.length ? 1 : 0) - (b.projets.length ? 1 : 0) || a.nom.localeCompare(b.nom));
  const nbPot = cl.filter(c => !c.projets.length && !c.beta).length, nbB = cl.filter(c => c.beta).length;
  return `<div class="am"><div class="hdr"><div class="t"><small>${cl.length} client(s)${nbPot ? ' · ' + nbPot + ' potentiel(s)' : ''}${nbB ? ' · ' + nbB + ' bêta' : ''}</small><b>Clients</b></div><button class="ib" title="Ajouter" onclick="ouvrirPlus()">${PIC('clients')}</button></div>
    <div class="card">${cl.map(c => { const a = (S.activites || []).find(x => x.client_id === c.id);
      return `<div class="ligne" onclick="ficheClient('${c.id}')"><div class="av ${c.beta ? 'av-beta' : ''}">${ini2(c.nom)}</div><div class="grow"><div class="titre">${esc(c.nom)}</div><div class="dim">${esc(telAff(c.tel))} · ${c.projets.length ? c.projets.map(p => esc(p.nom)).join(', ') : 'aucun projet'}</div></div>${c.beta ? betaChip(c) : c.projets.length ? `<span class="chip ok">${c.projets.length} projet${c.projets.length > 1 ? 's' : ''}</span>` : '<span class="chip du">Potentiel</span>'}</div>`; }).join('')}</div>
    <p class="dim" style="text-align:center">Touchez un client pour sa fiche</p></div>${navM()}`;
}
const _listeClients0 = listeClients;
listeClients = function(){
  const cl = _listeClients0();
  (S.clients || []).forEach(x => { const c = cl.find(y => y.id === x.id); if (c) c.beta = betaDe(x); });
  return cl;
};

/* ---------- fiche client revue ---------- */
function amFicheClient(){
  const c = listeClients().find(x => x.id === M.client);
  if (!c){ M.page = 'clients'; return amClients(); }
  const dem = (S.demandes || []).filter(d => d.client_id === c.id && ['attente', 'etude'].includes(d.statut));
  const acts = (S.activites || []).filter(a => a.client_id === c.id), der = acts[0];
  const T = c.projets.reduce((a, p) => a + tot(p), 0), Pa = c.projets.reduce((a, p) => a + paye(p), 0);
  const nDocs = c.projets.reduce((a, p) => a + p.docs.length, 0), nOuv = acts.filter(a => a.type === 'telechargement').length;
  const statut = c.beta ? betaChip(c) : c.projets.length ? '<span class="chip ok">Client</span>' : '<span class="chip du">Potentiel</span>';
  const fin = betaFin(c);
  const act = (k, ic, t, f) => `<button class="fc-act ${k}" onclick="${f}"><span>${ic === 'wa' ? WA_PLEIN : PIC(ic)}</span>${t}</button>`;
  const nomJs = esc(c.nom).replace(/'/g, '’');
  return `<div class="am"><div class="am-retour"><button class="ib" onclick="amAller('clients')">‹</button><div><b>Fiche client</b><span>${c.projets.length ? c.projets.length + ' projet(s)' : c.beta ? 'bêta testeur' : 'client potentiel'}</span></div></div>
    <div class="card fc-tete">
      <div class="fc-av ${c.beta ? 'av-beta' : ''}">${ini2(c.nom)}</div>
      <div class="fc-nom">${esc(c.nom)} <button class="mini" title="Modifier le nom ou le numéro" onclick="modifierClient('${c.id}')">${I.edit}</button></div>
      <div class="fc-tel num">${esc(telAff(c.tel))}</div>
      <div class="fc-st">${statut}<span class="fc-vu">${der ? `<i class="pt-vert"></i>vu ${ilYa(der.cree_le)}` : 'jamais connecté'}</span></div>
      <div class="fc-acts">${act('wa', 'wa', 'WhatsApp', `ouvrirLien(waLien('${c.tel}','Bonjour ${nomJs}, '))`)}${act('', 'tel', 'Appeler', `ouvrirLien('tel:+${chiffres(c.tel)}')`)}${act('', 'cle', 'Mot de passe', `nouveauMdp('${c.id}')`)}${act('', 'envoyer', 'Lien d’accès', `ouvrirLien(waLien('${c.tel}','Bonjour, voici le lien de votre espace projet Smart Tribu : https://smarttribu.github.io/smart-tribu-projets/'))`)}</div>
    </div>
    ${c.beta ? `<div class="card fc-beta">${PIC('sablier')}<div class="grow"><b>Profil bêta testeur</b><span>${fin ? `Suppression automatique le ${fin.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${fin.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · reste ${betaReste(fin)}` : 'Le compteur de 3 jours démarrera à sa première connexion.'}</span>
      <div class="fc-beta-bts"><button class="bt ghost petit" onclick="reglerBeta('${c.id}','prolonger')">Prolonger de 3 jours</button><button class="bt petit" onclick="reglerBeta('${c.id}','garder')">Garder ce client</button></div></div></div>` : ''}
    ${c.projets.length ? `<div class="fc-kpis"><div><small>Honoraires</small><b class="num">${F(T)}</b></div><div><small>Encaissé</small><b class="num" style="color:var(--rev)">${F(Pa)}</b></div><div><small>Reste dû</small><b class="num" style="color:var(--epa)">${F(T - Pa)}</b></div></div>` : ''}
    ${dem.map(carteDemandeArchi).join('')}
    ${c.projets.length ? `<div class="card"><h3>Ses projets</h3>${c.projets.map(p => { const pr = prochaine(p);
      return `<div class="fc-pj" onclick="amProjet('${p.id}')"><div class="am-ln"><b>${esc(p.nom)}</b><b class="num">${av(p)} %</b></div><div class="dim">${esc(p.lieu || '')}${pr ? ' · prochaine échéance : ' + esc(pr.lib) + ' (' + F(pr.montant) + ')' : ' · à jour'}</div>${barreM(p)}</div>`; }).join('')}</div>`
      : `<button class="bt large" style="margin-bottom:12px" onclick="nouveauProjet({ client: '${esc(c.nom).replace(/'/g, '&#39;')}', tel: '${c.tel}' })">+ Créer un projet pour ce client</button>`}
    <div class="card"><h3>Son activité <small>${acts.length ? nOuv + ' PDF ouvert(s) sur ' + nDocs : ''}</small></h3>${acts.slice(0, 4).map(a => `<div class="fc-l"><span class="fc-li">${PIC(a.type === 'connexion' ? 'clients' : 'telecharge')}</span><div class="grow"><b>${a.type === 'connexion' ? 'Connexion' : esc(a.texte || 'PDF ouvert')}</b><span class="dim">${ilYa(a.cree_le)}</span></div></div>`).join('') || '<p class="dim">Pas encore d’activité.</p>'}</div>
    ${c.projets.length ? `<button class="bt ghost large" style="margin-bottom:8px" onclick="nouveauProjet({ client: '${esc(c.nom).replace(/'/g, '&#39;')}', tel: '${c.tel}' })">+ Nouveau projet pour ce client</button>` : ''}
    ${zoneSuppressionCompte(c)}</div>${navM()}`;
}

/* ---------- échéances : titres proposés d'après les étapes du projet ---------- */
function sugEch(p, e){
  const deja = new Set(p.echeances.filter(x => !e || x.id !== e.id).map(x => x.lib.toLowerCase()));
  const etapes = p.phases.map(f => f.n).filter(n => !deja.has(n.toLowerCase()));
  const autres = ['Acompte à la signature', 'Solde à la livraison'].filter(n => !deja.has(n.toLowerCase()));
  const champ = $('#f-lib'); if (!champ) return;
  const puce = n => `<button type="button" class="pe" onclick="const i=$('#f-lib');i.value=this.textContent;document.querySelectorAll('.sug-ech .pe').forEach(b=>b.classList.toggle('on',b===this))">${esc(n)}</button>`;
  champ.closest('label').insertAdjacentHTML('afterend', `<div class="sug-ech">${etapes.length ? `<small>${PI('etapes')} Étapes du projet</small><div class="puces-e">${etapes.map(puce).join('')}</div>` : ''}${autres.length ? `<small>Autres</small><div class="puces-e">${autres.map(puce).join('')}</div>` : ''}</div>`);
}
const _editerEcheance0 = editerEcheance;
editerEcheance = function(id){ const r = _editerEcheance0(id); sugEch(P(), id ? trouverEch(id) : null); return r; };
const _amEditerEcheance0 = amEditerEcheance;
amEditerEcheance = function(id){ const r = _amEditerEcheance0(id); sugEch(P(), trouverEch(id)); return r; };

/* ---------- factures : suppression aussi après publication ---------- */
const _voirFacture0 = voirFacture;
voirFacture = function(fid, ouvrirPdf){
  _voirFacture0(fid, ouvrirPdf);
  const f = (S.factures || []).find(x => x.id === fid), carte = document.querySelector('#modal .fx-v');
  if (f && f.publiee_le && carte) carte.insertAdjacentHTML('beforeend', `<button class="bt ghost large fx-sup" onclick="supprimerFacturePubliee('${f.id}')">${PI('poubelle')} Supprimer la facture</button><p class="dim fx-sup-n">Le client ne la verra plus et le PDF est effacé. Les échéances déjà créées restent.</p>`);
};
async function supprimerFacturePubliee(fid){
  const f = (S.factures || []).find(x => x.id === fid); if (!f) return;
  if (!await confirmer('Supprimer la facture N° ' + f.numero + ' (' + F(f.total) + ') ?\nLe client ne la verra plus et son PDF sera effacé. Impossible d’annuler.', 'Supprimer')) { voirFacture(fid); return; }
  try {
    attente(true);
    const [p, d] = f.document_id ? trouverDoc(f.document_id) : [];
    if (!DEMO){
      await req('/rest/v1/factures?id=eq.' + f.id, { method:'PATCH', body: { annule_le: new Date().toISOString(), document_id: null } });
      if (d){ await effacerPdfs([d.chemin]); await req('/rest/v1/documents?id=eq.' + d.id, { method:'DELETE' }); }
    }
    if (p && d) p.docs = p.docs.filter(x => x.id !== d.id);
    S.factures = S.factures.filter(x => x.id !== fid); if (DEMO) LS.set('st_demo_fac', S.factures);
    attente(false); fermer(); render(); toast('Facture supprimée');
  } catch(err){ attente(false); toast('Suppression impossible : ' + (err.message || err)); }
}

/* ---------- espace client : bandeau bêta testeur ---------- */
function bandeauBeta(){
  const moi = DEMO ? (QS.has('beta') ? { beta: { premiere: new Date(Date.now() - 18 * 3600e3).toISOString(), jours: 3 } } : null) : S.moi;
  if (!moi || !betaDe(moi)) return '';
  const fin = betaFin(moi);
  return `<div class="cv-beta">${PIC('beta')}<div class="grow"><b>Profil bêta testeur</b><span>Merci de tester Smart Tribu Projets ! Ce profil est temporaire : il sera <b>supprimé ${fin ? 'le ' + fin.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + fin.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '3 jours après votre première connexion'}</b>, avec ses données.</span></div>${fin ? `<div class="cv-beta-t"><b class="num">${betaReste(fin)}</b><small>restants</small></div>` : ''}</div>`;
}
const _rClientV20 = rClientV2;
rClientV2 = function(){ const h = _rClientV20(), i = h.indexOf('</div>', h.indexOf('reglagesClient()')) + 6; return i > 5 ? h.slice(0, i) + bandeauBeta() + h.slice(i) : h; };

/* ---------- démo : un bêta testeur ---------- */
if (DEMO){
  S.clients = (S.clients || []).concat({ id: 'cb1', nom: 'Junior Mbappe', telephone: '237690112233', note: '', beta: true, beta_premiere: new Date(Date.now() - 18 * 3600e3).toISOString(), beta_jours: 3 });
  setTimeout(() => { const am = QS.get('am2'); if (am === 'fiche-beta'){ M.page = 'fiche'; M.client = 'cb1'; } else if (am === 'fiche'){ M.page = 'fiche'; M.client = 'c1'; } render(); }, 0);
}
