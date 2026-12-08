'use strict';
/* =====================================================================
   Reçus de paiement (v1.17, 03/12/2026)
   - « Marquer payé » : référence de la transaction (collée ou lue dans le SMS collé),
     puis reçu PDF créé tout seul, rangé dans les documents du client (lié à l'échéance payée).
   - Mise en page validée par Hermann : maquette/recu.html (v6) redessinée ici avec pdf-lib.
   - QR : ?verif=<code> ouvre la page de vérification (rpc verifier_recu, sans connexion).
   Bibliothèques (licence MIT), chargées seulement à la création d'un reçu :
   lib_pdf-lib.min.js (pdf-lib 1.17.1), lib_fontkit.min.js (@pdf-lib/fontkit 1.1.1), lib_qrcode.js (qrcode-generator 1.4.4).
   Polices : Montserrat (licence OFL) Regular / Medium / SemiBold, à la racine (l'APK ne lit pas les sous-dossiers).
   ===================================================================== */

const RECU_SITE = 'https://smarttribu.github.io/smart-tribu-projets/';
// 1.18.2 : l'APK ne contient plus les bibliothèques, polices et cachet des reçus (APK allégé, moins suspect pour Play Protect) :
// dans l'APK on les lit sur le site, ailleurs (site, PC) à côté de l'appli
const RECU_RES = '';   // 1.18.3 : ressources remises dans l'APK (à la demande d'Hermann)
const lienVerif = code => RECU_SITE + '?verif=' + encodeURIComponent(code);

/* ---------- chargement paresseux des bibliothèques ---------- */
const scriptCharge = {};
function chargerScript(src){
  return scriptCharge[src] || (scriptCharge[src] = new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => { delete scriptCharge[src]; ko(new Error('Chargement impossible : ' + src)); };
    document.head.appendChild(s);
  }));
}
let RESS = null;     // polices et images, lues une fois
async function ressourcesRecu(){
  await Promise.all(['lib_pdf-lib.min.js', 'lib_fontkit.min.js', 'lib_qrcode.js'].map(f => chargerScript(RECU_RES + f)));
  if (!RESS){
    const octets = async f => { const r = await fetch(RECU_RES + f).catch(() => { throw new Error('Connexion nécessaire pour créer le reçu.'); }); if (!r.ok) throw new Error(f + ' introuvable'); return new Uint8Array(await r.arrayBuffer()); };
    const [reg, med, semi, cachet] = await Promise.all(['Montserrat-Regular.ttf', 'Montserrat-Medium.ttf', 'Montserrat-SemiBold.ttf', 'cachet_hc.png'].map(octets));
    const lettres = Uint8Array.from(atob(LOGO.split(',')[1]), c => c.charCodeAt(0));
    RESS = { reg, med, semi, cachet, lettres };
  }
  return RESS;
}

/* ---------- textes ---------- */
const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const dateLongue = s => { if (!s) return ''; const [a, m, j] = String(s).slice(0, 10).split('-'); return `${j} ${MOIS[+m - 1]} ${a}`; };
const dateCourte = s => { if (!s) return ''; const [a, m, j] = String(s).slice(0, 10).split('-'); return `${j}/${m}/${a}`; };
const nombre = n => Math.round(+n || 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ');
// téléphone lisible : Cameroun (+237 6XX XX XX XX), France (+33 6 XX XX XX XX), sinon tel quel
const telRecu = t => { const d = chiffres(t); if (d.length === 11 && d.startsWith('33')) return `+33 ${d[2]} ${d.slice(3,5)} ${d.slice(5,7)} ${d.slice(7,9)} ${d.slice(9)}`; return telAff(d); };

/* ---------- lecture d'un SMS Orange Money / MTN MoMo collé ---------- */
function lireSms(t){
  t = String(t || '');
  const r = {};
  const ref = t.match(/(?:id\s*(?:de\s*la\s*|de\s*)?transaction|transaction\s*id|trans\.?\s*id|txn\s*id|r[ée]f(?:[ée]rence)?(?:\s*transaction)?|financial\s*transaction\s*id)\s*[:.#]?\s*([A-Za-z0-9][A-Za-z0-9.\-\/]{4,})/i);
  if (ref) r.ref = ref[1].replace(/[.\-\/]+$/, '');
  const recu = t.match(/(?:re[çc]u|recu|received|transfert\s+de|d[ée]p[oô]t\s+de|paiement\s+de)[^0-9]{0,40}?(\d[\d\s.,]*\d|\d)\s*(?:fcfa|xaf|f\b|cfa)/i)
            || t.match(/(\d[\d\s.,]*\d|\d)\s*(?:fcfa|xaf|cfa)/i);
  if (recu) r.montant = +recu[1].replace(/[\s.](?=\d{3}\b)/g, '').replace(/[\s]/g, '').replace(',', '.') || 0;
  const d = t.match(/\b(\d{2})[\/.\-](\d{2})[\/.\-](\d{2}|\d{4})\b/);
  if (d){ const a = d[3].length === 2 ? '20' + d[3] : d[3]; if (+d[2] >= 1 && +d[2] <= 12 && +d[1] >= 1 && +d[1] <= 31) r.date = `${a}-${d[2]}-${d[1]}`; }
  return r;
}

/* ---------- le PDF ---------- */
async function pdfRecu(x){
  const R = await ressourcesRecu();
  const { PDFDocument, rgb, degrees } = PDFLib;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const FAC = x.type === 'facture';
  doc.setTitle((FAC ? 'Facture ' : 'Reçu ') + x.numero); doc.setAuthor('Hermann Churcky – Smart Tribu'); doc.setCreator('Smart Tribu Projets');
  const [fR, fM, fS] = await Promise.all([R.reg, R.med, R.semi].map(b => doc.embedFont(b, { subset: true })));
  const imgCachet = await doc.embedPng(R.cachet), imgLettres = await doc.embedPng(R.lettres);
  const W = 595.28, H = 841.89, k = 72 / 25.4;
  const pg = doc.addPage([W, H]);
  const hex = h => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const ST = hex('#073640'), CREME = hex('#ffffc3'), TURQ = hex('#2dd4bf'), FOND = hex('#f6f5e6'), GRIS = hex('#5d6b6e'),
        ENCRE = hex('#1d2a2d'), FILET = hex('#cfd6d4'), PALE = hex('#9aa6a8'), BLANC = rgb(1, 1, 1);
  // coordonnées en mm depuis le haut à gauche, comme la maquette
  const rect = (x0, y0, w, h, color) => pg.drawRectangle({ x: x0 * k, y: H - (y0 + h) * k, width: w * k, height: h * k, color });
  const ligne = (x1, y1, x2, y2, color, ep = .6) => pg.drawLine({ start: { x: x1 * k, y: H - y1 * k }, end: { x: x2 * k, y: H - y2 * k }, thickness: ep, color });
  const larg = (t, f, s) => f.widthOfTextAtSize(t, s) / k;
  const texte = (t, x0, yb, f, s, color, o = {}) => {
    t = String(t); let xx = x0;
    if (o.max) while (t.length > 3 && larg(t, f, s) > o.max) t = t.slice(0, -2).trimEnd() + '…';
    if (o.droite) xx = x0 - larg(t, f, s); else if (o.centre) xx = x0 - larg(t, f, s) / 2;
    pg.drawText(t, { x: xx * k, y: H - yb * k, size: s, font: f, color });
    return larg(t, f, s);
  };
  const couper = (t, f, s, max) => { const mots = String(t).split(/\s+/), l = []; let c = '';
    for (const m of mots){ const e = c ? c + ' ' + m : m; if (c && larg(e, f, s) > max){ l.push(c); c = m; } else c = e; } if (c) l.push(c); return l; };

  rect(0, 0, 210, 297.1, FOND);

  // bloc sombre + QR
  rect(20.6, 39, 65.5, 89, ST);
  let y = 72.5; const bx = 30.1, bw = 46.5, s1 = 8.6, lh = 4.55;
  const bloc = (lab, val) => { texte(lab, bx, y, fS, s1, CREME, { max: bw }); y += lh; for (const l of couper(val, fR, s1, bw)){ texte(l, bx, y, fR, s1, CREME); y += lh; } y += 4.4 - 1; };
  bloc('Date :', dateLongue(x.emis));
  bloc(`Échéance ${x.rang} sur ${x.nb}${x.prevue ? ', prévue le :' : ''}`, x.prevue ? dateLongue(x.prevue) : 'date non fixée');
  ligne(bx, y + .3, bx + 6.5, y + .3, TURQ, .8); y += 7;
  texte(FAC ? 'Facturé à' : 'Reçu de', bx, y, fS, s1, CREME); y += lh;
  for (const l of couper(x.client || '—', fR, s1, bw).slice(0, 2)){ texte(l, bx, y, fR, s1, CREME); y += lh; }
  y += 2.4;
  if (x.tel){ texte(x.tel, bx, y, fR, s1, CREME); y += lh; }
  for (const l of couper([x.projet, x.lieu].filter(Boolean).join(' · '), fR, s1, bw).slice(0, 2)){ texte(l, bx, y, fR, s1, CREME); y += lh; }

  rect(39, 20.6, 29, 29, BLANC);
  const qr = qrcode(0, 'M'); qr.addData(FAC ? RECU_SITE : lienVerif(x.code)); qr.make();
  const nq = qr.getModuleCount(), cote = 23.8 / nq;
  for (let r = 0; r < nq; r++) for (let c = 0; c < nq; c++) if (qr.isDark(r, c)) rect(41.6 + c * cote, 23.2 + r * cote, cote + .02, cote + .02, ST);

  // logo seul, détouré, en haut à droite
  const lx = 174.1, ly = 20.6, lt = 15, ep = lt * .0556;
  pg.drawRectangle({ x: (lx + ep / 2) * k, y: H - (ly + lt - ep / 2) * k, width: (lt - ep) * k, height: (lt - ep) * k, borderColor: ST, borderWidth: ep * k });
  pg.drawImage(imgLettres, { x: (lx + lt * .0556) * k, y: H - (ly + lt * .9446) * k, width: lt * .889 * k, height: lt * .889 * k });

  // titre (graisse renforcée : deux passages décalés)
  const TT = FAC ? 'FACTURE' : 'REÇU', TS = FAC ? 41 : 62;
  texte(TT, 100, 62.3, fS, TS, ST); texte(TT, 100.18, 62.3, fS, TS, ST);
  texte(FAC ? 'Appel de fonds des honoraires' : 'Justificatif de paiement des honoraires', 101, 73.2, fR, 8.8, GRIS);

  // encadré : n° et montant reçu
  rect(101, 80, 76, 23, BLANC);
  ligne(139, 85, 139, 98, FILET);
  texte(FAC ? 'Facture n° :' : 'Reçu n° :', 120, 88.6, fR, 8.6, GRIS, { centre: true });
  texte(x.numero, 120, 94.4, fM, 9.4, ENCRE, { centre: true });
  texte(FAC ? 'Montant à payer :' : 'Montant reçu :', 158, 88.6, fR, 8.6, GRIS, { centre: true });
  const mt = nombre(x.montant), wm = larg(mt, fS, 15), wf = larg(' FCFA', fM, 7.5);
  texte(mt, 158 - (wm + wf) / 2, 96, fS, 15, ST); texte(' FCFA', 158 - (wm + wf) / 2 + wm, 96, fM, 7.5, ST);

  // mode de paiement
  texte('Mode de', 101, 114.4, fS, 8.6, ST); texte('paiement', 101, 118.5, fS, 8.6, ST);
  ligne(101, 121.4, 107, 121.4, TURQ, 1.4);
  const lp = FAC ? [x.prevue ? 'À régler avant le ' + dateCourte(x.prevue) : 'Date à convenir avec l’architecte',
      C.numeroOrangeMoney && 'Orange Money : ' + telRecu(C.numeroOrangeMoney), C.numeroMomo && 'MTN MoMo : ' + telRecu(C.numeroMomo),
      C.rib && 'Virement bancaire : RIB dans votre espace'].filter(Boolean) : [x.mode || 'Paiement', x.reference ? 'Réf. ' + x.reference : (/esp[eè]ces/i.test(x.mode) ? 'Remis en main propre' : ''), 'Payé le ' + dateCourte(x.paye_le)].filter(Boolean);
  lp.forEach((t, i) => texte(t, 128, 114.4 + i * 4.1, fR, 8.6, GRIS, { max: 61 }));

  // tableau de l'échéancier
  rect(20.6, 138, 168.5, 15, ST);
  const cX = [30.6, 94.6, 112.6], cM = 177.1;
  texte('Échéance', cX[0], 146.9, fS, 8.6, CREME); texte('Part', cX[1], 146.9, fS, 8.6, CREME);
  texte('Statut', cX[2], 146.9, fS, 8.6, CREME); texte('Montant', cM, 146.9, fS, 8.6, CREME, { droite: true });
  rect(20.6, 153, 168.5, 91, BLANC);
  const n = x.lignes.length, pas = Math.min(6.8, 49 / Math.max(n, 1)), sz = n > 9 ? 7.4 : 8.6, T = x.total || 1;
  x.lignes.forEach((e, i) => {
    const yb = 164.2 + i * pas, ici = e.ici, c = ici ? ST : e.paye ? ST : PALE, f = ici ? fS : fR;
    if (ici) pg.drawCircle({ x: 26.6 * k, y: H - (yb - 1) * k, size: .8 * k, color: TURQ });
    texte(e.lib, cX[0], yb, f, sz, c, { max: 61 });
    texte(Math.round(e.montant / T * 100) + ' %', cX[1], yb, f, sz, c);
    texte(e.paye ? 'Payé le ' + dateCourte(e.paye) : 'À régler', cX[2], yb, f, sz, c, { max: 33 });
    texte(nombre(e.montant), cM, yb, f, sz, c, { droite: true });
  });
  ligne(148.1, 161, 148.1, 209, FILET);
  ligne(30.6, 213, 179.1, 213, FILET);
  ligne(148.1, 217.5, 148.1, 237.5, FILET);
  [['Total des honoraires', x.total, ENCRE, 8.6], ['Réglé à ce jour', x.regle, ENCRE, 8.6], ['Reste à payer', x.total - x.regle, ST, 10]].forEach(([l, v, c, s], i) => {
    const yb = 222.2 + i * 6.4;
    texte(l, 30.6, yb, fS, 8.6, c); texte(':', 80.6, yb, fS, 8.6, c); texte(nombre(v) + ' FCFA', cM, yb, fS, s, c, { droite: true });
  });

  // pied : remerciement + contacts (gauche), cachet et signature (droite)
  texte(FAC ? 'Merci de régler cette facture avant la date indiquée.' : 'Merci pour votre confiance.', 20.6, 253, fR, 8.6, GRIS);
  texte(FAC ? 'Scannez le code pour ouvrir votre espace projet et payer.' : 'Scannez le code pour vérifier l’authenticité de ce reçu.', 20.6, 257.6, fR, 8.6, GRIS);
  const A = x.archi || {};
  const icone = (x0, y0, chemin) => { rect(x0, y0, 5.6, 5.6, ST);
    pg.drawSvgPath(chemin, { x: (x0 + 1.1) * k, y: H - (y0 + 1.1) * k, scale: 3.4 * k / 24, borderColor: CREME, borderWidth: .75, borderLineCap: 1 }); };
  const contact = (x0, y0, chemin, t1, t2) => { icone(x0, y0, chemin); texte(t1, x0 + 9, y0 + 2.4, fM, 8.6, ENCRE); texte(t2, x0 + 9, y0 + 5.6, fR, 8.6, GRIS); };
  const TEL = 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
        MAIL = 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 7l9 6 9-6',
        LIEU = 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM14.4 9.5a2.4 2.4 0 1 1-4.8 0a2.4 2.4 0 1 1 4.8 0';
  contact(20.6, 263, TEL, 'Téléphone / WhatsApp', A.tel || '');
  contact(20.6 + 9 + Math.max(larg('Téléphone / WhatsApp', fM, 8.6), larg(A.tel || '', fR, 8.6)) + 7, 263, MAIL, 'E-mail', A.email || '');
  const [ville, ...pays] = String(A.adresse || 'Douala').split(/,\s*/);
  contact(20.6, 272.4, LIEU, A.adresse || 'Douala', pays.length ? 'Cameroun' : 'Cameroun');
  // « CACHET ET SIGNATURE » en capitales espacées
  const lab = 'CACHET ET SIGNATURE', esp = .55; let wl = 0; for (const ch of lab) wl += larg(ch, fM, 7) + esp; wl -= esp;
  let xl = 158.6 - wl / 2; for (const ch of lab){ texte(ch, xl, 251.6, fM, 7, GRIS); xl += larg(ch, fM, 7) + esp; }
  const cw = 48, ch = cw * imgCachet.height / imgCachet.width;
  pg.drawImage(imgCachet, { x: (158.6 - cw / 2) * k, y: H - (254 + ch) * k, width: cw * k, height: ch * k, rotate: degrees(4) });
  return doc.save();
}

/* ---------- données du reçu à partir du projet ---------- */
function donneesRecu(p, e, r){
  const lignes = p.echeances.map(x => ({ lib: x.lib, montant: x.montant, paye: x.paye, ici: x.id === e.id }));
  return { numero: r.numero, code: r.code, emis: (dl => new Date(dl - dl.getTimezoneOffset() * 6e4).toISOString().slice(0, 10))(new Date(r.cree_le || Date.now())),   // date locale (Douala), pas UTC
    montant: e.montant, paye_le: e.paye, mode: e.mode, reference: e.reference || '', prevue: e.date || '',
    rang: p.echeances.findIndex(x => x.id === e.id) + 1, nb: p.echeances.length,
    client: p.client.nom || '', tel: telRecu(p.client.tel), projet: p.nom, lieu: p.lieu,
    lignes, total: tot(p), regle: paye(p), archi: Object.assign({}, C.architecte, { tel: telRecu((C.architecte || {}).tel) }) };
}

/* ---------- chargement des reçus (après le SQL recus.sql ; sinon S.recusOk = false et rien ne change) ---------- */
async function chargerRecus(){
  try {
    const [rc, refs] = await Promise.all([
      req('/rest/v1/recus?select=id,echeance_id,numero,code,document_id,annule_le,cree_le&order=cree_le'),
      req('/rest/v1/echeances?select=id,reference')]);
    S.recusOk = true;
    const ref = {}; refs.forEach(x => ref[x.id] = x.reference || '');
    for (const p of S.projets) for (const e of p.echeances){
      e.reference = ref[e.id] || '';
      e.recu = rc.filter(x => x.echeance_id === e.id && !x.annule_le).pop() || null;
    }
  } catch(err){ S.recusOk = false; }
}

/* ---------- créer (ou refaire) le reçu d'une échéance payée ---------- */
const RECUS_DEMO = () => LS.get('st_demo_recus') || {};
async function faireRecu(id, refaire){
  const p0 = S.projets.find(p => p.echeances.some(x => x.id === id)); if (!p0) return;
  let e = p0.echeances.find(x => x.id === id); if (!e || !e.paye) return;
  try {
    attente(true);
    if (DEMO){
      const st = RECUS_DEMO();
      let r = e.recu;
      if (!r || refaire === 'nouveau'){
        const an = new Date().getFullYear(), n = Object.values(st).filter(x => x.numero.startsWith('R-' + an)).length + 1;
        r = { id: 'r' + Date.now(), numero: `R-${an}-${String(n).padStart(4, '0')}`, code: mdpProvisoire() + mdpProvisoire().slice(0, 4), cree_le: new Date().toISOString() };
      }
      const octets = await pdfRecu(donneesRecu(p0, e, r));
      const url = URL.createObjectURL(new Blob([octets], { type: 'application/pdf' }));
      p0.docs = p0.docs.filter(d => !(e.recu && d.id === e.recu.document_id));
      const did = 'drecu' + Date.now();
      p0.docs.push({ id: did, t: 'Reçu ' + r.numero + ' · ' + e.lib, e: e.id, taille: taille(octets.length), le: new Date().toISOString(), serie: did, v: 1, av: false, ch: '', val: null, blob: url });
      r.document_id = did; e.recu = r;
      st[r.code] = { numero: r.numero, montant: e.montant, paye_le: e.paye, mode: e.mode, client: p0.client.nom, projet: p0.nom, emis_le: r.cree_le, annule: false };
      LS.set('st_demo_recus', st); LS.set('st_demo', S.projets);
      attente(false); render();
      toast('Reçu ' + r.numero + ' créé (démo)');
      if (window.lirePdf) lirePdf(url, 'Reçu ' + r.numero, url);
      return;
    }
    const r = await req('/rest/v1/rpc/creer_recu', { method:'POST', body: { p_echeance: id } });
    const octets = await pdfRecu(donneesRecu(p0, e, r));
    const f = new File([octets], 'Recu_' + r.numero + '.pdf', { type: 'application/pdf' });
    const ancien = r.document_id && p0.docs.find(d => d.id === r.document_id);
    const chemin = await envoyerPdf(p0, f);
    const [d] = await req('/rest/v1/documents', { method:'POST', headers: { Prefer: 'return=representation' },
      body: { projet_id: p0.id, echeance_id: id, chemin, taille: octets.length, titre: 'Reçu ' + r.numero + ' · ' + e.lib, version: 1, a_valider: false, changements: '' } });
    await patch('recus', r.id, { document_id: d.id });
    if (ancien){ try { await effacerPdfs([ancien.chemin]); await req('/rest/v1/documents?id=eq.' + ancien.id, { method:'DELETE' }); } catch(x){ console.warn(x); } }
    await charger(); render();
    toast('Reçu ' + r.numero + ' créé et envoyé dans l’espace du client');
  } catch(err){ console.error(err); toast('Reçu non créé : ' + (err.message || err)); }
  finally { attente(false); }
}

/* ---------- menu « Reçu » d'une échéance payée ---------- */
function menuRecu(id){
  const p = S.projets.find(x => x.echeances.some(y => y.id === id)), e = trouverEch(id);
  if (!DEMO && !S.recusOk){ toast('Les reçus seront disponibles après l’installation de recus.sql.'); return; }
  const r = e.recu, d = r && p.docs.find(x => x.id === r.document_id);
  if (!r || !d){ faireRecu(id); return; }
  const msg = `Bonjour ${p.client.nom || ''}, votre reçu ${r.numero} (${F(e.montant)}) pour « ${e.lib} » est disponible dans votre espace Smart Tribu Projets : ${RECU_SITE}\nVérification du reçu : ${lienVerif(r.code)}`;
  fenetre('Reçu ' + esc(r.numero), `<p style="font-size:14px;line-height:1.5">« ${esc(e.lib)} » – <b>${F(e.montant)}</b><br><span class="dim">Payé le ${D(e.paye)}${e.mode ? ' · ' + esc(e.mode) : ''}${e.reference ? ' · réf. ' + esc(e.reference) : ''}</span></p>`, [
    { t: 'Ouvrir le reçu', f: () => lireDocArchi(d.id) },
    { t: 'Envoyer sur WhatsApp', c: 'ghost', f: () => ouvrirLien(waLien(p.client.tel, msg)) },
    { t: 'Refaire le reçu', c: 'ghost', f: () => faireRecu(id, true) },
    { t: 'Fermer', c: 'ghost' }]);
}

/* ---------- fenêtre « Marquer payé » : date, référence (ou SMS collé), mode ---------- */
function amChoisirMode(id){
  const e = trouverEch(id), modes = ['Orange Money', 'MTN MoMo', 'Virement', 'Espèces', 'Chèque'];
  const avecRef = DEMO || S.recusOk;
  fenetre('Marquer payé', `<p style="font-size:14px;line-height:1.5">« ${esc(e.lib)} » – <b>${F(e.montant)}</b></p>
    <label class="dim" style="display:block;margin:10px 0 6px">Date du paiement</label><input type="date" id="am-date" value="${aujourdhui()}" max="${aujourdhui()}" style="width:100%">
    ${avecRef ? `<label class="dim" style="display:block;margin:12px 0 6px">Référence de la transaction (facultatif)</label>
    <input id="am-ref" placeholder="Ex. : CI261104.1532.A08741" style="width:100%" autocomplete="off">
    <textarea id="am-sms" rows="2" placeholder="… ou collez ici le SMS de confirmation Orange Money / MoMo" style="width:100%;margin-top:6px"></textarea>
    <div id="am-sms-info" class="dim" style="font-size:12.5px;margin-top:4px"></div>` : ''}
    <p class="dim" style="margin-top:12px">Comment le client a-t-il payé ?${avecRef ? ' Le reçu est créé tout de suite.' : ''}</p>`,
    modes.map(m2 => ({ t: m2, c: m2 === 'Orange Money' ? '' : 'ghost',
      f: () => marquer(id, m2, ($('#am-date') || {}).value || aujourdhui(), ($('#am-ref') || {}).value || '') })).concat([{ t: 'Annuler', c: 'ghost' }]));
  const sms = $('#am-sms');
  if (sms) sms.oninput = () => {
    const r = lireSms(sms.value), info = [];
    if (r.ref) $('#am-ref').value = r.ref;
    if (r.date && r.date <= aujourdhui()) $('#am-date').value = r.date;
    if (r.ref) info.push('Référence trouvée : <b>' + esc(r.ref) + '</b>');
    if (r.montant) info.push(r.montant === e.montant ? PI('coche') + ' Montant ' + F(r.montant) + ' conforme' : '<span style="color:#f5b041">' + PI('alerte') + ' Le SMS indique ' + F(r.montant) + ', l’échéance est de ' + F(e.montant) + '</span>');
    if (sms.value.trim() && !r.ref) info.push('Référence non trouvée : saisissez-la à la main');
    $('#am-sms-info').innerHTML = info.join('<br>');
  };
}

/* ---------- page de vérification (QR du reçu) ---------- */
async function ecranVerif(code){
  const app = $('#app');
  const cadre = corps => `<div class="verif"><div class="verif-carte"><div class="verif-logo">${typeof tuile === 'function' ? tuile(64) : ''}</div>${corps}
    <p class="verif-pied">Smart Tribu · Hermann Churcky, architecte designer · Douala</p></div></div>`;
  app.innerHTML = cadre('<p class="dim">Vérification du reçu…</p>');
  let r = null;
  try {
    r = DEMO ? (RECUS_DEMO()[code] || null) : await req('/rest/v1/rpc/verifier_recu', { method:'POST', auth:false, body: { p_code: code } });
  } catch(err){ app.innerHTML = cadre(`<h2 class="verif-titre ko">Vérification impossible</h2><p class="dim">${esc(err.message || 'Connexion indisponible')}. Réessayez plus tard.</p>`); return; }
  if (!r){ app.innerHTML = cadre('<div class="verif-ico ko">' + PIC('croix') + '</div><h2 class="verif-titre ko">Reçu introuvable</h2><p class="dim">Ce code ne correspond à aucun reçu émis par Smart Tribu. Le document présenté n’est pas authentique.</p>'); return; }
  const lignes = [['Reçu n°', r.numero], ['Montant', nombre(r.montant) + ' FCFA'], ['Reçu de', r.client], ['Projet', r.projet], ['Payé le', dateLongue(r.paye_le)], ['Mode', r.mode], ['Émis le', dateLongue(String(r.emis_le).slice(0, 10))]]
    .filter(l => l[1]).map(([a, b]) => `<div class="verif-l"><span>${a}</span><b>${esc(b)}</b></div>`).join('');
  app.innerHTML = cadre(r.annule
    ? `<div class="verif-ico ann">!</div><h2 class="verif-titre ann">Reçu annulé</h2><p class="dim">Ce reçu a bien été émis par Smart Tribu, mais le paiement a été annulé ensuite. Il n’est plus valable.</p>${lignes}`
    : `<div class="verif-ico ok">${PIC('coche')}</div><h2 class="verif-titre ok">Reçu authentique</h2><p class="dim">Ce reçu a bien été émis par Smart Tribu.</p>${lignes}`);
}

/* 1.18 : l'architecte voit tous ses reçus (page Encaissements) */
function blocRecusArchi(){
  if (!DEMO && !S.recusOk) return '';
  const l = []; S.projets.forEach(p => p.echeances.forEach(e => { if (e.paye && e.recu) l.push({ p, e }); }));
  l.sort((a, b) => String(b.e.recu.numero).localeCompare(String(a.e.recu.numero)));
  const sans = []; S.projets.forEach(p => p.echeances.forEach(e => { if (e.paye && !e.recu) sans.push({ p, e }); }));
  return `<div class="card" id="recus-archi"><h3>Reçus émis <small>${l.length} reçu${l.length > 1 ? 's' : ''} · ${F(l.reduce((a, x) => a + x.e.montant, 0))}</small></h3>
    ${l.map(({ p, e }) => `<div class="ligne" onclick="menuRecu('${e.id}')"><span class="icone">${I.pdf}</span><div class="grow"><div class="titre">${esc(e.recu.numero)} · ${esc(p.client.nom)}</div>
      <div class="dim">${esc(p.nom)} · ${esc(e.lib)} · payé le ${D(e.paye)}${e.mode ? ' · ' + esc(e.mode) : ''}</div></div><span class="montant" style="font-weight:700;color:#99f6e4">${F(e.montant)}</span></div>`).join('') || '<p class="dim">Aucun reçu pour le moment.</p>'}
    ${sans.length ? `<p class="dim" style="margin-top:10px">${sans.length} paiement${sans.length > 1 ? 's' : ''} sans reçu : <button class="lien" onclick="menuRecu('${sans[0].e.id}')">créer le reçu de « ${esc(sans[0].e.lib)} » (${esc(sans[0].p.client.nom)})</button></p>` : ''}</div>`;
}

