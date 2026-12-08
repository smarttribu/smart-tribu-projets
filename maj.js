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
  MAJ.quand = Date.now();
  return MAJ;
}

/* ---------- carte et icône : seulement quand une nouvelle version n'est pas installée (1.20) ---------- */
function carteMaj(){
  if (!majDispo()) return '';
  return `<button class="card cv-maj dispo" onclick="ouvrirMaj()"><span class="cv-maj-ic">${I.dl}<i></i></span>
    <span class="grow"><b>Nouvelle version ${esc(MAJ.v.nom)} disponible</b><span class="dim">Touchez pour voir les nouveautés et installer</span></span><span class="chev">›</span></button>`;
}
const iconeMaj = () => majDispo() ? `<button class="ib ib-maj" title="Mise à jour disponible" onclick="ouvrirMaj()">${I.dl}<span class="am-pas">1</span></button>` : '';

/* ---------- fenêtre « Mises à jour » : plus d'historique, seulement la nouvelle version ---------- */
function ouvrirMaj(){
  const m = $('#modal'), d = majDispo(), n = d ? ((majArchi() ? MAJ.v.nouveautes_architecte : MAJ.v.nouveautes_client) || MAJ.v.nouveautes || []) : [];
  m.innerHTML = `<div class="card maj-p">
    <div class="fx-tete"><div><small>MISES À JOUR</small><h3>Smart Tribu Projets</h3><span class="dim">Installée : version ${esc(VERSION_APP.nom)}${window.Android ? ' · Android' : ' · web'}</span></div><button class="fx-x gros" onclick="fermer()">×</button></div>
    <div class="maj-etat ${d ? 'dispo' : 'ok'}" id="maj-statut">${d ? `<b>Nouvelle version ${esc(MAJ.v.nom)} disponible</b><span>Publiée le ${majDate(MAJ.v.date)}</span>`
      : MAJ.err ? '<b>Pas de connexion</b><span>Impossible de vérifier pour l’instant</span>' : MAJ.v ? `<b>Votre application est à jour</b><span>Dernière vérification ${ilYa(new Date(MAJ.quand).toISOString())}</span>` : '<b>Rechercher une mise à jour</b><span>Touchez le bouton ci-dessous</span>'}</div>
    ${d ? `<div class="fx-titre">Nouveautés</div><ul class="liste-maj">${n.map(t => `<li>${esc(t)}</li>`).join('') || '<li>Améliorations et corrections.</li>'}</ul>
      <button class="bt large" onclick="majInstaller()">${I.dl} Mettre à jour</button>
      <details class="maj-d"><summary>Comment se passe l’installation</summary>${MAJ_INSTALL}</details>
      <details class="maj-d"><summary>Google Play Protect</summary>${MAJ_PP}</details>` : ''}
    <button class="bt ghost large" id="maj-chercher" onclick="majRechercher()">${PI('loupe')} Rechercher une mise à jour</button>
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
// au démarrage : savoir s'il y a du nouveau (la carte et l'icône changent), sans gêner
setTimeout(() => majInfos().then(() => { if (majDispo() && S.pret && !$('#modal').classList.contains('on')) render(); }), 2500);

