/* =====================================================================
   1.18.8 : CONDITIONS D'UTILISATION + RÉGLAGE « EXPÉRIENCE AMÉLIORÉE »
   - Le client accepte une fois les conditions (date enregistrée : supabase/v1188.sql).
   - 1.18.9 : « Expérience améliorée » (vérification toutes les 2 min) RÉSERVÉE À L'ARCHITECTE (Compte) ; les clients gardent
     les réglages d'Android (15 min). L'APK n'a plus l'autorisation batterie (Play Protect) : Hermann règle une fois
     « Ne pas optimiser » dans la liste batterie d'Android ; le réglage reste après les mises à jour.
   ===================================================================== */
const CGU_VERSION = 1;
const CGU_DATE = '4 décembre 2026';
const CGU_ARTICLES = () => [
  ['Objet', `Smart Tribu Projets est l’espace privé qui relie <b>Hermann Churcky, architecte designer (Smart Tribu, Douala)</b> à ses clients. Il sert à suivre votre projet : avancement, plans à valider, échéancier, factures et reçus, réunions, messages et documents de votre terrain. L’application est réservée aux clients de Smart Tribu ; elle n’est pas proposée au public.`],
  ['Votre accès', `Votre identifiant est votre numéro de téléphone. Votre mot de passe est personnel : ne le communiquez à personne. Toute action faite depuis votre compte (validation d’un plan, demande de modification, envoi d’une pièce) est considérée comme faite par vous. En cas de perte ou de doute, demandez à votre architecte un nouveau mot de passe.`],
  ['Plans et documents', `Les plans, images 3D et documents déposés par l’architecte restent sa <b>propriété intellectuelle</b>. Vous pouvez les consulter, les télécharger et les transmettre aux personnes qui travaillent sur votre projet (entreprise, banque, administration). Leur réutilisation pour un autre projet ou leur diffusion publique demande l’accord écrit de l’architecte.`],
  ['Validations', `Quand vous touchez <b>« Je valide »</b> sur un plan, cela vaut accord écrit sur cette version. Une demande de modification ou un refus est transmis à l’architecte avec votre commentaire. Chaque version reste conservée avec sa date, pour vous comme pour lui.`],
  ['Paiements et factures', `Les factures, échéances et reçus affichés dans l’application ont valeur d’information et de justificatif. L’application n’encaisse aucun argent : les paiements se font par Orange Money, Mobile Money ou virement, aux coordonnées indiquées sur la facture. Un paiement est marqué « payé » quand l’architecte l’a reçu ; certains plans ne s’ouvrent qu’après le paiement de l’échéance prévue.`],
  ['Pièces que vous envoyez', `Vous pouvez envoyer plan cadastral, plan de l’existant, titre foncier ou autres pièces (PDF ou photo, <b>3 Mo au plus</b> par document). Vous garantissez avoir le droit de les transmettre. Elles ne sont visibles que par vous et votre architecte, et servent uniquement à votre projet.`],
  ['Notifications et fonctionnement en arrière-plan', `Pour vous prévenir d’une nouveauté (plan à valider, paiement, réunion, message), l’application vérifie régulièrement s’il y a du nouveau, <b>toutes les 15 minutes environ</b>, selon les réglages de batterie de votre téléphone, que l’application ne modifie pas. Chaque vérification est une petite requête sécurisée vers le serveur du projet (quelques kilo-octets). Vous pouvez couper les notifications dans les réglages d’Android.`],
  ['Données personnelles', `Seuls sont enregistrés : votre nom, votre numéro, les documents et messages de votre projet, et la date de vos actions. Ils sont hébergés chez Supabase (serveurs en Europe), accessibles seulement à vous et à votre architecte. Aucune publicité, aucun pistage, aucune revente. Sur simple demande, votre compte et ses données sont supprimés.`],
  ['Mises à jour', `L’application est distribuée directement par Smart Tribu, hors Google Play. Les mises à jour se téléchargent depuis le site de Smart Tribu et vous confirmez vous-même leur installation. Android peut afficher un avertissement de sécurité pour une application qui ne vient pas du Play Store : c’est une précaution générale, pas un défaut de l’application.`],
  ['Responsabilité', `L’application est un outil de suivi : elle ne remplace ni le contrat d’architecte ni les documents signés. En cas d’écart, le contrat et les pièces signées font foi. L’architecte fait de son mieux pour que l’application reste disponible, sans pouvoir garantir l’absence de coupure (réseau, téléphone, serveur).`],
  ['Contact', `Hermann Churcky · Smart Tribu, Makepe, Douala · WhatsApp ${esc(telAff(C.whatsappArchitecte || ''))}. Ces conditions peuvent évoluer : la nouvelle version vous sera présentée à l’ouverture de l’application.`]];
const cguHtml = () => `<div class="cgu-txt"><p class="dim">Version du ${CGU_DATE}</p>${CGU_ARTICLES().map(([t, x], i) => `<h4>${i + 1}. ${t}</h4><p>${x}</p>`).join('')}</div>`;

const fondAndroid = () => !!(window.Android && Android.fondLibre);
const fondActif = () => fondAndroid() && !!Android.fondLibre();
function demanderFond(){
  if (!fondAndroid() || fondActif()) return;
  fenetre('Activer l’expérience améliorée', `<p style="font-size:14px;line-height:1.6">Android va ouvrir sa liste <b>Optimisation de la batterie</b> :</p>
    <ol class="xp-etapes"><li>en haut, choisissez <b>Toutes les applis</b></li><li>touchez <b>Smart Tribu Projets</b></li><li>choisissez <b>Ne pas optimiser</b>, puis revenez</li></ol>
    <p class="dim" style="font-size:12.5px">À faire une seule fois : le réglage reste après les mises à jour.</p>`,
    [{ t: 'Ouvrir la liste', f: () => { try { Android.autoriserFond(); } catch(e){}
       const t0 = Date.now(), v = setInterval(() => { if (fondActif()){ clearInterval(v); toast('Expérience améliorée activée'); } else if (Date.now() - t0 > 180000) clearInterval(v); }, 2000); } },
     { t: 'Annuler', c: 'ghost' }]);
}

/* ---------- acceptation à l'ouverture (clients) ---------- */
async function verifierCgu(){
  if (DEMO || S.role === 'architecte' || !session) return;
  if (LS.get('st_cgu_' + session.uid) >= CGU_VERSION) return;
  try { const r = await req('/rest/v1/profils?select=cgu_version&id=eq.' + session.uid);
    if (r.length && (r[0].cgu_version || 0) >= CGU_VERSION){ LS.set('st_cgu_' + session.uid, r[0].cgu_version); return; } }
  catch(e){ /* colonne pas encore installée : on présente quand même les conditions */ }
  montrerCgu(true);
}
function montrerCgu(accepter){
  const m = $('#modal');
  m.innerHTML = `<div class="card cgu"><h3>Conditions d’utilisation</h3>
    ${accepter ? '<p class="cgu-intro">Bienvenue dans votre espace projet. Lisez ces conditions puis touchez <b>« J’accepte »</b>.</p>' : ''}
    ${cguHtml()}
    <div class="actions">${accepter ? '<button class="bt" id="cgu-ok">J’accepte</button>' : '<button class="bt" id="cgu-ok">Fermer</button>'}</div></div>`;
  m.classList.add('on');
  $('#cgu-ok').onclick = async () => {
    fermer();
    if (!accepter) return;
    LS.set('st_cgu_' + session.uid, CGU_VERSION);
    req('/rest/v1/rpc/accepter_cgu', { method:'POST', body: { p_version: CGU_VERSION } }).catch(() => {});
    toast('Merci, bonne visite de votre projet');
  };
}

/* ---------- réglage « expérience améliorée » ---------- */
function blocExperience(){
  const actif = fondActif();
  return `<div class="xp ${actif ? 'on' : ''}">
    <div class="xp-h"><span class="xp-ic">${PIC('eclair')}</span><span class="grow"><b>Expérience améliorée</b><small>${!fondAndroid() ? 'Disponible dans l’application Android' : actif ? 'Activée : nouveautés en 2 minutes environ' : 'Désactivée : nouveautés toutes les 15 minutes environ'}</small></span><span class="chip ${actif ? 'ok' : 'du'}">${actif ? 'Activée' : 'Désactivée'}</span></div>
    <div class="xp-2"><div><div class="xp-t plus">Avantages</div><ul><li>Notifications en 2 minutes environ, même en veille</li><li>Plans à valider, paiements, réunions et messages sans ouvrir l’appli</li><li>Reprend tout seul après un redémarrage</li></ul></div>
      <div><div class="xp-t moins">Inconvénients</div><ul><li>L’appli travaille brièvement en arrière-plan (petite vérification toutes les 2 min)</li><li>Un peu plus de batterie et de données (quelques Ko par vérification)</li><li>Android la classe parmi les applis « non optimisées »</li></ul></div></div>
    ${fondAndroid() ? (actif ? `<button class="bt ghost large" onclick="desactiverFond()">Désactiver</button>` : `<button class="bt large" onclick="fermer();setTimeout(demanderFond, 80)">Activer</button><p class="dim xp-n">Réservé à votre compte : vos clients gardent les réglages de leur téléphone.</p>`) : ''}</div>`;
}
function desactiverFond(){
  fermer();
  fenetre('Désactiver l’expérience améliorée', `<p style="font-size:14px;line-height:1.55">Android va ouvrir la liste des applications et de la batterie.<br>Choisissez <b>Toutes les applis</b>, <b>Smart Tribu Projets</b>, puis <b>« Optimiser »</b>. Les nouveautés arriveront ensuite toutes les 15 minutes environ.</p>`,
    [{ t: 'Ouvrir les réglages', f: () => { try { if (Android.reglagesBatterie) Android.reglagesBatterie(); else Android.autoriserFond(); } catch(e){} } }, { t: 'Annuler', c: 'ghost' }]);
}
// 1.19 : son de l'animation d'ouverture, coupable
const ligneSonIntro = () => window.Android && Android.sonIntro ? `<button class="bt ghost large xp-son" style="margin-bottom:8px" onclick="LS.set('st_son_intro', LS.get('st_son_intro') === false);this.outerHTML=ligneSonIntro()">${PI('son')} Son à l’ouverture : <b>${LS.get('st_son_intro') === false ? 'coupé' : 'activé'}</b></button>` : '';
function reglagesClient(){
  const le = LS.get('st_cgu_' + (session ? session.uid : ''));
  fenetre('Réglages', `<button class="bt ghost large" style="margin-bottom:8px" onclick="fermer();setTimeout(ouvrirMaj, 80)">${I.dl} Mises à jour</button><button class="bt ghost large" style="margin-bottom:8px" onclick="fermer();setTimeout(changerMdp, 80)">${PI('cle')} Changer mon mot de passe</button>${ligneSonIntro()}<button class="bt ghost large" onclick="fermer();setTimeout(() => montrerCgu(false), 80)">${PI('documents')} Conditions d’utilisation${le ? ' <small class="dim">(acceptées)</small>' : ''}</button>${typeof ligneVersion === 'function' ? ligneVersion() : ''}`,
    [{ t: PI('sortie') + ' Se déconnecter', c: 'ghost', f: () => deconnexion() }, { t: 'Fermer' }]);
}
