/* =====================================================================
   1.18.5 : PIÈCES DU CLIENT – plan cadastral, plan de l'existant, titre foncier, autre (PDF ou photo)
   Dossier Supabase privé « pieces » + table pieces_client (supabase/v1185.sql). L'architecte est prévenu.
   ===================================================================== */
const PIECES_T = [
  { k: 'cadastral', n: 'Plan cadastral', s: 'Extrait du cadastre, plan de situation' },
  { k: 'existant', n: 'Plan de l’existant', s: 'Relevé ou plans du bâtiment actuel' },
  { k: 'titre_foncier', n: 'Titre foncier', s: 'Titre foncier, certificat de propriété, acte de vente' },
  { k: 'autre', n: 'Autre pièce', s: 'Permis, photos du terrain, devis…' }];
const PIECES_MAX = 3 * 1048576;   // 3 Mo par document (demande d'Hermann) ; les photos trop lourdes sont réduites
const PIECES_TYPES = /^(application\/pdf|image\/(jpeg|png|webp|heic))$/;

async function chargerPieces(){
  if (DEMO){ S.pieces = S.pieces || []; S.piecesOk = true; return; }
  try { S.pieces = await req('/rest/v1/pieces_client?select=*&order=cree_le'); S.piecesOk = true; }
  catch(e){ S.pieces = []; S.piecesOk = false; }
}
const piecesDe = p => { if (DEMO && !S.pieces) S.pieces = []; return (S.pieces || []).filter(x => x.projet_id === p.id); };
async function reduirePhoto(f){
  try {
    const img = await createImageBitmap(f);
    for (const [cote, q] of [[2600, .85], [2200, .8], [1800, .75], [1400, .7]]){
      const k = Math.min(1, cote / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
      if (b && b.size <= PIECES_MAX) return new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    }
  } catch(e){ console.warn('réduction photo', e); }
  return f;
}
const tailleP = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko';

async function importerPiece(inp, type){
  const p = P(), fichiers = [...inp.files]; inp.value = '';
  if (!p || !fichiers.length) return;
  if (DEMO && !S.pieces) S.pieces = [];
  const mauvais = fichiers.find(f => !PIECES_TYPES.test(f.type || ''));
  if (mauvais){ toast('« ' + mauvais.name + ' » : seuls les PDF et les photos (JPG, PNG) sont acceptés.'); return; }
  const gros = fichiers.find(f => f.size > PIECES_MAX && /pdf/.test(f.type));
  if (gros){ toast('« ' + gros.name + ' » fait ' + tailleP(gros.size) + ' : 3 Mo au plus. Compressez le PDF ou envoyez une photo.'); return; }
  try {
    attente(true);
    let envoyees = 0;
    for (let f of fichiers){
      if (f.size > PIECES_MAX) f = await reduirePhoto(f);
      if (f.size > PIECES_MAX){ toast('« ' + f.name + ' » reste trop lourde (3 Mo au plus).'); continue; }
      const nom = f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').slice(-80);
      if (DEMO){
        S.pieces.push({ id: 'pc' + Date.now() + Math.random(), projet_id: p.id, type, nom: f.name, chemin: '', taille: f.size, mime: f.type, cree_le: new Date().toISOString(), blob: URL.createObjectURL(f) });
        envoyees++;
        continue;
      }
      const chemin = `${p.id}/${Date.now()}_${nom}`;
      await req('/storage/v1/object/pieces/' + chemin, { method:'POST', body: f, headers: { 'Content-Type': f.type, 'x-upsert': 'false' } });
      await req('/rest/v1/pieces_client', { method:'POST', body: { projet_id: p.id, type, nom: f.name, chemin, taille: f.size, mime: f.type } });
      envoyees++;
    }
    if (!DEMO) await chargerPieces();
    attente(false); render();
    if (envoyees) toast(envoyees < fichiers.length ? envoyees + ' sur ' + fichiers.length + ' envoyées (limite de 3 Mo).' : envoyees > 1 ? envoyees + ' pièces envoyées à votre architecte' : 'Pièce envoyée à votre architecte');
  } catch(err){ attente(false); console.error(err); toast('Envoi impossible : ' + (err.message || err)); }
}
async function ouvrirPiece(id){
  const x = (S.pieces || []).find(y => y.id === id); if (!x) return;
  try {
    let url = x.blob;
    if (!url){
      attente(true);
      const r = await req('/storage/v1/object/sign/pieces/' + x.chemin, { method:'POST', body: { expiresIn: 600 } });
      url = BASE + '/storage/v1' + (r.signedURL || r.signedUrl);
      attente(false);
    }
    if (/pdf/.test(x.mime) && window.lirePdf) lirePdf(url, x.nom, url); else ouvrirLien(url);
  } catch(err){ attente(false); toast('Ouverture impossible : ' + (err.message || err)); }
}
function supprimerPiece(id){
  const x = (S.pieces || []).find(y => y.id === id); if (!x) return;
  fenetre('Retirer cette pièce ?', `<p style="font-size:14px">« ${esc(x.nom)} » sera supprimée${S.role === 'architecte' && !DEMO ? '' : ' de votre espace et de celui de votre architecte'}.</p>`, [
    { t: 'Retirer', f: async () => {
      try { attente(true);
        if (!DEMO){ await req('/storage/v1/object/pieces', { method:'DELETE', body: { prefixes: [x.chemin] } }); await req('/rest/v1/pieces_client?id=eq.' + x.id, { method:'DELETE' }); }
        S.pieces = S.pieces.filter(y => y.id !== id); attente(false); render(); toast('Pièce retirée'); }
      catch(err){ attente(false); toast('Suppression impossible : ' + (err.message || err)); } } },
    { t: 'Annuler', c: 'ghost' }]);
}
const icPiece = x => /pdf/.test(x.mime) ? I.pdf : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>';
const lignePiece = (x, peutRetirer) => `<div class="pc-f" onclick="ouvrirPiece('${x.id}')"><span class="pc-fi">${icPiece(x)}</span><span class="grow"><b>${esc(x.nom)}</b><span class="dim">${tailleP(x.taille)} · ${D(String(x.cree_le).slice(0, 10))}</span></span>
  ${peutRetirer ? `<button class="fx-x" title="Retirer" onclick="event.stopPropagation();supprimerPiece('${x.id}')">×</button>` : ''}</div>`;

/* ---------- client : onglet Documents › Mes pièces ---------- */
function cvPieces(p){
  if (!DEMO && !S.piecesOk) return `<div class="card vide">L’envoi de pièces sera bientôt disponible.</div>`;
  const l = piecesDe(p);
  return `<p class="dim pc-intro">Envoyez à votre architecte les documents de votre terrain. PDF ou photo, 3 Mo au plus par document (les photos trop lourdes sont réduites automatiquement).</p>
    ${PIECES_T.map(t => { const f = l.filter(x => x.type === t.k);
      return `<div class="card pc-carte ${f.length ? 'ok' : ''}"><div class="pc-h"><span class="pc-et">${f.length ? I.ok : ''}</span><span class="grow"><b>${t.n}</b><span class="dim">${t.s}</span></span>
        <label class="bt ${f.length ? 'ghost' : ''} petit pc-bt">＋ ${f.length ? 'Ajouter' : 'Importer'}<input type="file" accept="application/pdf,image/*" multiple hidden onchange="importerPiece(this,'${t.k}')"></label></div>
        ${f.map(x => lignePiece(x, true)).join('')}</div>`; }).join('')}`;
}
const piecesManquantes = p => (DEMO || S.piecesOk) && !piecesDe(p).some(x => x.type !== 'autre');

/* ---------- architecte : onglet Documents du projet ---------- */
function blocPiecesArchi(p){
  if (!DEMO && !S.piecesOk) return '';
  const l = piecesDe(p);
  return `<div class="card"><h3>Pièces fournies par le client <small>${l.length}</small></h3>
    ${l.length ? PIECES_T.map(t => { const f = l.filter(x => x.type === t.k); return f.length ? `<div class="pc-groupe">${t.n}</div>${f.map(x => lignePiece(x, false)).join('')}` : ''; }).join('')
      : '<p class="dim">Le client n’a encore rien envoyé (plan cadastral, plan de l’existant, titre foncier…). Il le fait depuis Documents › Mes pièces.</p>'}
    ${l.length ? `<p class="dim" style="margin-top:6px">Manque : ${PIECES_T.slice(0, 3).filter(t => !l.some(x => x.type === t.k)).map(t => t.n.toLowerCase()).join(', ') || 'rien'}</p>` : ''}</div>`;
}
