/* =====================================================================
   FACTURES sur les modèles d'Hermann (« Facture Club house R+1.pdf », « Facture Xavier Tchokoayeu - relevés R+1.pdf »)
   1.18.8 : circuit en 3 temps
     1. Hermann remplit le formulaire → « Générer la facture » : BROUILLON, invisible pour le client
     2. il consulte le PDF, le modifie autant qu'il veut (même après publication)
     3. « Publier » : le PDF part dans l'espace du client (prévenu) ; une facture modifiée se republie (nouvelle version)
   SQL : supabase/v1185.sql + v1188.sql (publiee_le, maj_le, client_tel, saisie)
   ===================================================================== */
const FAC_UNITES = ['M2', 'ML', 'M3', 'U', 'H', 'PERS', 'JOUR', 'MOIS', 'IMG', 'FORFAIT', 'ENS'];
const FAC_MODELES = [
  { n: 'Conception RDC / rooftop', l: { designation: 'Conception Architecturale', description: 'Rez-de-chaussée / rooftop', prix: 3000, quantite: '', unite: 'M2' } },
  { n: 'Conception étage', l: { designation: 'Conception Architecturale', description: 'Bâti sur niveaux', prix: 5000, quantite: '', unite: 'M2' } },
  { n: 'Terrasse / allée', l: { designation: 'Conception Architecturale', description: 'Terrasse-allée (surface estimée)', prix: 1000, quantite: '', unite: 'M2' } },
  { n: 'Rendus 3D offerts', l: { designation: 'Rendu photoréaliste', description: 'Rendus photo 3D du projet', prix: 50000, quantite: 3, unite: 'IMG', offert: true } },
  { n: 'Relevés sur site', l: { designation: 'Relevés métrés sur site', description: 'Bâtiment et cours : 3 pers. x 2 h (architecte + 2 ingénieurs)', prix: 10000, quantite: 6, unite: 'H' } },
  { n: 'Transport', l: { designation: 'Frais de transport', description: 'Aller-retour sur site, par personne', prix: 5000, quantite: 3, unite: 'PERS' } },
  { n: 'Restauration', l: { designation: 'Frais de restauration', description: 'Repas de l’équipe sur site, par personne', prix: 5000, quantite: 3, unite: 'PERS' } },
  { n: 'Numérisation', l: { designation: 'Numérisation des relevés', description: 'Plans RDC, étage et cours : base de conception', prix: 10000, quantite: 6, unite: 'H' } },
  { n: 'Ligne libre', l: { designation: '', description: '', prix: '', quantite: 1, unite: 'FORFAIT' } }];
const FAC_COND = 'Si ce devis vous convient, veuillez le retourner signé et complété avec la mention "Bon pour accord et exécution du devis".';
const FAC_ECH = [{ pct: 30, libelle: 'à la signature' }, { pct: 40, libelle: 'en phase intermédiaire' }, { pct: 30, libelle: 'à la livraison' }];
const FAC_ECH100 = [{ pct: 100, libelle: 'soldé avant le début de la mission' }];
// modèles de facture complets (bouton « Partir du modèle »)
const FAC_TYPES = {
  conception: { n: 'Conception', objet: p => 'Conception · ' + p.nom, lignes: [1, 2, 3], ech: FAC_ECH },
  releves: { n: 'Relevés', objet: p => 'Relevés et numérisation · ' + p.nom + (p.lieu ? ' - ' + p.lieu : ''), lignes: [4, 5, 6, 7], ech: FAC_ECH100 } };
const MOIS_FAC = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const FAC = { p: null, d: null, f: null };

function estFacture(d){ return /^Facture N° /.test(d.t || ''); }
function derniereFacture(p){ return p.docs.filter(estFacture).pop(); }
const facNum = v => Math.max(0, Math.round(+String(v || '').replace(/[^\d.,]/g, '').replace(',', '.') || 0));
const copieJ = o => JSON.parse(JSON.stringify(o));

/* ---------- calculs ---------- */
function facCalcul(d){
  const lignes = d.lignes.map(l => Object.assign({}, l, { total: l.section ? 0 : facNum(l.prix) * (+String(l.quantite).replace(',', '.') || 0) }));
  const sous = lignes.filter(l => !l.offert).reduce((a, l) => a + l.total, 0);
  const offert = lignes.filter(l => l.offert).reduce((a, l) => a + l.total, 0);
  const red = Math.min(sous, d.redMode === 'pct' ? Math.round(sous * (+d.redVal || 0) / 100) : facNum(d.redVal));
  const total = sous - red;
  const ech = d.echelons.map(e => Object.assign({}, e, { montant: Math.round(total * (+String(e.pct).replace(',', '.') || 0) / 100) }));
  const m2 = lignes.filter(l => l.unite === 'M2' && !l.offert).reduce((a, l) => a + (+l.quantite || 0), 0);
  return { lignes, sous, offert, red, total, ech, pctTot: ech.reduce((a, e) => a + (+String(e.pct).replace(',', '.') || 0), 0), m2 };
}

/* ---------- données ---------- */
const facTelClient = p => p.client.tel ? telAff(p.client.tel) : '';
function facDefaut(p){
  const b = LS.get('st_fac_b_' + p.id); if (b) return Object.assign({ client: p.client.nom || '', tel: facTelClient(p) }, b);
  const T = tot(p);
  const ech = p.echeances.length && T ? p.echeances.map(e => ({ pct: Math.round(e.montant / T * 1000) / 10, libelle: e.lib })) : FAC_ECH.map(e => Object.assign({}, e));
  return { date: aujourdhui(), objet: 'Conception · ' + p.nom, client: p.client.nom || '', tel: facTelClient(p),
           lignes: [Object.assign({ offert: false }, FAC_MODELES[1].l)], redMode: 'xaf', redVal: '', echelons: ech, conditions: FAC_COND, creerEch: !p.echeances.length };
}
// saisie d'une facture existante (les factures 1.18.5 n'ont pas de « saisie » : on la reconstitue)
function facSaisie(f, p){
  if (f.saisie) return Object.assign({ client: f.client_nom || p.client.nom, tel: f.client_tel || '' }, copieJ(f.saisie));
  return { date: f.emise_le, objet: f.objet, client: f.client_nom || p.client.nom, tel: f.client_tel || facTelClient(p),
           lignes: (f.lignes || []).map(l => Object.assign({ offert: false }, l)), redMode: 'xaf', redVal: f.reduction ? String(f.reduction) : '',
           echelons: (f.echelons || []).map(e => ({ pct: e.pct, libelle: e.libelle })), conditions: f.conditions || '', creerEch: false };
}
function facLire(){
  const d = FAC.d, v = s => { const e = $(s); return e ? e.value : ''; };
  d.date = v('#fx-date') || aujourdhui(); d.objet = v('#fx-objet'); d.client = v('#fx-cli'); d.tel = v('#fx-tel');
  d.redMode = v('#fx-redm'); d.redVal = v('#fx-red'); d.conditions = v('#fx-cond');
  d.creerEch = !!($('#fx-cree') && $('#fx-cree').checked);
  d.virement = !($('#fx-vir') && !$('#fx-vir').checked);
  d.lignes = [...document.querySelectorAll('.fx-l')].map(x => x.classList.contains('fx-sec') ? { section: true, designation: x.querySelector('.fx-de').value } : ({ designation: x.querySelector('.fx-de').value, description: x.querySelector('.fx-ds').value,
    prix: x.querySelector('.fx-pr').value, quantite: x.querySelector('.fx-qt').value, unite: x.querySelector('.fx-un').value, offert: x.querySelector('.fx-of').checked }));
  d.echelons = [...document.querySelectorAll('.fx-e')].map(x => ({ pct: x.querySelector('.fx-ep').value, libelle: x.querySelector('.fx-el').value }));
  if (!FAC.f) LS.set('st_fac_b_' + FAC.p.id, d);     // brouillon du formulaire (nouvelle facture seulement)
  return d;
}

/* ---------- fenêtre de saisie ---------- */
function faireFacture(pid){
  const p = S.projets.find(x => x.id === (pid || (P() || {}).id)); if (!p) return;
  if (!DEMO && !S.factOk){ toast('Les factures seront disponibles après l’installation de v1188.sql.'); return; }
  FAC.p = p; FAC.f = null; FAC.d = copieJ(facDefaut(p));
  facDessiner();
}
function modifierFacture(fid){
  const f = (S.factures || []).find(x => x.id === fid); if (!f) return;
  const p = S.projets.find(x => x.id === f.projet_id); if (!p) return;
  FAC.p = p; FAC.f = f; FAC.d = facSaisie(f, p);
  facDessiner();
}
function facDessiner(){
  const d = FAC.d, p = FAC.p, f = FAC.f, m = $('#modal');
  const ligne = (l, i) => l.section ? `<div class="fx-l fx-sec"><div class="fx-lh"><b>§</b><input class="fx-de" placeholder="Titre de section (ex. LOGISTIQUE)" value="${esc(l.designation)}" oninput="facMaj()"><button class="fx-x" title="Retirer le titre" onclick="facRetirer(${i})">×</button></div></div>` : `<div class="fx-l${l.offert ? ' off' : ''}">
      <div class="fx-lh"><b>${String(facNo(d.lignes, i)).padStart(2, '0')}</b><input class="fx-de" placeholder="Désignation (ex. Conception Architecturale)" value="${esc(l.designation)}" oninput="facMaj()"><button class="fx-x" title="Retirer la ligne" onclick="facRetirer(${i})">×</button></div>
      <input class="fx-ds" placeholder="Description (ex. Club house R+1 : bâti sur 2 niveaux)" value="${esc(l.description)}" oninput="facMaj()">
      <div class="fx-g"><label>Prix unitaire<input class="fx-pr num" inputmode="numeric" value="${esc(l.prix)}" oninput="facMaj()"></label>
        <label>Quantité<input class="fx-qt num" inputmode="decimal" value="${esc(l.quantite)}" oninput="facMaj()"></label>
        <label>Unité<select class="fx-un" onchange="facMaj()">${FAC_UNITES.concat(FAC_UNITES.includes(l.unite) || !l.unite ? [] : [l.unite]).map(u => `<option ${u === l.unite ? 'selected' : ''}>${u}</option>`).join('')}</select></label></div>
      <div class="fx-lb"><label class="fx-ofl"><input type="checkbox" class="fx-of" ${l.offert ? 'checked' : ''} onchange="facMaj()"> Prestation offerte</label><span class="fx-lt num"></span></div></div>`;
  const ech = (e, i) => `<div class="fx-e"><input class="fx-ep num" inputmode="decimal" value="${esc(e.pct)}" oninput="facMaj()"><span>%</span><input class="fx-el" value="${esc(e.libelle)}" placeholder="à la signature" oninput="facMaj()"><b class="fx-em num"></b><button class="fx-x" onclick="facRetirerEch(${i})">×</button></div>`;
  m.innerHTML = `<div class="card fx">
    <div class="fx-tete"><div><small>${f ? 'MODIFIER LA FACTURE N° ' + esc(f.numero) : 'NOUVELLE FACTURE'}</small><h3>${esc(p.nom)}</h3><span class="dim">${f && f.publiee_le ? 'Déjà publiée : après modification, vous la republierez' : 'Rien n’est envoyé au client avant « Publier »'}</span></div><button class="fx-x gros" onclick="fermer()">×</button></div>
    ${f ? '' : `<div class="fx-modeles fx-types"><span class="dim">Partir du modèle :</span>${Object.entries(FAC_TYPES).map(([k, t]) => `<button onclick="facType('${k}')">${esc(t.n)}</button>`).join('')}</div>`}
    <div class="fx-2"><label>Date<input type="date" id="fx-date" value="${esc(d.date)}" oninput="facMaj()"></label><label>N° ${f ? '' : '(automatique)'}<input id="fx-num" disabled value="${f ? esc(f.numero) : facNumero(d.date)}"></label></div>
    <label>Projet (intitulé sur la facture)<input id="fx-objet" value="${esc(d.objet)}" oninput="facMaj()"></label>
    <div class="fx-2"><label>Client (nom sur la facture)<input id="fx-cli" value="${esc(d.client)}" oninput="facMaj()"></label><label>Téléphone du client<input id="fx-tel" type="tel" value="${esc(d.tel)}" placeholder="+237 6…" oninput="facMaj()"></label></div>
    <div class="fx-titre">Désignations</div>
    <div id="fx-lignes">${d.lignes.map(ligne).join('')}</div>
    <div class="fx-modeles">${FAC_MODELES.map((x, i) => `<button onclick="facAjouter(${i})">＋ ${esc(x.n)}</button>`).join('')}<button onclick="facAjouterSection()">＋ Titre de section</button></div>
    <div class="fx-titre">Réduction</div>
    <div class="fx-red"><input id="fx-red" class="num" inputmode="decimal" placeholder="0" value="${esc(d.redVal)}" oninput="facMaj()"><select id="fx-redm" onchange="facMaj()"><option value="xaf" ${d.redMode !== 'pct' ? 'selected' : ''}>XAF</option><option value="pct" ${d.redMode === 'pct' ? 'selected' : ''}>%</option></select></div>
    <div class="fx-titre">Échelonnage <span id="fx-pct"></span></div>
    <div id="fx-ech">${d.echelons.map(ech).join('')}</div>
    <div class="fx-modeles"><button onclick="facAjouterEch()">＋ Échelon</button><button onclick="facEchModele(0)">30 / 40 / 30</button><button onclick="facEchModele(1)">100 % avant la mission</button></div>
    ${!p.echeances.length && !(f && f.publiee_le) ? `<label class="fx-ofl" style="margin-top:8px"><input type="checkbox" id="fx-cree" ${d.creerEch ? 'checked' : ''}> Créer l’échéancier du projet avec cet échelonnage (à la publication)</label>` : ''}
    <label class="fx-ofl" style="margin-top:10px"><input type="checkbox" id="fx-vir" ${d.virement === false ? '' : 'checked'} onchange="facMaj()"> Afficher le virement bancaire dans « Méthode de paiement »</label>
    <div class="fx-titre">Conditions</div>
    <textarea id="fx-cond" rows="2" oninput="facMaj()">${esc(d.conditions)}</textarea>
    <div class="fx-bas"><div class="fx-som" id="fx-som"></div>
      <div class="fx-bts"><button class="bt ghost" onclick="facApercu()">Aperçu PDF</button><button class="bt" onclick="facGenerer()">${f ? 'Enregistrer les modifications' : 'Générer la facture'}</button></div></div>
  </div>`;
  m.classList.add('on');
  facMaj();
}
function facNumero(date, sauf){
  const [a, mo, j] = String(date || aujourdhui()).split('-'), base = '0' + a.slice(2) + j + mo;
  const pris = (S.factures || []).filter(f => f.id !== sauf).map(f => f.numero); let n = base, k = 1; while (pris.includes(n)){ k++; n = base + '-' + k; }
  return n;
}
function facMaj(){
  const d = facLire(), c = facCalcul(d);
  document.querySelectorAll('.fx-l').forEach((x, i) => { const l = c.lignes[i]; if (l.section) return; x.classList.toggle('off', l.offert);
    x.querySelector('.fx-lt').innerHTML = l.offert ? `<s>${F(l.total)}</s> GRATUIT` : F(l.total); });
  document.querySelectorAll('.fx-e').forEach((x, i) => x.querySelector('.fx-em').textContent = F(c.ech[i].montant));
  const ok = Math.abs(c.pctTot - 100) < .01;
  $('#fx-pct').innerHTML = `<span class="${ok ? 'ok' : 'ko'}">${String(Math.round(c.pctTot * 10) / 10).replace('.', ',')} %${ok ? ' ' + PI('coche') : ' (doit faire 100 %)'}</span>`;
  if ($('#fx-num') && !FAC.f) $('#fx-num').value = facNumero(d.date);
  $('#fx-som').innerHTML = `<div><span>Sous-total</span><b class="num">${F(c.sous)}</b></div>
    ${c.offert ? `<div class="vert"><span>Offert au client</span><b class="num">${F(c.offert)}</b></div>` : ''}
    ${c.red ? `<div class="rouge"><span>Réduction</span><b class="num">− ${F(c.red)}</b></div>` : ''}
    <div class="gt"><span>Grand total</span><b class="num">${F(c.total)}</b></div>
    ${c.m2 ? `<div class="dim fx-sim">Simulation : ${String(c.m2).replace('.', ',')} m² facturés · ${F(Math.round(c.total / c.m2))} le m² en moyenne</div>` : ''}`;
}
function facAjouter(i){ facLire(); FAC.d.lignes.push(Object.assign({ offert: false }, FAC_MODELES[i].l)); facDessiner(); const l = document.querySelectorAll('.fx-l'); const q = l[l.length - 1].querySelector(FAC_MODELES[i].l.quantite === '' ? '.fx-qt' : '.fx-de'); q.focus(); q.scrollIntoView({ block: 'center' }); }
// n° d'une ligne : repart à 01 après chaque titre de section
function facNo(lignes, i){ let n = 0; for (let k = 0; k <= i; k++) n = lignes[k].section ? 0 : n + 1; return n; }
function facAjouterSection(){ facLire(); FAC.d.lignes.push({ section: true, designation: '' }); facDessiner(); const l = document.querySelectorAll('.fx-l'); l[l.length - 1].querySelector('.fx-de').focus(); }
function facRetirer(i){ facLire(); FAC.d.lignes.splice(i, 1); facDessiner(); }
function facAjouterEch(){ facLire(); FAC.d.echelons.push({ pct: '', libelle: '' }); facDessiner(); }
function facRetirerEch(i){ facLire(); FAC.d.echelons.splice(i, 1); facDessiner(); }
function facEchModele(k){ facLire(); FAC.d.echelons = copieJ(k ? FAC_ECH100 : FAC_ECH); facDessiner(); }
function facType(k){
  const t = FAC_TYPES[k], d = facLire();
  d.objet = t.objet(FAC.p); d.lignes = t.lignes.map(i => Object.assign({ offert: false }, FAC_MODELES[i].l)); d.echelons = copieJ(t.ech);
  if (k === 'releves') d.conditions = FAC_COND;
  facDessiner(); toast('Modèle « ' + t.n + ' » appliqué : ajustez les quantités');
}

/* PDF : données imprimées à partir d'une saisie */
function facImprime(numero, d){
  const c = facCalcul(d);
  return { numero, date: d.date, objet: d.objet, client: d.client || '', tel: d.tel || '', lignes: c.lignes.filter(l => l.designation || l.total),
           sous: c.sous, red: c.red, total: c.total, ech: c.ech.filter(e => +String(e.pct).replace(',', '.')), conditions: d.conditions, virement: d.virement !== false };
}
function facValide(){
  const d = facLire(), c = facCalcul(d);
  if (!c.lignes.some(l => l.designation && (l.total || l.offert))){ toast('Ajoutez au moins une désignation avec un prix et une quantité.'); return null; }
  if (c.ech.length && Math.abs(c.pctTot - 100) > .01){ toast('L’échelonnage doit faire 100 %.'); return null; }
  if (!String(d.client || '').trim()){ toast('Indiquez le nom du client.'); return null; }
  return c;
}
async function facVoirPdf(numero, d, titre){
  try { attente(true); const o = await pdfFacture(facImprime(numero, d));
    const url = URL.createObjectURL(new Blob([o], { type: 'application/pdf' })); attente(false); if (window.lirePdf) lirePdf(url, titre || 'Facture N° ' + numero, url); }
  catch(e){ attente(false); toast('Aperçu impossible : ' + (e.message || e)); }
}
function facApercu(){ if (facValide()) facVoirPdf(FAC.f ? FAC.f.numero : facNumero(FAC.d.date), FAC.d, 'Aperçu de la facture'); }
const facLignesBD = c => c.lignes.filter(l => l.designation || l.total).map(l => l.section ? { section: true, designation: l.designation } : ({ designation: l.designation, description: l.description, prix: facNum(l.prix),
  quantite: +String(l.quantite).replace(',', '.') || 0, unite: l.unite, offert: !!l.offert }));

/* « Générer la facture » (nouvelle) ou « Enregistrer les modifications » : rien n'est envoyé au client */
async function facGenerer(){
  const c = facValide(); if (!c) return;
  const p = FAC.p, d = copieJ(FAC.d), f0 = FAC.f, maintenant = new Date().toISOString();
  const champs = { emise_le: d.date, objet: d.objet, lignes: facLignesBD(c), reduction: c.red, total: c.total,
    echelons: c.ech.filter(e => +String(e.pct).replace(',', '.')).map(e => ({ pct: +String(e.pct).replace(',', '.'), libelle: e.libelle })),
    conditions: d.conditions, client_nom: d.client.trim(), client_tel: d.tel.trim(), saisie: d };
  try {
    attente(true);
    let id;
    if (DEMO){
      if (f0){ Object.assign(f0, champs, { maj_le: maintenant }); id = f0.id; }
      else { id = 'fac' + Date.now(); S.factures = (S.factures || []).concat(Object.assign({ id, projet_id: p.id, numero: facNumero(d.date), cree_le: maintenant, publiee_le: null, document_id: null }, champs)); }
      LS.set('st_demo_fac', S.factures);
    } else if (f0){
      await req('/rest/v1/factures?id=eq.' + f0.id, { method:'PATCH', body: Object.assign({}, champs, { maj_le: maintenant }) });
      id = f0.id;
    } else {
      const f = await req('/rest/v1/rpc/creer_facture', { method:'POST', body: { p_projet: p.id, p_date: d.date, p_objet: d.objet, p_lignes: champs.lignes,
        p_reduction: c.red, p_total: c.total, p_echelons: champs.echelons, p_conditions: d.conditions } });
      await req('/rest/v1/factures?id=eq.' + f.id, { method:'PATCH', body: { client_nom: champs.client_nom, client_tel: champs.client_tel, saisie: d } });
      id = f.id;
    }
    if (!f0) LS.del('st_fac_b_' + p.id);
    if (!DEMO) await chargerFactures();
    attente(false); render();
    voirFacture(id, true);
    toast(f0 ? (f0.publiee_le ? 'Modifications enregistrées : republiez pour les envoyer au client' : 'Modifications enregistrées') : 'Facture générée : consultez-la, puis publiez-la');
  } catch(err){ attente(false); console.error(err); toast('Facture non enregistrée : ' + (err.message || err)); }
}

/* ---------- consultation d'une facture (architecte) : Consulter · Modifier · Publier ---------- */
const facModifiee = f => !!(f.publiee_le && f.maj_le && f.maj_le > f.publiee_le);
const facEtat = f => !f.publiee_le ? ['du', 'Brouillon', 'Pas encore envoyée au client'] : facModifiee(f) ? ['du', 'Modifiée', 'Le client voit encore la version du ' + D(String(f.publiee_le).slice(0, 10))] : ['ok', 'Publiée', 'Envoyée au client le ' + D(String(f.publiee_le).slice(0, 10))];
function voirFacture(fid, ouvrirPdf){
  const f = (S.factures || []).find(x => x.id === fid); if (!f) return;
  const p = S.projets.find(x => x.id === f.projet_id); if (!p) return;
  if (!relArchiF()){ const [, dd] = trouverDoc(f.document_id); if (dd) lireDocArchi(dd.id); return; }
  const d = facSaisie(f, p), [cl, et, ex] = facEtat(f), aPublier = !f.publiee_le || facModifiee(f);
  const m = $('#modal');
  m.innerHTML = `<div class="card fx fx-v">
    <div class="fx-tete"><div><small>FACTURE N° ${esc(f.numero)}</small><h3>${esc(d.objet || p.nom)}</h3><span class="dim">${esc(d.client)} · ${D(d.date)}</span></div><button class="fx-x gros" onclick="fermer()">×</button></div>
    <div class="fx-etat ${cl}"><b>${et}</b><span>${ex}</span></div>
    <div class="fx-vt"><span>Grand total</span><b class="num">${F(f.total)}</b></div>
    <button class="bt large" onclick="facConsulter('${f.id}')">${PI('documents')} Consulter la facture</button>
    <button class="bt ghost large" onclick="modifierFacture('${f.id}')">${PI('crayon')} Modifier</button>
    ${aPublier ? `<button class="bt large fx-pub" onclick="publierFacture('${f.id}')">${PI('envoyer')} ${f.publiee_le ? 'Republier la version modifiée' : 'Publier et envoyer au client'}</button>` : ''}
    ${!f.publiee_le ? `<button class="bt ghost large fx-sup" onclick="supprimerFacture('${f.id}')">🗑 Supprimer le brouillon</button>` : ''}
  </div>`;
  FAC.p = p;
  m.classList.add('on');
  if (ouvrirPdf) facVoirPdf(f.numero, d);
}
function facConsulter(fid){ const f = (S.factures || []).find(x => x.id === fid), p = f && S.projets.find(x => x.id === f.projet_id); if (p) facVoirPdf(f.numero, facSaisie(f, p)); }
const relArchiF = () => typeof relArchi === 'function' ? relArchi() : S.role === 'architecte';

async function publierFacture(fid){
  const f = (S.factures || []).find(x => x.id === fid); if (!f) return;
  const p = S.projets.find(x => x.id === f.projet_id); if (!p) return;
  const d = facSaisie(f, p);
  if (!await confirmer((f.publiee_le ? 'Envoyer la version modifiée de la facture N° ' : 'Publier la facture N° ') + f.numero + ' (' + F(f.total) + ') ?\n' + (d.client || p.client.nom) + ' la recevra dans son espace et sera prévenu.', 'Publier')) { voirFacture(fid); return; }
  try {
    attente(true);
    const octets = await pdfFacture(facImprime(f.numero, d));
    const titre = 'Facture N° ' + f.numero + ' · ' + (d.objet || p.nom), maintenant = new Date().toISOString();
    const [, ancien] = f.document_id ? trouverDoc(f.document_id) : [];
    const c = facCalcul(d), creerEch = d.creerEch && !p.echeances.length;
    if (DEMO){
      const url = URL.createObjectURL(new Blob([octets], { type: 'application/pdf' })), did = 'dfac' + Date.now();
      p.docs.push({ id: did, t: titre, e: null, taille: taille(octets.length), le: maintenant, serie: ancien ? ancien.serie : did, v: ancien ? ancien.v + 1 : 1, av: false, ch: ancien ? 'Facture modifiée' : '', val: null, blob: url });
      Object.assign(f, { document_id: did, publiee_le: maintenant });
      if (creerEch) c.ech.filter(e => +e.pct).forEach((e, i) => p.echeances.push({ id: 'e' + Date.now() + i, lib: e.pct + ' % ' + e.libelle, montant: e.montant, date: '', paye: null, mode: '', ordre: i + 1 }));
      LS.set('st_demo_fac', S.factures); LS.set('st_demo', S.projets);
    } else {
      const chemin = await envoyerPdf(p, new File([octets], 'Facture_' + f.numero + (ancien ? '_v' + (ancien.v + 1) : '') + '.pdf', { type: 'application/pdf' }));
      const corps = { projet_id: p.id, echeance_id: null, chemin, taille: octets.length, titre, version: ancien ? ancien.v + 1 : 1, a_valider: false, changements: ancien ? 'Facture modifiée' : '' };
      if (ancien) corps.serie = ancien.serie;
      const [doc] = await req('/rest/v1/documents', { method:'POST', headers: { Prefer: 'return=representation' }, body: corps });
      await req('/rest/v1/factures?id=eq.' + f.id, { method:'PATCH', body: { document_id: doc.id, publiee_le: maintenant } });
      if (creerEch)
        for (const [i, e] of c.ech.filter(e => +e.pct).entries()) await req('/rest/v1/echeances', { method:'POST', body: { projet_id: p.id, ordre: i + 1, libelle: e.pct + ' % ' + e.libelle, montant: e.montant } });
      await charger();
    }
    fermer(); attente(false); render();
    toast('Facture N° ' + f.numero + ' envoyée à ' + (d.client || p.client.nom));
  } catch(err){ attente(false); console.error(err); toast('Publication impossible : ' + (err.message || err)); }
}
async function supprimerFacture(fid){
  const f = (S.factures || []).find(x => x.id === fid); if (!f || f.publiee_le) return;
  if (!await confirmer('Supprimer le brouillon de la facture N° ' + f.numero + ' ?\nLe client ne l’a jamais vu.', 'Supprimer')) { voirFacture(fid); return; }
  try { attente(true);
    if (!DEMO) await req('/rest/v1/factures?id=eq.' + f.id, { method:'DELETE' });
    S.factures = S.factures.filter(x => x.id !== fid); if (DEMO) LS.set('st_demo_fac', S.factures);
    attente(false); render(); toast('Brouillon supprimé'); }
  catch(err){ attente(false); toast('Suppression impossible : ' + (err.message || err)); }
}

/* ---------- chargement, listes ---------- */
async function chargerFactures(){
  if (DEMO){ S.factures = LS.get('st_demo_fac') || []; S.factOk = true; return; }
  try { S.factures = await req('/rest/v1/factures?select=*&annule_le=is.null&order=cree_le'); S.factOk = true; }
  catch(err){ S.factures = []; S.factOk = false; }
}
const facturesDe = p => (DEMO && !S.factures ? (S.factures = LS.get('st_demo_fac') || []) : S.factures || []).filter(f => f.projet_id === p.id && (relArchiF() || f.publiee_le));
function ouvrirFacture(fid){ voirFacture(fid); }
const ligneFacture = (f, p) => { const [cl, et] = facEtat(f);
  return `<div class="ligne" onclick="ouvrirFacture('${f.id}')"><span class="icone">${I.pdf}</span><div class="grow"><div class="titre">N° ${esc(f.numero)}${p ? ' · ' + esc(f.client_nom || p.client.nom) : ''}</div>
  <div class="dim">${esc(f.objet || (p ? p.nom : ''))} · ${D(f.emise_le)}</div></div><span class="fx-ld"><span class="montant" style="font-weight:700">${F(f.total)}</span><span class="chip ${cl}">${et}</span></span></div>`; };
function blocFacturesProjet(p){
  if (!DEMO && !S.factOk) return '';
  const l = facturesDe(p).slice().reverse();
  return `<button class="bt large fx-bt" onclick="faireFacture('${p.id}')">${PI('facture')} Faire une facture</button>
    ${l.length ? `<div class="card"><h3>Factures <small>${l.length}</small></h3>${l.map(f => ligneFacture(f)).join('')}</div>` : ''}`;
}
function blocFacturesArchi(){
  if (!DEMO && !S.factOk) return '';
  const l = []; S.projets.forEach(p => facturesDe(p).forEach(f => l.push({ f, p })));
  l.sort((a, b) => String(b.f.cree_le).localeCompare(String(a.f.cree_le)));
  const pub = l.filter(x => x.f.publiee_le), br = l.length - pub.length;
  return `<div class="card" id="factures-archi"><h3>Factures <small>${pub.length} publiée(s) · ${F(pub.reduce((a, x) => a + (+x.f.total || 0), 0))}${br ? ' · ' + br + ' brouillon(s)' : ''}</small></h3>
    ${l.map(x => ligneFacture(x.f, x.p)).join('') || '<p class="dim">Aucune facture. Dans un projet › Paiements, touchez « Faire une facture ».</p>'}</div>`;
}

/* ---------- PDF calqué sur « Facture Club house R+1.pdf » (A4, points depuis le haut) ---------- */
let FAC_RES = null;
async function pdfFacture(x){
  await Promise.all(['lib_pdf-lib.min.js'].map(f => chargerScript(RECU_RES + f)));
  if (!FAC_RES){
    const octets = async f => { const r = await fetch(RECU_RES + f).catch(() => { throw new Error('Connexion nécessaire pour créer la facture.'); }); if (!r.ok) throw new Error(f + ' introuvable'); return new Uint8Array(await r.arrayBuffer()); };
    const [logo, sign, st] = await Promise.all(['logo_hermann.png', 'signature_facture.png', 'logo_smarttribu_doc.png'].map(octets));
    FAC_RES = { logo, sign, st };
  }
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle('Facture N° ' + x.numero); doc.setAuthor('Hermann Churcky'); doc.setCreator('Smart Tribu Projets');
  const fR = await doc.embedFont(StandardFonts.Helvetica), fB = await doc.embedFont(StandardFonts.HelveticaBold);
  const [iLogo, iSign, iST] = await Promise.all([doc.embedPng(FAC_RES.logo), doc.embedPng(FAC_RES.sign), doc.embedPng(FAC_RES.st)]);
  const W = 595.28, H = 841.89, pg = doc.addPage([W, H]);
  const NOIR = rgb(0, 0, 0), ROUGE = rgb(.659, .059, .008), BLANC = rgb(1, 1, 1), GRIS = rgb(.6, .6, .6), BANDE = rgb(.2, .2, .2);
  const net = t => String(t == null ? '' : t).replace(/[  ]/g, ' ').replace(/[^\x20-\x7e -ÿ’‘“”–—…€•]/g, '');
  const larg = (t, f, s) => f.widthOfTextAtSize(net(t), s);
  const tx = (t, xx, yb, f, s, c = NOIR, o = {}) => { t = net(t); if (o.max) while (t.length > 3 && larg(t, f, s) > o.max) t = t.slice(0, -2).trimEnd() + '…';
    const w = larg(t, f, s); pg.drawText(t, { x: o.d ? xx - w : o.c ? xx - w / 2 : xx, y: H - yb, size: s, font: f, color: c }); return w; };
  const trait = (x1, y, x2, ep = .5, c = NOIR) => pg.drawLine({ start: { x: x1, y: H - y }, end: { x: x2, y: H - y }, thickness: ep, color: c });
  const img = (im, x0, y0, w, h) => pg.drawImage(im, { x: x0, y: H - y0 - h, width: w, height: h });
  const nb = n => nombre(n);
  const L = 90.9, R = 503.5;

  // en-tête : logo à droite, INVOICE, n° et date
  img(iLogo, 391.3, 118.6, 115.2, 115.2 * iLogo.height / iLogo.width);
  trait(L, 165.5, L + 22, .9);
  let xi = 119.2; for (const ch of 'INVOICE'){ tx(ch, xi, 165.5, fB, 9); xi += larg(ch, fB, 9) + 5.2; }
  const [a, mo, j] = String(x.date).split('-');
  let xn = L; xn += tx('No. ', xn, 179.5, fR, 6); xn += tx(x.numero, xn, 179.5, fB, 6); xn += tx('   //   ', xn, 179.5, fR, 6);
  xn += tx(String(+j), xn, 179.5, fB, 6); tx(' ' + MOIS_FAC[+mo - 1] + ' ' + a, xn, 179.5, fR, 6);

  // projet + total dû
  tx('Projet :', L, 241, fB, 6.2);
  tx(x.objet, L, 257.5, fB, 6, NOIR, { max: 290 });
  if (x.client) tx('Client : ' + x.client + (x.tel ? '    ' + x.tel : ''), L, 265.5, fR, 6, NOIR, { max: 290 });
  tx('Total Due', R, 241.5, fB, 6, NOIR, { d: true });
  tx('XAF  ' + nb(x.total) + '/-', R, 253.8, fB, 12, NOIR, { d: true });

  // tableau
  const n = Math.max(1, x.lignes.length), pas = Math.min(23, Math.max(14.5, 118 / n));
  trait(L, 309.5, R, 1.6);
  [['NO.', 106.6], ['DESCRIPTION', 134.6], ['PRIX UNITAIRE', 287.8], ['QTE', 368.2], ['UNITE', 408.1]].forEach(([t, xx]) => tx(t, xx, 324, fB, 6.2));
  tx('TOTAL', R, 324, fB, 6.2, NOIR, { d: true });
  trait(L, 333.5, R, .9);
  let y = 333.5;
  const coupe = (t, f, s, w) => { const m = net(t).split(/\s+/); let a = ''; const r = [];
    for (const k of m){ const e = a ? a + ' ' + k : k; if (a && larg(e, f, s) > w){ r.push(a); a = k; } else a = e; } if (a) r.push(a); return r; };
  let num = 0;
  x.lignes.forEach((l, i) => {
    const mil = y + pas / 2;
    if (l.section){                                         // titre de section (ex. LOGISTIQUE) : centré, rouge, la numérotation repart à 01
      tx(String(l.designation).toUpperCase(), (L + R) / 2, mil + 2, fB, 6.2, ROUGE, { c: true, max: R - L - 20 });
      num = 0; y += pas; trait(L, y, R, .6, NOIR); return;
    }
    num++;
    tx(String(num).padStart(2, '0'), 109.4, mil + 2, fR, 6);
    const lgs = l.description ? [l.designation] : coupe(l.designation, fB, 6, 148);
    if (lgs.length > 1){ tx(lgs[0], 134.6, mil - 1, fB, 6); tx(lgs.slice(1).join(' '), 134.6, mil + 5.5, fB, 6, NOIR, { max: 148 }); }
    else tx(l.designation, 134.6, mil - (l.description ? .7 : -2), fB, 6, NOIR, { max: 148 });
    if (l.description) tx(l.description, 134.6, mil + 5.1, fR, 4.5, NOIR, { max: 148 });
    tx('XAF', 287.7, mil + 2, fR, 6); tx(nb(facNum(l.prix)), 333.5, mil + 2, fR, 6, NOIR, { d: true });
    tx(String(l.quantite).replace('.', ','), 377, mil + 2, fR, 6, NOIR, { c: true });
    tx(l.unite, 419, mil + 2, fR, 6, NOIR, { c: true });
    tx('XAF', 458.6, mil + 2, fR, 6); tx(l.offert ? 'GRATUIT' : nb(l.total), R, mil + 2, fR, 6, NOIR, { d: true });
    y += pas;
    trait(L, y, R, i === x.lignes.length - 1 ? 1.1 : .35, i === x.lignes.length - 1 ? NOIR : GRIS);
  });

  // bas : paiement + totaux
  const yB = y + 43;
  tx('Méthode de paiement', L, yB + 5.6, fB, 6);
  let xo = L + tx('Orange Money:  ', L, yB + 19.4, fB, 6); tx(telRecu(C.numeroOrangeMoney || '+237699635969'), xo, yB + 19.4, fR, 6);
  if (C.numeroMomo){ xo = L + tx('Mobile Money:  ', L, yB + 29.7, fB, 6); tx(telRecu(C.numeroMomo), xo, yB + 29.7, fR, 6); }
  if (x.virement !== false){
  tx('Virement bancaire :', L, yB + 39.7, fB, 6);
  const K = C.rib || {}, B = { titulaire: K.titulaire || '', banque: [K.banque, K.agence].filter(Boolean).join(' - '),
    rib: [K.codeBanque, K.guichet, K.compte, K.cle].filter(Boolean).join('  '), iban: String(K.iban || '').replace(/ /g, '  ') };
  [['Titulaire :  ', B.titulaire], ['Banque :  ', B.banque], ['RIB :', B.rib, 126], ['IBAN :', B.iban, 126]].forEach(([k, v, x2], i) => {
    const w = tx(k, 98, yB + 46.6 + i * 6.9, fB, 6); tx(v, x2 || 98 + w, yB + 46.6 + i * 6.9, fR, 6); });
  }
  let yt = yB + 83.1;
  if (x.ech.length){
    tx('Terme & Conditions:', L, yt, fB, 6); yt += 6.9;
    x.ech.forEach(e => { let xx = L; xx += tx(String(e.pct).replace('.', ',') + ' % ', xx, yt, fB, 6); xx += tx(e.libelle + ' : ', xx, yt, fR, 6); tx(nb(e.montant) + ' XAF', xx, yt, fB, 6); yt += 6.9; });
    yt += 6.9;
  }
  if (x.conditions){
    const mots = net(x.conditions).split(/\s+/); let c = '';
    for (const m of mots){ const e = c ? c + ' ' + m : m; if (c && larg(e, fB, 6) > 255){ tx(c, L, yt, fB, 6); yt += 6.9; c = m; } else c = e; }
    if (c){ tx(c, L, yt, fB, 6); yt += 6.9; }
  }
  tx('Le client', L, Math.max(yt + 16, yB + 146.8), fB, 6);

  tx('Sub-Total', 375.6, yB + 5.6, fB, 6); tx('XAF', 459.7, yB + 5.6, fB, 6); tx(nb(x.sous), R, yB + 5.6, fB, 6, NOIR, { d: true });
  tx('Réduction', 375.6, yB + 19.4, fB, 6, ROUGE); tx('XAF', 459.8, yB + 19.4, fB, 6, ROUGE); tx('-' + (x.red ? nb(x.red) : '0'), R, yB + 19.4, fB, 6, ROUGE, { d: true });
  pg.drawRectangle({ x: 369.5, y: H - (yB + 42.5), width: R + 7 - 369.5, height: 17, color: BANDE });
  tx('GRAND TOTAL', 375.6, yB + 37.3, fB, 6, BLANC); tx('XAF', 459.7, yB + 37.3, fB, 6, BLANC); tx(nb(x.total), R, yB + 37.3, fB, 6, BLANC, { d: true });
  img(iSign, 351.1, yB + 87, 134.2, 134.2 * iSign.height / iSign.width);

  // pied
  const yP = Math.max(yB + 205, yt + 40);
  trait(L, yP, 335, .9);
  let xp = L; xp += tx('Tel  :  ', xp, yP + 34.5, fB, 4.8); xp += tx(telRecu(C.whatsappArchitecte || (C.architecte || {}).tel || '') + ' (Whatsapp)    ', xp, yP + 34.5, fR, 4.8);
  xp += tx('Email:  ', xp, yP + 34.5, fB, 4.8); tx((C.architecte || {}).email || '', xp, yP + 34.5, fR, 4.8);
  tx('Douala / Cameroun', L, yP + 42.5, fR, 6);
  img(iST, 462.2, yP + 22.7, 57.9, 57.9);
  return doc.save();
}
