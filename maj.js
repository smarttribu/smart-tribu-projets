/* =====================================================================
   1.19 : MISES À JOUR consultables
   - carte « Mises à jour » (icône de téléchargement) : client au-dessus de « Votre projet » (en dessous s'il y a une relance de
     l'architecte ou une échéance dépassée) ; architecte : icône dans l'en-tête + Compte
   - fenêtre : version installée, « Rechercher une mise à jour », liste des versions (versions.json, tenu par publier_web.ps1)
   - une version : nouveautés selon le profil (architecte / client), installation pas à pas, Google Play Protect
   La fenêtre automatique « Mise à jour disponible » (verifierMiseAJour, app.js) reste en place.
   ===================================================================== */
const MAJ = { v: null, hist: null, quand: 0, err: false };
const majArchi = () => DEMO ? vueDemo !== 'client' : S.role === 'architecte';
const majDispo = () => !!(MAJ.v && MAJ.v.code > VERSION_APP.code);
const majDate = s => s ? D(String(s).slice(0, 10)) : '';

async function majInfos(force){
  if (!force && MAJ.quand && Date.now() - MAJ.quand < 6e5) return MAJ;
  const lire = async u => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  try { MAJ.v = await lire(URL_SITE + 'version.json?t=' + Date.now()); MAJ.err = false; } catch(e){ MAJ.err = true; }
  try { MAJ.hist = await lire(URL_SITE + 'versions.json?t=' + Date.now()); }
  catch(e){ if (!MAJ.hist) try { MAJ.hist = await lire('versions.json?v=' + VERSION_APP.code); } catch(x){} }   // copie embarquée
  MAJ.quand = Date.now();
  return MAJ;
}
function majListe(){
  const h = ((MAJ.hist && MAJ.hist.versions) || []).slice();
  if (MAJ.v && !h.some(x => x.code === MAJ.v.code)) h.unshift({ nom: MAJ.v.nom, code: MAJ.v.code, date: MAJ.v.date, architecte: MAJ.v.nouveautes_architecte || [], client: MAJ.v.nouveautes_client || [] });
  return h.sort((a, b) => b.code - a.code);
}

/* ---------- carte et icône ---------- */
function carteMaj(){
  const d = majDispo();
  return `<button class="card cv-maj ${d ? 'dispo' : ''}" onclick="ouvrirMaj()"><span class="cv-maj-ic">${I.dl}${d ? '<i></i>' : ''}</span>
    <span class="grow"><b>${d ? 'Mise à jour disponible · ' + esc(MAJ.v.nom) : 'Mises à jour'}</b><span class="dim">${d ? 'Touchez pour voir les nouveautés et installer' : 'Version ' + esc(VERSION_APP.nom) + (MAJ.v ? ' · à jour' : ' · rechercher une mise à jour')}</span></span><span class="chev">›</span></button>`;
}
const iconeMaj = () => `<button class="ib ib-maj" title="Mises à jour" onclick="ouvrirMaj()">${I.dl}${majDispo() ? '<span class="am-pas">1</span>' : ''}</button>`;

/* ---------- fenêtre « Mises à jour » ---------- */
function ouvrirMaj(){
  const m = $('#modal'), d = majDispo(), l = majListe();
  m.innerHTML = `<div class="card maj-p">
    <div class="fx-tete"><div><small>MISES À JOUR</small><h3>Smart Tribu Projets</h3><span class="dim">Installée : version ${esc(VERSION_APP.nom)}${window.Android ? ' · Android' : ' · web'}</span></div><button class="fx-x gros" onclick="fermer()">×</button></div>
    <div class="maj-etat ${d ? 'dispo' : 'ok'}" id="maj-statut">${d ? `<b>Nouvelle version ${esc(MAJ.v.nom)} disponible</b><span>Publiée le ${majDate(MAJ.v.date)}</span>`
      : MAJ.err ? '<b>Pas de connexion</b><span>Impossible de vérifier pour l’instant</span>' : MAJ.v ? `<b>Votre application est à jour</b><span>Dernière vérification ${ilYa(new Date(MAJ.quand).toISOString())}</span>` : '<b>Rechercher une mise à jour</b><span>Touchez le bouton ci-dessous</span>'}</div>
    ${d ? `<button class="bt large" onclick="majInstaller()">${I.dl} Mettre à jour</button>` : ''}
    <button class="bt ghost large" id="maj-chercher" onclick="majRechercher()">🔍 Rechercher une mise à jour</button>
    <div class="fx-titre">Versions</div>
    <div class="maj-liste">${l.map(x => `<button class="maj-v" onclick="majVersion(${x.code})"><span class="grow"><b>Version ${esc(x.nom)}</b><span class="dim">${majDate(x.date)} · ${((majArchi() ? x.architecte : x.client) || []).length} nouveauté(s)</span></span>
      ${x.code === VERSION_APP.code ? '<span class="chip ok">Installée</span>' : x.code > VERSION_APP.code ? '<span class="chip du">Nouvelle</span>' : ''}<span class="chev">›</span></button>`).join('') || '<p class="dim">Historique indisponible hors connexion.</p>'}</div>
  </div>`;
  m.classList.add('on');
}
async function majRechercher(){
  const b = $('#maj-chercher'); if (b){ b.disabled = true; b.textContent = 'Recherche…'; }
  await majInfos(true);
  ouvrirMaj(); render(); if ($('#modal')) $('#modal').classList.add('on');
  toast(majDispo() ? 'Nouvelle version ' + MAJ.v.nom + ' disponible' : MAJ.err ? 'Pas de connexion' : 'Votre application est à jour');
}
function majInstaller(){
  if (!majDispo()) return;
  if (window.Android || QS.has('testmaj')) fenetreMaj(MAJ.v, {});
  else { sessionStorage.removeItem('st_maj_web'); location.replace(location.pathname + '?maj=' + MAJ.v.code); }   // web : recharger
}

/* ---------- une version : nouveautés, installation, Play Protect ---------- */
const MAJ_INSTALL = `<ol class="maj-etapes">
  <li>Touchez <b>Mettre à jour</b> : le fichier se télécharge <b>dans l’appli</b> (barre de progression), sans navigateur.</li>
  <li>La première fois seulement, Android ouvre un réglage : activez <b>« Autoriser cette source »</b> pour Smart Tribu Projets, revenez, puis touchez à nouveau <b>Mettre à jour</b>.</li>
  <li>Android demande <b>« Voulez-vous mettre à jour cette application ? »</b> : touchez <b>Mettre à jour</b>.</li>
  <li>L’appli se ferme pendant l’installation, puis une notification permet de la rouvrir. <b>Vos données, documents et connexion sont conservés.</b></li></ol>`;
const MAJ_PP = `<p>L’application est distribuée directement par Smart Tribu, hors Google Play. Au moment de l’installation, <b>Google Play Protect</b> peut, par précaution, afficher « Appli dangereuse bloquée » pour une appli qu’il ne connaît pas encore. Ce n’est pas un virus : une analyse Play Protect de l’appli installée indique « aucune appli dangereuse ».</p>
  <ol class="maj-etapes"><li>Sur le message de Google, touchez <b>« Plus de détails »</b>.</li><li>Touchez <b>« Installer quand même »</b>.</li><li>L’installation se termine normalement.</li></ol>`;
function majVersion(code){
  const x = majListe().find(y => y.code === code); if (!x) return;
  const n = (majArchi() ? x.architecte : x.client) || [], m = $('#modal');
  m.innerHTML = `<div class="card maj-p">
    <div class="fx-tete"><div><small>VERSION ${esc(x.nom)}</small><h3>Nouveautés</h3><span class="dim">${majDate(x.date)}${x.code === VERSION_APP.code ? ' · installée sur cet appareil' : x.code > VERSION_APP.code ? ' · pas encore installée' : ''}</span></div><button class="fx-x gros" onclick="fermer()">×</button></div>
    <ul class="liste-maj">${n.map(t => `<li>${esc(t)}</li>`).join('') || '<li>Améliorations et corrections.</li>'}</ul>
    ${x.code > VERSION_APP.code && x.code === (MAJ.v || {}).code ? `<button class="bt large" onclick="majInstaller()">${I.dl} Mettre à jour</button>` : ''}
    <details class="maj-d" ${x.code > VERSION_APP.code ? 'open' : ''}><summary>Comment se passe l’installation</summary>${MAJ_INSTALL}</details>
    <details class="maj-d"><summary>Google Play Protect</summary>${x.pp ? `<p class="maj-pp"><b>Cette version :</b> ${esc(x.pp)}</p>` : ''}${MAJ_PP}</details>
    <button class="bt ghost large" onclick="ouvrirMaj()">‹ Toutes les versions</button>
  </div>`;
  m.classList.add('on');
}

// au démarrage : savoir s'il y a du nouveau (la carte et l'icône changent), sans gêner
setTimeout(() => majInfos().then(() => { if (majDispo() && S.pret && !$('#modal').classList.contains('on')) render(); }), 2500);
