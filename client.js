/* Smart Tribu Projets 1.18 : espace client en 4 onglets (Accueil · Paiements · Plans · Suivi)
   Chargé AVANT app.js : n'utilise les fonctions d'app.js qu'au moment de l'appel. */

const CV = { onglet: 'accueil', plans: null, anim: true, vus: null, nouveau: {} };
const CV_SAL = () => { const h = new Date().getHours(); return h >= 18 || h < 4 ? 'Bonsoir' : 'Bonjour'; };
const cvJours = s => s ? Math.round((new Date(String(s).slice(0, 10) + 'T12:00') - new Date(aujourdhui() + 'T12:00')) / 864e5) : null;
const cvDans = j => j == null ? 'date à définir' : j === 0 ? 'aujourd’hui' : j === 1 ? 'demain' : j > 0 ? 'dans ' + j + ' j' : 'en retard de ' + (-j) + ' j';
const cvIlYa = s => { const j = -cvJours(s); return j < 0 ? cvDans(-j) : j === 0 ? 'aujourd’hui' : j === 1 ? 'hier' : j < 31 ? 'il y a ' + j + ' j' : D(String(s).slice(0, 10)); };
const cvCourt = n => { const m = /\(([^)]+)\)/.exec(n); if (m) return m[1]; const w = String(n).split(/\s+/);
  return /^suivi/i.test(n) ? 'Chantier' : /^permis/i.test(n) ? 'Permis' : w[0]; };
const estRecu = d => /^Reçu R-\d{4}-\d+/.test(d.t || '');
const recuDe = (p, e) => p.docs.filter(d => d.e === e.id && estRecu(d)).pop();
const cvFin = p => p.phases.length > 0 && p.phases.every(f => f.av >= 100);
const cvAvis = p => (S.avisP || (DEMO ? LS.get('st_demo_avis') : null) || {})[p.id] || null;
const ETOILES = n => Array.from({ length: 5 }, (_, i) => `<span class="et ${i < n ? 'on' : ''}">${PI('etoile')}</span>`).join('');

function cvAller(o, sous){
  CV.onglet = o; if (sous) CV.plans = sous; CV.anim = true; delete CV.nouveau[o];
  render(); window.scrollTo(0, 0);
}

/* ---------- rendu principal ---------- */
function rClientV2(){
  const p = P();
  const tete = nom => `<div class="hdr">${tuile(40)}<div class="t"><small>${CV_SAL()},</small><b>${esc(nom)}</b></div><button class="ib" title="Réglages" onclick="reglagesClient()">${PIC('reglages')}</button></div>`;
  if (!p) return `<div class="client">${tete(S.moi ? S.moi.nom : '')}
    <div class="card vide">Votre architecte n’a pas encore créé votre projet.<br>Vous pouvez lui en demander un ci-dessous.</div>${blocDemandesClient()}${carteArchi()}</div>`;
  const aValider = derniers(p).filter(d => etatDoc(d) === 'attente' && libre(p, d));
  const corps = { accueil: cvAccueil, paiements: cvPaiements, plans: cvPlans, suivi: cvSuivi }[CV.onglet] || cvAccueil;
  cvNouveautes(p);
  const anim = CV.anim && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (CV.anim){ CV.anim = false; if (anim) setTimeout(cvCompter, 30); }
  const nb = (id, ic, l, n) => `<button class="${CV.onglet === id ? 'on' : ''}${CV.nouveau[id] ? ' cv-neuf' : ''}" onclick="cvAller('${id}')">${PIC(ic)}${n ? `<i class="cv-pas">${n}</i>` : ''}${l}</button>`;
  return `<div class="client view cv cv-${CV.onglet}${anim ? ' cv-anim' : ''}">
  ${tete(p.client.nom || (S.moi ? S.moi.nom : ''))}
  ${S.horsLigne ? `<div class="cv-horsligne">${PIC('telecharge')}<span>Hors connexion · données du ${new Date(S.horsLigne).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. Les documents déjà ouverts restent lisibles.</span></div>` : ''}
  ${S.projets.length > 1 ? `<select style="width:100%;margin-bottom:12px" onchange="choisir(this.value)">${S.projets.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select>` : ''}
  ${corps(p, aValider)}
  </div>
  <nav class="nav"><div class="in">${nb('accueil', 'accueil', 'Accueil')}${nb('paiements', 'paiements', 'Paiements')}<button class="fab fab-wa" title="Écrire à l’architecte sur WhatsApp" onclick="ouvrirLien(waLien(C.whatsappArchitecte||'','Bonjour, au sujet de mon projet ${esc(p.nom).replace(/&#39;/g, '’')} : '))">${WA_PLEIN}</button>${nb('plans', 'documents', 'Documents', aValider.length)}${nb('suivi', 'etapes', 'Suivi')}</div></nav>`;
}

/* ---------- Accueil ---------- */
function cvAccueil(p, aValider){
  const a = av(p), cours = p.phases.findIndex(f => f.av < 100), ph = p.phases[cours];
  const proch = p.echeances.find(e => !e.paye);
  // 1.19 : onglet « Téléchargement » (mises à jour) entre la relance de l'architecte et « Votre projet »
  const alertes = window.cvAlertes ? cvAlertes(p) : '', maj = window.carteMaj ? carteMaj() : '';
  return `${alertes}${maj}<div class="card hero cv-hero">
    <span class="badge"><i></i>VOTRE PROJET</span>
    <h1 class="grad">${esc(p.nom)}</h1><div class="lieu">${esc([p.lieu, p.programme].filter(Boolean).join(' · '))}</div>
    <div class="rond">${anneau(a, 76)}<div><div class="pc">${a} %</div>
      ${ph ? `<span class="cv-chip">En cours · ${esc(cvCourt(ph.n))}</span><div class="dim cv-sous">${esc(ph.n)} : ${ph.av} % réalisé</div>` : '<span class="cv-chip ok">Projet terminé</span>'}</div></div>
  </div>
  ${cvFrise(p, cours)}
  <div class="cv-titre">À faire maintenant</div>
  ${cvAFaire(p, aValider, proch)}
  ${cvFil(p)}
  ${cvFin(p) ? cvCarteAvis(p) : ''}
  ${carteArchi()}`;
}
function cvFrise(p, cours){
  if (!p.phases.length) return '';
  return `<div class="card cv-frise">${p.phases.map((f, i) => { const c = f.av >= 100 ? 'fini' : i === cours ? 'cours' : '';
    return `<div class="cv-et ${c}" style="--i:${i}"><i>${f.av >= 100 ? I.ok : ''}</i><span>${esc(cvCourt(f.n))}</span></div>`; }).join('<b class="cv-tr"></b>')}</div>`;
}
function cvAFaire(p, aValider, proch){
  const cartes = [];
  aValider.forEach(d => cartes.push(`<button class="cv-af ambre" onclick="cvAller('plans','valider')"><small>À VALIDER</small><b>${esc(d.t)} ${VER(d)}</b>
    <span class="dim">Publié ${cvIlYa(d.le)}</span><span class="cv-af-bt">Voir et valider ›</span></button>`));
  if (proch){ const j = cvJours(proch.date);
    cartes.push(`<button class="cv-af ${j != null && j < 0 ? 'rouge' : 'turq'}" onclick="cvAller('paiements')"><small>ÉCHÉANCE · ${esc(cvDans(j)).toUpperCase()}</small><b>${esc(proch.lib)}</b>
      <span class="cv-af-m num">${F(proch.montant)}</span><span class="cv-af-bt">Payer ›</span></button>`); }
  reunionsDe(p).filter(x => x.statut === 'confirmee' && x.debut && new Date(x.debut) > Date.now()).slice(0, 2).forEach(x =>
    cartes.push(`<button class="cv-af creme" onclick="cvAller('suivi')"><small>RÉUNION</small><b>${esc(x.objet)}</b><span class="dim">${esc(quandR(x.debut))}</span><span class="cv-af-bt">Détails ›</span></button>`));
  if (typeof piecesManquantes === 'function' && piecesManquantes(p) && !cvFin(p)) cartes.push(`<button class="cv-af creme" onclick="cvAller('plans','pieces')"><small>PIÈCES DU TERRAIN</small><b>Envoyez vos documents</b><span class="dim">Plan cadastral, plan de l’existant, titre foncier</span><span class="cv-af-bt">Importer ›</span></button>`);
  if (cvFin(p) && !cvAvis(p)) cartes.push(`<button class="cv-af creme" onclick="cvFormAvis()"><small>PROJET TERMINÉ</small><b>Donnez votre avis</b><span class="dim">Une note et quelques mots</span><span class="cv-af-bt">Noter ›</span></button>`);
  if (!cartes.length) return `<div class="card cv-ajour">${I.ok}<span><b>Tout est à jour</b><span class="dim">Rien à faire de votre côté pour le moment.</span></span></div>`;
  return `<div class="cv-rail${cartes.length === 1 ? ' seule' : ''}">${cartes.join('')}</div>`;
}
function cvFil(p){
  const it = [];
  p.actus.forEach(n => it.push({ le: n.d, ic: 'archi', t: 'Message de votre architecte', s: n.t }));
  p.docs.filter(d => d.le && libre(p, d) && !estRecu(d)).forEach(d => it.push({ le: d.le, ic: 'documents', t: 'Nouveau document', s: titreDoc(d), id: d.id }));
  p.echeances.filter(e => e.paye).forEach(e => it.push({ le: e.paye, ic: 'paiements', t: 'Paiement reçu', s: e.lib + ' · ' + F(e.montant) }));
  p.docs.filter(d => d.val).forEach(d => it.push({ le: d.val.le, ic: 'valide', t: 'Votre décision : ' + DEC_TXT[d.val.dec], s: titreDoc(d) }));
  reunionsDe(p).filter(x => x.statut === 'confirmee' && x.debut).forEach(x => it.push({ le: x.debut, ic: 'reunions', t: 'Réunion confirmée', s: x.objet + ' · ' + quandR(x.debut) }));
  if (!it.length) return '';
  it.sort((a, b) => String(b.le).localeCompare(String(a.le)));
  return `<div class="cv-titre">Fil du projet</div><div class="card cv-fil">${it.slice(0, 6).map(x => `<div class="cv-fl" ${x.id ? `onclick="ouvrirDoc('${x.id}')"` : ''}>
      <span class="cv-fi">${x.ic === 'archi' ? avatarArchi(34) : PIC(x.ic)}</span><span class="grow"><b>${esc(x.t)}</b><span class="dim">${esc(x.s).replace(/\n/g, '<br>')}</span></span><span class="dim cv-q">${cvIlYa(x.le)}</span></div>`).join('')}</div>`;
}

/* ---------- Paiements ---------- */
function cvDonut(p, t){
  const T = tot(p) || 1, Pa = paye(p), pr = p.echeances.find(e => !e.paye), r = t / 2 - 9, c = 2 * Math.PI * r;
  const a1 = c * Pa / T, a2 = c * (pr ? pr.montant : 0) / T;
  const arc = (l, deb, coul) => `<circle cx="${t/2}" cy="${t/2}" r="${r}" fill="none" stroke="${coul}" stroke-width="12" stroke-dasharray="${l} ${c}" stroke-dashoffset="${-deb}" transform="rotate(-90 ${t/2} ${t/2})"/>`;
  return `<svg width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><circle cx="${t/2}" cy="${t/2}" r="${r}" fill="none" class="cv-piste" stroke="rgba(255,255,255,.08)" stroke-width="12"/>${arc(a2, a1, 'var(--epa)')}${arc(a1, 0, 'var(--rev)')}</svg>`;
}
function cvPaiements(p){
  const T = tot(p), Pa = paye(p), proch = p.echeances.find(e => !e.paye), pc = T ? Math.round(Pa / T * 100) : 0;
  let h = `<div class="card cv-donut"><div class="cv-dn">${cvDonut(p, 128)}<div class="cv-dc"><b>${pc} %</b><span>réglé</span></div></div>
    <div class="cv-leg"><div><i style="background:var(--rev)"></i><span>Réglé</span><b class="num">${F(Pa)}</b></div>
      ${proch ? `<div><i style="background:var(--epa)"></i><span>Prochaine</span><b class="num">${F(proch.montant)}</b></div>` : ''}
      <div><i style="background:rgba(255,255,255,.18)"></i><span>Reste à payer</span><b class="num">${F(T - Pa)}</b></div>
      <div class="cv-tot"><span>Total des honoraires</span><b class="num">${F(T)}</b></div></div></div>`;
  if (proch){ const j = cvJours(proch.date), n = p.docs.filter(d => d.e === proch.id && !estRecu(d)).length;
    const moyens = [C.numeroOrangeMoney && `<button class="cv-moy om" onclick="payerOM('${proch.id}')"><img src="${LOGO_OM}" alt=""><span>Orange Money</span></button>`,
      C.numeroMomo && `<button class="cv-moy momo" onclick="payerMomo('${proch.id}')"><img src="logo_momo.png" alt=""><span>MTN MoMo</span></button>`,
      C.rib && `<button class="cv-moy vir" onclick="payerVirement('${proch.id}')"><img src="logo_afriland.png" alt=""><span>Virement bancaire</span></button>`].filter(Boolean);
    h += `<div class="card cv-proch"><div class="cv-ph"><small>PROCHAINE ÉCHÉANCE</small><span class="cv-chip ${j != null && j < 0 ? 'retard' : 'du'}">${esc(cvDans(j))}</span></div>
      <b class="cv-pl">${esc(proch.lib)}</b><div class="cv-pm num">${F(proch.montant)}</div>
      <div class="dim">${proch.date ? 'Avant le ' + D(proch.date) : 'Date à définir avec votre architecte'}${n ? ' · débloquera ' + n + ' document' + (n > 1 ? 's' : '') : ''}</div>
      ${moyens.length ? `<div class="cv-moys n${moyens.length}">${moyens.join('')}</div>` : ''}
      <div class="cv-pplus">${window.derniereFacture && derniereFacture(p) ? `<button class="bt-fac" onclick="ouvrirDoc('${derniereFacture(p).id}')">${PI('facture')} Voir la facture</button>` : ''}${window.btRelancer ? btRelancer('paiement', proch.id) : ''}</div></div>`; }
  h += `<div class="cv-titre">Historique et reçus</div><div class="card cv-hist">${p.echeances.map(e => { const r = e.paye && recuDe(p, e);
    return `<div class="cv-hl ${e.paye ? 'ok' : e === proch ? 'du' : ''}"><span class="cv-hp">${e.paye ? I.ok : ''}</span><span class="grow"><b>${esc(e.lib)}</b>
      <span class="dim">${e.paye ? 'Payé le ' + D(e.paye) + (e.mode ? ' · ' + esc(e.mode) : '') : e.date ? 'Prévu le ' + D(e.date) : 'Date à définir'}</span></span>
      <span class="cv-hm"><b class="num">${F(e.montant)}</b>${r ? `<button class="cv-recu" onclick="ouvrirDoc('${r.id}')">${I.dl} Reçu</button>` : e.paye ? '' : `<span class="chip ${e === proch ? 'du' : 'avenir'}">${e === proch ? 'À payer' : 'À venir'}</span>`}</span></div>`; }).join('')}</div>`;
  return h;
}

/* ---------- Plans ---------- */
function cvPlans(p, aValider){
  const estF = window.estFacture || (() => false), dern = derniers(p).filter(d => !estRecu(d) && !estF(d)), recus = p.docs.filter(estRecu).reverse(), facts = derniers(p).filter(estF).reverse();   // 1.19 : une facture republiée = sa dernière version seulement
  const sous = CV.plans || (aValider.length ? 'valider' : 'plans');
  // 1.19 : catégories en tuiles (icône, nom, nombre) au lieu d'une ligne d'onglets qui débordait
  const nPc = typeof piecesDe === 'function' ? piecesDe(p).length : 0, nG = dern.filter(d => libre(p, d)).length;
  let h = grilleDocs([['valider', 'avalider', 'À valider', aValider.length, aValider.length > 0], ['plans', 'plans', 'Plans', dern.length], ['galerie', 'galerie', 'Galerie', nG],
    ['pieces', 'pieces', 'Mes pièces', nPc], ['factures', 'facture', 'Factures', facts.length], ['recus', 'recu', 'Reçus', recus.length]], sous, "CV.plans='$';render()");
  if (sous === 'valider'){
    h += aValider.length ? aValider.map(d => { const prec = serieDe(p, d).filter(x => (x.v || 1) < (d.v || 1)).pop();
      return `<div class="card cv-val"><div class="k cv-k">À VALIDER</div><b class="cv-vt">${esc(d.t)} ${VER(d)}</b>
        <div class="dim">Publié le ${D(String(d.le || '').slice(0, 10))} · ${esc(d.taille)}</div>
        ${d.ch ? `<div class="note-ch"><small>CE QUI CHANGE${prec ? ' DEPUIS LA V' + (prec.v || 1) : ''}</small>${esc(d.ch)}</div>` : ''}
        <button class="bt ghost large cv-ouv" onclick="ouvrirDoc('${d.id}')">${I.dl} Ouvrir le PDF</button>
        <div class="cv-dec"><button class="bt" onclick="cvDecider('${d.id}','approuve')">${SVG_OK} J’approuve</button><button class="bt ghost" onclick="cvDecider('${d.id}','modifs')">${SVG_MOD} Modifier</button></div></div>`; }).join('')
      : `<div class="card cv-ajour">${I.ok}<span><b>Aucun plan à valider</b><span class="dim">Votre architecte vous préviendra à la prochaine version.</span></span></div>`;
    const reg = p.docs.filter(d => d.val).sort((a, b) => String(b.val.le).localeCompare(String(a.val.le)));
    if (reg.length) h += `<div class="cv-titre">Registre de mes validations</div><div class="card cv-reg">${reg.map(d =>
      `<div class="cv-rg" onclick="avisDoc('${d.id}')"><span class="pill-v ${d.val.dec === 'approuve' ? 'ok' : 'mo'}">${d.val.dec === 'approuve' ? 'Approuvé' : d.val.dec === 'modifs' ? 'Modifs' : 'Refusé'}</span>
        <span class="grow"><b>${esc(d.t)} · V${d.v || 1}</b><span class="dim">le ${quand(d.val.le)} par ${esc(p.client.nom)}</span>${d.val.com ? `<q>« ${esc(d.val.com)} »</q>` : ''}${d.val.dec !== 'approuve' && window.btRelancer && !serieDe(p, d).some(x => (x.v || 1) > (d.v || 1)) ? btRelancer('document', d.id) : ''}</span></div>`).join('')}
      <p class="dim cv-reg-n">Chaque décision est enregistrée avec sa date et son heure, et votre architecte en reçoit une copie.</p></div>`;
  }
  else if (sous === 'plans'){
    const nbF = dern.filter(d => !libre(p, d)).length;
    h += `<div class="card" id="documents"><h3>Documents <small>${dern.length - nbF} disponibles · ${nbF} verrouillés</small></h3>
    ${dern.length ? dern.map(d => { const ok = libre(p, d), e = ech(p, d.e), et = etatDoc(d);
      return `<${ok ? 'button' : 'div'} class="ligne doc ${ok ? 'libre' : 'ferme'}" ${ok ? `type="button" onclick="${et ? 'avisDoc' : 'ouvrirDoc'}('${d.id}')"` : ''}>
        <span class="icone" aria-hidden="true">${ok ? I.pdf : I.lock}</span>
        <span class="doc-contenu"><span class="titre" dir="auto">${esc(d.t).replace(/_/g, '_<wbr>')}</span>
          <span class="dim">${ok ? 'PDF · ' + esc(d.taille) + (d.le ? ' · ' + D(String(d.le).slice(0, 10)) : '') : 'Après le paiement : ' + esc(e.lib) + ' (' + F(e.montant) + ')'}</span>
          ${VER(d) || ok ? `<span class="doc-reperes">${VER(d)}${(et && ok ? pilEtat(d, false) : '') || (ok ? `<span class="ouvrir">${I.dl} Ouvrir</span>` : '')}</span>` : ''}</span></${ok ? 'button' : 'div'}>`; }).join('') : '<p class="dim">Aucun document pour le moment.</p>'}</div>`;
  }
  else if (sous === 'galerie'){
    const g = dern.filter(d => libre(p, d));
    h += g.length ? `<div class="cv-gal">${g.map(d => `<button class="cv-gv" data-id="${d.id}" onclick="ouvrirDoc('${d.id}')"><span class="cv-gi">${CV_VIGN[d.id] ? `<img src="${CV_VIGN[d.id]}" alt="">` : I.pdf}</span><span class="cv-gt">${esc(titreDoc(d))}</span></button>`).join('')}</div>
      <p class="dim" style="text-align:center;margin-top:4px">Aperçu de la première page · touchez pour ouvrir</p>`
      : `<div class="card vide">Les plans et images apparaîtront ici dès qu’ils seront disponibles.</div>`;
    setTimeout(cvVignettes, 0);
  }
  else if (sous === 'pieces') h += window.cvPieces ? cvPieces(p) : '';
  else if (sous === 'factures'){
    h += facts.length ? `<div class="card">${facts.map(d => `<button class="ligne doc libre" type="button" onclick="ouvrirDoc('${d.id}')"><span class="icone">${I.pdf}</span>
      <span class="doc-contenu"><span class="titre">${esc(d.t.replace(/ · /, ' – '))}</span><span class="dim">${d.le ? D(String(d.le).slice(0, 10)) : ''} · PDF</span></span></button>`).join('')}</div>`
      : `<div class="card vide">Vos factures apparaîtront ici.</div>`;
  }
  else {
    h += recus.length ? `<div class="card">${recus.map(d => `<button class="ligne doc libre" type="button" onclick="ouvrirDoc('${d.id}')"><span class="icone">${I.pdf}</span>
      <span class="doc-contenu"><span class="titre">${esc(d.t.replace(/ · /, ' – '))}</span><span class="dim">${d.le ? D(String(d.le).slice(0, 10)) : ''} · PDF</span></span></button>`).join('')}</div>`
      : `<div class="card vide">Vos reçus de paiement apparaîtront ici.</div>`;
  }
  return h;
}
function cvDecider(id, dec){
  avisDoc(id);
  const c = document.querySelector(`#modal .choix[data-dec="${dec}"]`); if (c) c.click();
  if (dec === 'modifs') setTimeout(() => { const t = $('#avis-com'); if (t) t.focus(); }, 80);
}
// vignettes de la galerie : 1re page, gardée sur le téléphone (on ne retélécharge pas le PDF à chaque fois)
const CV_VIGN = (() => { try { return JSON.parse(localStorage.getItem('st_vign')) || {}; } catch(e){ return {}; } })();
let cvVignEnCours = false;
async function cvVignettes(){
  if (cvVignEnCours || S.horsLigne) return; cvVignEnCours = true;
  try {
    for (const b of document.querySelectorAll('.cv-gv')){
      const id = b.dataset.id; if (CV_VIGN[id]) continue;
      const [, d] = trouverDoc(id); if (!d) continue;
      try {
        const url = DEMO ? (d.blob || pdfDemo(titreDoc(d))) : await lienDoc(d);
        const lib = await chargerPdfJs();
        const doc = await lib.getDocument({ url, disableRange: true, disableStream: true, isEvalSupported: false }).promise;
        const page = await doc.getPage(1), v1 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: 360 / v1.width });
        const cv = document.createElement('canvas'); cv.width = v.width; cv.height = Math.min(v.height, v.width * 0.75);
        const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        await page.render({ canvasContext: ctx, viewport: v }).promise; doc.destroy();
        CV_VIGN[id] = cv.toDataURL('image/jpeg', 0.72);
        const ks = Object.keys(CV_VIGN); if (ks.length > 40) delete CV_VIGN[ks[0]];
        try { localStorage.setItem('st_vign', JSON.stringify(CV_VIGN)); } catch(e){}
        const ici = document.querySelector(`.cv-gv[data-id="${id}"] .cv-gi`); if (ici) ici.innerHTML = `<img src="${CV_VIGN[id]}" alt="">`;
      } catch(e){}
    }
  } finally { cvVignEnCours = false; }
}

/* ---------- Suivi ---------- */
function cvSuivi(p){
  const cours = p.phases.findIndex(f => f.av < 100);
  return `<div class="card phases" id="etapes"><h3>Étapes du projet <small>${av(p)} % au total</small></h3>
    ${p.phases.map((f, i) => `<div class="ph ${f.av >= 100 ? 'fini' : (i === cours ? 'cours' : '')}"><div class="pt">${f.av >= 100 ? I.ok : ''}</div><div class="grow"><div class="titre" style="font-weight:${i === cours ? 700 : 500};color:${i === cours ? 'var(--cream)' : 'inherit'}">${esc(f.n)}</div><div class="dim">${f.av >= 100 ? 'Terminé' : (f.av > 0 ? f.av + ' % réalisé' : 'À venir')}${f.liv && f.av < 100 ? ' · livraison prévue le ' + D(f.liv) : ''}</div>${i === cours && f.av > 0 ? `<div class="cv-barre"><i style="width:${f.av}%"></i></div>` : ''}</div></div>`).join('')}
  </div>
  ${blocReunionsClient(p)}
  ${p.actus.length ? `<div class="card"><h3>Nouvelles de l’architecte</h3>${p.actus.map(n => `<div class="actu"><div class="dim">${D(n.d)}</div>${esc(n.t).replace(/\n/g, '<br>')}</div>`).join('')}</div>` : ''}
  ${cvFin(p) ? cvCarteAvis(p) : ''}
  ${blocDemandesClient()}
  ${carteArchi()}
  <p style="text-align:center;margin-top:8px"><button class="lien" onclick="changerMdp()">Changer mon mot de passe</button></p>
  ${blocNotifsWeb()}${blocApk()}${ligneVersion()}`;
}

/* ---------- Avis de fin de projet ---------- */
function cvCarteAvis(p){
  const a = cvAvis(p);
  if (a) return `<div class="card cv-avis-ok"><small>VOTRE AVIS</small><div class="cv-et5">${ETOILES(a.note)}</div>${a.texte ? `<q>« ${esc(a.texte)} »</q>` : ''}
    <div class="dim">Merci ! Envoyé le ${D(String(a.cree_le).slice(0, 10))}. <button class="lien" onclick="cvFormAvis()">Modifier</button></div></div>`;
  return `<button class="card cv-avis" onclick="cvFormAvis()"><span class="cv-et5">${ETOILES(5)}</span><span class="grow"><b>Votre projet est terminé</b><span class="dim">Donnez votre avis à votre architecte : une note et quelques mots.</span></span><span class="chev">›</span></button>`;
}
function cvFormAvis(){
  const p = P(), a = cvAvis(p) || { note: 0, texte: '', publiable: true };
  fenetre('Votre avis sur le projet', `<div class="dim" style="margin:-4px 0 12px">${esc(p.nom)} · avec ${esc(ARCHI().nom || 'votre architecte')}</div>
    <div class="cv-notes" data-n="${a.note}">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n <= a.note ? 'on' : ''}" onclick="cvNoter(${n})" aria-label="${n} sur 5">${PI('etoile')}</button>`).join('')}</div>
    <textarea id="cv-avis-t" rows="4" maxlength="2000" placeholder="Ce que vous avez apprécié, ce qui pourrait être mieux…">${esc(a.texte)}</textarea>
    <label class="cv-pub"><input type="checkbox" id="cv-avis-p" ${a.publiable ? 'checked' : ''}> J’accepte que mon avis soit cité (sans mon numéro de téléphone).</label>`,
    [{ t: 'Plus tard', c: 'ghost' }, { t: 'Envoyer mon avis', garder: true, f: cvEnvoyerAvis }]);
}
function cvNoter(n){ const z = document.querySelector('.cv-notes'); z.dataset.n = n; z.querySelectorAll('button').forEach((b, i) => { b.style.setProperty('--i', i); b.classList.remove('on'); void b.offsetWidth; b.classList.toggle('on', i < n); }); }
async function cvEnvoyerAvis(){
  const p = P(), note = +document.querySelector('.cv-notes').dataset.n, texte = $('#cv-avis-t').value.trim(), pub = $('#cv-avis-p').checked;
  if (!note) return toast('Choisissez une note de 1 à 5 étoiles.');
  try {
    attente(true);
    let a;
    if (DEMO) a = { projet_id: p.id, note, texte, publiable: pub, cree_le: new Date().toISOString() };
    else a = await req('/rest/v1/rpc/donner_avis_projet', { method: 'POST', body: { p_projet: p.id, p_note: note, p_texte: texte, p_publiable: pub } });
    S.avisP = Object.assign({}, S.avisP, { [p.id]: a });
    if (DEMO) LS.set('st_demo_avis', S.avisP);
    fermer(); render(); toast('Merci, votre avis a été envoyé à votre architecte.');
  } catch(e){ toast(/donner_avis_projet|not find|404/i.test(e.message) ? 'Les avis ne sont pas encore activés : prévenez votre architecte.' : e.message); }
  finally { attente(false); }
}

/* ---------- Hors connexion : dernière copie des données + PDF déjà ouverts ---------- */
async function chargerClientV2(){
  if (DEMO){ S.avisP = LS.get('st_demo_avis') || {}; return; }
  try { const r = await req('/rest/v1/avis_projets?select=*'); S.avisP = {}; r.forEach(a => S.avisP[a.projet_id] = a); } catch(e){ S.avisP = S.avisP || {}; }
  S.horsLigne = null;
  LS.set('st_cache_client', { le: Date.now(), uid: session.uid, moi: S.moi, projets: S.projets, demandes: S.demandes, avisP: S.avisP });
}
function reprendreHorsLigne(err){
  const c = LS.get('st_cache_client');
  const reseau = navigator.onLine === false || /réseau|connexion|internet|fetch|network|load failed/i.test(String(err && err.message || err));
  if (!c || !session || c.uid !== session.uid || !reseau) return false;
  Object.assign(S, { moi: c.moi, role: 'client', projets: c.projets || [], demandes: c.demandes || [], avisP: c.avisP || {}, pret: true, horsLigne: c.le });
  return true;
}
const pdfCache = {
  cle: id => '/hors-ligne/pdf/' + id,
  async garder(d, url){
    if (!('caches' in window) || S.role !== 'client') return;
    try { const c = await caches.open('st-pdf'); if (await c.match(this.cle(d.id))) return;
          const r = await fetch(url); if (r.ok) await c.put(this.cle(d.id), r); } catch(e){}
  },
  async ouvrir(d){
    if (!('caches' in window)) return false;
    try { const c = await caches.open('st-pdf'), r = await c.match(this.cle(d.id)); if (!r) return false;
          const u = URL.createObjectURL(await r.blob());
          if (window.lirePdf) await lirePdf(u, titreDoc(d), u); else ouvrirLien(u);
          return true; } catch(e){ return false; }
  }
};
window.addEventListener('online', () => { if (S.horsLigne && typeof actualiserDonnees === 'function') actualiserDonnees(); });

/* ---------- 1.18 : animations (validées le 04/12 : les 7 de maquette/animations_client.html) ---------- */
// 2 : les pourcentages comptent de 0 à leur valeur pendant que l'anneau se dessine
function cvCompter(){
  document.querySelectorAll('.cv-anim .rond .pc, .cv-anim .cv-dc b').forEach(el => {
    const fin = parseInt(el.textContent, 10); if (!(fin > 0)) return;
    const t0 = performance.now();
    (function tic(t){ const k = Math.min(1, (t - t0) / 1300), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(fin * e) + ' %'; if (k < 1 && document.body.contains(el)) requestAnimationFrame(tic); })(t0);
  });
}
// 5 : nouveauté arrivée pendant que l'appli est ouverte (document, paiement, reçu) : pastille sur l'onglet + message
function cvNouveautes(p){
  const cles = new Map();
  p.docs.forEach(d => { if (libre(p, d)) cles.set('d' + d.id, estRecu(d) ? ['paiements', d.t.split(' · ')[0] + ' disponible'] : ['plans', 'Nouveau document : ' + titreDoc(d)]); });
  p.echeances.forEach(e => { if (e.paye) cles.set('e' + e.id, ['paiements', 'Paiement reçu : ' + e.lib]); });
  const avant = CV.vus && CV.vus.p === p.id ? CV.vus.cles : null;
  CV.vus = { p: p.id, cles: new Set(cles.keys()) };
  if (!avant) return;
  const neufs = [...cles].filter(([k]) => !avant.has(k)).map(([, v]) => v);
  if (!neufs.length) return;
  neufs.forEach(([o]) => { if (o !== CV.onglet) CV.nouveau[o] = 1; });
  setTimeout(() => toast(neufs.length > 1 ? '' + neufs.length + ' nouveautés dans votre espace' : neufs[0][1]), 300);
  if (typeof sonNotif === 'function') sonNotif();
  if (typeof vibrer === 'function') vibrer(false);
}
