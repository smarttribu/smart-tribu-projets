/* =====================================================================
   1.18.5 : FACTURES sur le modèle d'Hermann (« Facture Club house R+1.pdf »)
   - fenêtre de saisie : désignations, descriptions, prix unitaire × quantité × unité (simulation en direct),
     prestations offertes (GRATUIT), réduction (montant ou %), échelonnage, conditions
   - PDF A4 calqué sur le modèle (Helvetica = Arial du modèle), déposé dans l'espace du client
   SQL : supabase/v1185.sql (table factures + rpc creer_facture)
   ===================================================================== */
const FAC_UNITES = ['M2', 'ML', 'M3', 'U', 'IMG', 'FORFAIT', 'ENS', 'JOUR', 'MOIS'];
const FAC_MODELES = [
  { n: 'Conception RDC / rooftop', l: { designation: 'Conception Architecturale', description: 'Rez-de-chaussée / rooftop', prix: 3000, quantite: '', unite: 'M2' } },
  { n: 'Conception étage', l: { designation: 'Conception Architecturale', description: 'Bâti sur niveaux', prix: 5000, quantite: '', unite: 'M2' } },
  { n: 'Terrasse / allée', l: { designation: 'Conception Architecturale', description: 'Terrasse-allée (surface estimée)', prix: 1000, quantite: '', unite: 'M2' } },
  { n: 'Rendus 3D offerts', l: { designation: 'Rendu photoréaliste', description: 'Rendus photo 3D du projet', prix: 50000, quantite: 3, unite: 'IMG', offert: true } },
  { n: 'Ligne libre', l: { designation: '', description: '', prix: '', quantite: 1, unite: 'FORFAIT' } }];
const FAC_COND = 'Si ce devis vous convient, veuillez le retourner signé et complété avec la mention "Bon pour accord et exécution du devis".';
const FAC_ECH = [{ pct: 30, libelle: 'à la signature' }, { pct: 40, libelle: 'en phase intermédiaire' }, { pct: 30, libelle: 'à la livraison' }];
const MOIS_FAC = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const FAC = { p: null, d: null };

function estFacture(d){ return /^Facture N° /.test(d.t || ''); }
function derniereFacture(p){ return p.docs.filter(estFacture).pop(); }
const facNum = v => Math.max(0, Math.round(+String(v || '').replace(/[^\d.,]/g, '').replace(',', '.') || 0));

/* ---------- calculs ---------- */
function facCalcul(d){
  const lignes = d.lignes.map(l => Object.assign({}, l, { total: facNum(l.prix) * (+String(l.quantite).replace(',', '.') || 0) }));
  const sous = lignes.filter(l => !l.offert).reduce((a, l) => a + l.total, 0);
  const offert = lignes.filter(l => l.offert).reduce((a, l) => a + l.total, 0);
  const red = Math.min(sous, d.redMode === 'pct' ? Math.round(sous * (+d.redVal || 0) / 100) : facNum(d.redVal));
  const total = sous - red;
  const ech = d.echelons.map(e => Object.assign({}, e, { montant: Math.round(total * (+e.pct || 0) / 100) }));
  const m2 = lignes.filter(l => l.unite === 'M2' && !l.offert).reduce((a, l) => a + (+l.quantite || 0), 0);
  return { lignes, sous, offert, red, total, ech, pctTot: ech.reduce((a, e) => a + (+e.pct || 0), 0), m2 };
}

/* ---------- données / brouillon ---------- */
function facDefaut(p){
  const b = LS.get('st_fac_b_' + p.id); if (b) return b;
  const T = tot(p);
  const ech = p.echeances.length && T ? p.echeances.map(e => ({ pct: Math.round(e.montant / T * 1000) / 10, libelle: e.lib })) : FAC_ECH.map(e => Object.assign({}, e));
  return { date: aujourdhui(), objet: 'Conception · ' + p.nom, lignes: [Object.assign({ offert: false }, FAC_MODELES[1].l)], redMode: 'xaf', redVal: '',
           echelons: ech, conditions: FAC_COND, creerEch: !p.echeances.length };
}
function facLire(){
  const d = FAC.d, v = s => { const e = $(s); return e ? e.value : ''; };
  d.date = v('#fx-date') || aujourdhui(); d.objet = v('#fx-objet'); d.redMode = v('#fx-redm'); d.redVal = v('#fx-red'); d.conditions = v('#fx-cond');
  d.creerEch = !!($('#fx-cree') && $('#fx-cree').checked);
  d.lignes = [...document.querySelectorAll('.fx-l')].map(x => ({ designation: x.querySelector('.fx-de').value, description: x.querySelector('.fx-ds').value,
    prix: x.querySelector('.fx-pr').value, quantite: x.querySelector('.fx-qt').value, unite: x.querySelector('.fx-un').value, offert: x.querySelector('.fx-of').checked }));
  d.echelons = [...document.querySelectorAll('.fx-e')].map(x => ({ pct: x.querySelector('.fx-ep').value, libelle: x.querySelector('.fx-el').value }));
  LS.set('st_fac_b_' + FAC.p.id, d);
  return d;
}

/* ---------- fenêtre de saisie ---------- */
function faireFacture(pid){
  const p = S.projets.find(x => x.id === (pid || (P() || {}).id)); if (!p) return;
  if (!DEMO && !S.factOk){ toast('Les factures seront disponibles après l’installation de v1185.sql.'); return; }
  FAC.p = p; FAC.d = JSON.parse(JSON.stringify(facDefaut(p)));
  facDessiner();
}
function facDessiner(){
  const d = FAC.d, p = FAC.p, m = $('#modal');
  const ligne = (l, i) => `<div class="fx-l${l.offert ? ' off' : ''}">
      <div class="fx-lh"><b>${String(i + 1).padStart(2, '0')}</b><input class="fx-de" placeholder="Désignation (ex. Conception Architecturale)" value="${esc(l.designation)}" oninput="facMaj()"><button class="fx-x" title="Retirer la ligne" onclick="facRetirer(${i})">×</button></div>
      <input class="fx-ds" placeholder="Description (ex. Club house R+1 : bâti sur 2 niveaux)" value="${esc(l.description)}" oninput="facMaj()">
      <div class="fx-g"><label>Prix unitaire<input class="fx-pr num" inputmode="numeric" value="${esc(l.prix)}" oninput="facMaj()"></label>
        <label>Quantité<input class="fx-qt num" inputmode="decimal" value="${esc(l.quantite)}" oninput="facMaj()"></label>
        <label>Unité<select class="fx-un" onchange="facMaj()">${FAC_UNITES.map(u => `<option ${u === l.unite ? 'selected' : ''}>${u}</option>`).join('')}</select></label></div>
      <div class="fx-lb"><label class="fx-ofl"><input type="checkbox" class="fx-of" ${l.offert ? 'checked' : ''} onchange="facMaj()"> Prestation offerte</label><span class="fx-lt num"></span></div></div>`;
  const ech = (e, i) => `<div class="fx-e"><input class="fx-ep num" inputmode="decimal" value="${esc(e.pct)}" oninput="facMaj()"><span>%</span><input class="fx-el" value="${esc(e.libelle)}" placeholder="à la signature" oninput="facMaj()"><b class="fx-em num"></b><button class="fx-x" onclick="facRetirerEch(${i})">×</button></div>`;
  m.innerHTML = `<div class="card fx">
    <div class="fx-tete"><div><small>NOUVELLE FACTURE</small><h3>${esc(p.nom)}</h3><span class="dim">${esc(p.client.nom)}</span></div><button class="fx-x gros" onclick="fermer()">×</button></div>
    <div class="fx-2"><label>Date<input type="date" id="fx-date" value="${esc(d.date)}" oninput="facMaj()"></label><label>N° (automatique)<input id="fx-num" disabled value="${facNumero(d.date)}"></label></div>
    <label>Projet (intitulé sur la facture)<input id="fx-objet" value="${esc(d.objet)}" oninput="facMaj()"></label>
    <div class="fx-titre">Désignations</div>
    <div id="fx-lignes">${d.lignes.map(ligne).join('')}</div>
    <div class="fx-modeles">${FAC_MODELES.map((x, i) => `<button onclick="facAjouter(${i})">＋ ${esc(x.n)}</button>`).join('')}</div>
    <div class="fx-titre">Réduction</div>
    <div class="fx-red"><input id="fx-red" class="num" inputmode="decimal" placeholder="0" value="${esc(d.redVal)}" oninput="facMaj()"><select id="fx-redm" onchange="facMaj()"><option value="xaf" ${d.redMode !== 'pct' ? 'selected' : ''}>XAF</option><option value="pct" ${d.redMode === 'pct' ? 'selected' : ''}>%</option></select></div>
    <div class="fx-titre">Échelonnage <span id="fx-pct"></span></div>
    <div id="fx-ech">${d.echelons.map(ech).join('')}</div>
    <div class="fx-modeles"><button onclick="facAjouterEch()">＋ Échelon</button><button onclick="facEch3()">30 / 40 / 30</button></div>
    ${!p.echeances.length ? `<label class="fx-ofl" style="margin-top:8px"><input type="checkbox" id="fx-cree" ${d.creerEch ? 'checked' : ''}> Créer l’échéancier du projet avec cet échelonnage</label>` : ''}
    <div class="fx-titre">Conditions</div>
    <textarea id="fx-cond" rows="2" oninput="facMaj()">${esc(d.conditions)}</textarea>
    <div class="fx-bas"><div class="fx-som" id="fx-som"></div>
      <div class="fx-bts"><button class="bt ghost" onclick="facApercu()">Aperçu PDF</button><button class="bt" onclick="facCreer()">Créer et envoyer</button></div></div>
  </div>`;
  m.classList.add('on');
  facMaj();
}
function facNumero(date){
  const [a, mo, j] = String(date || aujourdhui()).split('-'), base = '0' + a.slice(2) + j + mo;
  const pris = (S.factures || []).map(f => f.numero); let n = base, k = 1; while (pris.includes(n)){ k++; n = base + '-' + k; }
  return n;
}
function facMaj(){
  const d = facLire(), c = facCalcul(d);
  document.querySelectorAll('.fx-l').forEach((x, i) => { const l = c.lignes[i]; x.classList.toggle('off', l.offert);
    x.querySelector('.fx-lt').innerHTML = l.offert ? `<s>${F(l.total)}</s> GRATUIT` : F(l.total); });
  document.querySelectorAll('.fx-e').forEach((x, i) => x.querySelector('.fx-em').textContent = F(c.ech[i].montant));
  const ok = Math.abs(c.pctTot - 100) < .01;
  $('#fx-pct').innerHTML = `<span class="${ok ? 'ok' : 'ko'}">${String(Math.round(c.pctTot * 10) / 10).replace('.', ',')} %${ok ? ' ✓' : ' (doit faire 100 %)'}</span>`;
  if ($('#fx-num')) $('#fx-num').value = facNumero(d.date);
  $('#fx-som').innerHTML = `<div><span>Sous-total</span><b class="num">${F(c.sous)}</b></div>
    ${c.offert ? `<div class="vert"><span>Offert au client</span><b class="num">${F(c.offert)}</b></div>` : ''}
    ${c.red ? `<div class="rouge"><span>Réduction</span><b class="num">− ${F(c.red)}</b></div>` : ''}
    <div class="gt"><span>Grand total</span><b class="num">${F(c.total)}</b></div>
    ${c.m2 ? `<div class="dim fx-sim">Simulation : ${String(c.m2).replace('.', ',')} m² facturés · ${F(Math.round(c.total / c.m2))} le m² en moyenne</div>` : ''}`;
}
function facAjouter(i){ facLire(); FAC.d.lignes.push(Object.assign({ offert: false }, FAC_MODELES[i].l)); facDessiner(); const l = document.querySelectorAll('.fx-l'); const q = l[l.length - 1].querySelector(FAC_MODELES[i].l.quantite === '' ? '.fx-qt' : '.fx-de'); q.focus(); q.scrollIntoView({ block: 'center' }); }
function facRetirer(i){ facLire(); FAC.d.lignes.splice(i, 1); facDessiner(); }
function facAjouterEch(){ facLire(); FAC.d.echelons.push({ pct: '', libelle: '' }); facDessiner(); }
function facRetirerEch(i){ facLire(); FAC.d.echelons.splice(i, 1); facDessiner(); }
function facEch3(){ facLire(); FAC.d.echelons = FAC_ECH.map(e => Object.assign({}, e)); facDessiner(); }

function facDonnees(numero){
  const d = facLire(), c = facCalcul(d), p = FAC.p;
  return { numero, date: d.date, objet: d.objet, client: p.client.nom || '', lignes: c.lignes.filter(l => l.designation || l.total), sous: c.sous, red: c.red, total: c.total,
           ech: c.ech.filter(e => +e.pct), conditions: d.conditions };
}
function facValide(){
  const d = facLire(), c = facCalcul(d);
  if (!c.lignes.some(l => l.designation && (l.total || l.offert))){ toast('Ajoutez au moins une désignation avec un prix et une quantité.'); return null; }
  if (c.ech.length && Math.abs(c.pctTot - 100) > .01){ toast('L’échelonnage doit faire 100 %.'); return null; }
  return c;
}
async function facApercu(){
  if (!facValide()) return;
  try { attente(true); const o = await pdfFacture(facDonnees(facNumero(FAC.d.date)));
    const url = URL.createObjectURL(new Blob([o], { type: 'application/pdf' })); attente(false); if (window.lirePdf) lirePdf(url, 'Aperçu de la facture', url); }
  catch(e){ attente(false); toast('Aperçu impossible : ' + (e.message || e)); }
}
async function facCreer(){
  const c = facValide(); if (!c) return;
  const p = FAC.p, d = FAC.d;
  try {
    attente(true);
    let f;
    if (DEMO){
      f = { id: 'fac' + Date.now(), projet_id: p.id, numero: facNumero(d.date), emise_le: d.date, objet: d.objet, total: c.total, cree_le: new Date().toISOString() };
    } else {
      f = await req('/rest/v1/rpc/creer_facture', { method:'POST', body: { p_projet: p.id, p_date: d.date, p_objet: d.objet,
        p_lignes: c.lignes.map(l => ({ designation: l.designation, description: l.description, prix: facNum(l.prix), quantite: +String(l.quantite).replace(',', '.') || 0, unite: l.unite, offert: !!l.offert })),
        p_reduction: c.red, p_total: c.total, p_echelons: c.ech.map(e => ({ pct: +e.pct, libelle: e.libelle })), p_conditions: d.conditions } });
    }
    const octets = await pdfFacture(facDonnees(f.numero));
    const titre = 'Facture N° ' + f.numero + ' · ' + (d.objet || p.nom);
    if (DEMO){
      const url = URL.createObjectURL(new Blob([octets], { type: 'application/pdf' })), did = 'dfac' + Date.now();
      p.docs.push({ id: did, t: titre, e: null, taille: taille(octets.length), le: new Date().toISOString(), serie: did, v: 1, av: false, ch: '', val: null, blob: url });
      f.document_id = did; S.factures = (S.factures || []).concat(f); LS.set('st_demo_fac', S.factures);
      if (d.creerEch && !p.echeances.length) c.ech.forEach((e, i) => p.echeances.push({ id: 'e' + Date.now() + i, lib: e.pct + ' % ' + e.libelle, montant: e.montant, date: '', paye: null, mode: '', ordre: i + 1 }));
      LS.set('st_demo', S.projets);
    } else {
      const chemin = await envoyerPdf(p, new File([octets], 'Facture_' + f.numero + '.pdf', { type: 'application/pdf' }));
      const [doc] = await req('/rest/v1/documents', { method:'POST', headers: { Prefer: 'return=representation' },
        body: { projet_id: p.id, echeance_id: null, chemin, taille: octets.length, titre, version: 1, a_valider: false, changements: '' } });
      await req('/rest/v1/factures?id=eq.' + f.id, { method:'PATCH', body: { document_id: doc.id } });
      if (d.creerEch && !p.echeances.length)
        for (const [i, e] of c.ech.entries()) await req('/rest/v1/echeances', { method:'POST', body: { projet_id: p.id, ordre: i + 1, libelle: e.pct + ' % ' + e.libelle, montant: e.montant } });
      await charger();
    }
    LS.del('st_fac_b_' + p.id);
    fermer(); attente(false); render();
    toast('Facture N° ' + f.numero + ' envoyée dans l’espace du client');
  } catch(err){ attente(false); console.error(err); toast('Facture non créée : ' + (err.message || err)); }
}

/* ---------- chargement, listes ---------- */
async function chargerFactures(){
  if (DEMO){ S.factures = LS.get('st_demo_fac') || []; S.factOk = true; return; }
  try { S.factures = await req('/rest/v1/factures?select=id,projet_id,numero,emise_le,objet,total,document_id,annule_le,cree_le&annule_le=is.null&order=cree_le'); S.factOk = true; }
  catch(err){ S.factures = []; S.factOk = false; }
}
const facturesDe = p => (DEMO && !S.factures ? (S.factures = LS.get('st_demo_fac') || []) : S.factures || []).filter(f => f.projet_id === p.id);
function ouvrirFacture(fid){
  const f = (S.factures || []).find(x => x.id === fid); if (!f) return;
  const [, d] = trouverDoc(f.document_id); if (d) lireDocArchi(d.id); else toast('PDF de la facture introuvable');
}
const ligneFacture = (f, p) => `<div class="ligne" onclick="ouvrirFacture('${f.id}')"><span class="icone">${I.pdf}</span><div class="grow"><div class="titre">N° ${esc(f.numero)}${p ? ' · ' + esc(p.client.nom) : ''}</div>
  <div class="dim">${esc(f.objet || (p ? p.nom : ''))} · ${D(f.emise_le)}</div></div><span class="montant" style="font-weight:700">${F(f.total)}</span></div>`;
function blocFacturesProjet(p){
  if (!DEMO && !S.factOk) return '';
  const l = facturesDe(p).slice().reverse();
  return `<button class="bt large fx-bt" onclick="faireFacture('${p.id}')">🧾 Faire une facture</button>
    ${l.length ? `<div class="card"><h3>Factures <small>${l.length}</small></h3>${l.map(f => ligneFacture(f)).join('')}</div>` : ''}`;
}
function blocFacturesArchi(){
  if (!DEMO && !S.factOk) return '';
  const l = []; S.projets.forEach(p => facturesDe(p).forEach(f => l.push({ f, p })));
  l.sort((a, b) => String(b.f.cree_le).localeCompare(String(a.f.cree_le)));
  return `<div class="card" id="factures-archi"><h3>Factures émises <small>${l.length} · ${F(l.reduce((a, x) => a + (+x.f.total || 0), 0))}</small></h3>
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
  if (x.client) tx('Client : ' + x.client, L, 265.5, fR, 6, NOIR, { max: 290 });
  tx('Total Due', R, 241.5, fB, 6, NOIR, { d: true });
  tx('XAF  ' + nb(x.total) + '/-', R, 253.8, fB, 12, NOIR, { d: true });

  // tableau
  const n = Math.max(1, x.lignes.length), pas = Math.min(23, Math.max(14.5, 118 / n));
  trait(L, 309.5, R, 1.6);
  [['NO.', 106.6], ['DESCRIPTION', 134.6], ['PRIX UNITAIRE', 287.8], ['QTE', 368.2], ['UNITE', 408.1]].forEach(([t, xx]) => tx(t, xx, 324, fB, 6.2));
  tx('TOTAL', R, 324, fB, 6.2, NOIR, { d: true });
  trait(L, 333.5, R, .9);
  let y = 333.5;
  x.lignes.forEach((l, i) => {
    const mil = y + pas / 2;
    tx(String(i + 1).padStart(2, '0'), 109.4, mil + 2, fR, 6);
    tx(l.designation, 134.6, mil - (l.description ? .7 : -2), fB, 6, NOIR, { max: 148 });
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
  tx('Virement bancaire :', L, yB + 39.7, fB, 6);
  const K = C.rib || {}, B = { titulaire: K.titulaire || '', banque: [K.banque, K.agence].filter(Boolean).join(' - '),
    rib: [K.codeBanque, K.guichet, K.compte, K.cle].filter(Boolean).join('  '), iban: String(K.iban || '').replace(/ /g, '  ') };
  [['Titulaire :  ', B.titulaire], ['Banque :  ', B.banque], ['RIB :', B.rib, 126], ['IBAN :', B.iban, 126]].forEach(([k, v, x2], i) => {
    const w = tx(k, 98, yB + 46.6 + i * 6.9, fB, 6); tx(v, x2 || 98 + w, yB + 46.6 + i * 6.9, fR, 6); });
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
