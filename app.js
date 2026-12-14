{
// ---------- Données ----------
const KEY = 'macros.v1';
const MEALS = [['pdj','Petit-déjeuner'],['dej','Déjeuner'],['col','Collation'],['din','Dîner']];
const SHORTCUT = 'Macros Santé';
const OFF_FIELDS = 'code,product_name,product_name_fr,brands,nutriments,nutriscore_grade,serving_quantity,image_front_small_url';
const NS = {A:'#038141',B:'#85bb2f',C:'#e5a000',D:'#e67e22',E:'#e63e11'};

const blank = () => ({v:1, profile:{sex:'h', age:35, height:178, weight:75, deficit:300, goalP:0, goalF:30, setup:false}, days:{}, recent:[], custom:[]});
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
S = Object.assign(blank(), S); S.profile = Object.assign(blank().profile, S.profile);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Impossible d\'enregistrer sur cet appareil.'); } };

const pad = n => String(n).padStart(2,'0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => keyOf(new Date());
const parseKey = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d); };
const shift = (k, n) => { const d = parseKey(k); d.setDate(d.getDate()+n); return keyOf(d); };
const day = k => S.days[k] || (S.days[k] = {items:[], sync:null, manual:null});

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r = n => Math.round(n);
const r1 = n => Math.round(n*10)/10;
const num = v => { if (v == null) return NaN; const m = String(v).replace(/[\s  ]/g,'').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
const $ = id => document.getElementById(id);

// ---------- Calculs ----------
const P = () => S.profile;
const bmr = () => { const p = P(); return r(10*p.weight + 6.25*p.height - 5*p.age + (p.sex === 'f' ? -161 : 5)); };
const kcalPerStep = () => 0.0005 * P().weight;
const activity = k => {
  const d = day(k);
  if (d.manual != null) return {total: d.manual, watch: d.manual, phone: 0, phoneSteps: 0, src: 'manual'};
  if (!d.sync) return {total: 0, watch: 0, phone: 0, phoneSteps: 0, src: 'none'};
  const s = d.sync, phoneSteps = Math.max(0, (s.st||0) - (s.ws||0)), phone = r(phoneSteps * kcalPerStep());
  return {total: r((s.ae||0) + phone), watch: r(s.ae||0), phone, phoneSteps, src: 'sync'};
};
const burn = k => bmr() + activity(k).total;
const target = k => burn(k) - P().deficit;
const goals = k => {
  const t = target(k), p = P().goalP || r(1.8 * P().weight), l = r(t * 0.28 / 9);
  return {k: t, p, l, g: Math.max(0, r((t - p*4 - l*9) / 4)), f: P().goalF};
};
const itemN = it => { const o = {}; for (const m of ['k','p','g','l','f','su','se']) o[m] = (it.n[m]||0) * it.q / 100; return o; };
const sum = items => items.reduce((a, it) => { const n = itemN(it); for (const m in n) a[m] = (a[m]||0) + n[m]; return a; }, {k:0,p:0,g:0,l:0,f:0,su:0,se:0});

// ---------- Synchro depuis le Raccourci ----------
// Le Raccourci ouvre l'appli avec ?ae=<kcal actives montre>&ws=<pas montre>&st=<pas total>
{
  const q = new URLSearchParams(location.search || location.hash.replace(/^#\??/, ''));
  if (q.has('ae') || q.has('st')) {
    const k = q.get('d') && /^\d{4}-\d{2}-\d{2}$/.test(q.get('d')) ? q.get('d') : today();
    const ae = num(q.get('ae')), ws = num(q.get('ws')), st = num(q.get('st'));
    day(k).sync = {ae: isNaN(ae) ? 0 : ae, ws: isNaN(ws) ? 0 : ws, st: isNaN(st) ? 0 : st, at: Date.now()};
    day(k).manual = null;
    save();
    history.replaceState(null, '', location.pathname);
    setTimeout(() => toast(`Apple Santé synchronisé : ${r(activity(k).total)} kcal actives`), 300);
  }
}

// ---------- Interface ----------
let tab = 'jour', cur = today(), mealSel = defaultMeal(), qr = null;
function defaultMeal() { const h = new Date().getHours(); return h < 11 ? 'pdj' : h < 15 ? 'dej' : h < 18 ? 'col' : 'din'; }

const ICON = {
  jour:'<path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  add:'<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><path d="M8 9v6M11 9v6M14 9v6M17 9v6"/>',
  act:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  reg:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>'
};
const TABS = [['jour','Journal'],['add','Ajouter'],['act','Activité'],['reg','Profil']];

const ring = (v, max, col, sz, w, bg) => {
  const pc = max > 0 ? Math.min(100, v / max * 100) : 0, R = (sz - w) / 2;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" aria-hidden="true"><circle cx="${sz/2}" cy="${sz/2}" r="${R}" fill="none" stroke="${bg}" stroke-width="${w}"/><circle cx="${sz/2}" cy="${sz/2}" r="${R}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" pathLength="100" stroke-dasharray="${pc} 100"/></svg>`;
};
const ago = t => { const m = r((Date.now() - t) / 60000); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${r(m/60)} h` : `le ${new Date(t).toLocaleDateString('fr-FR')}`; };

const V = {};
V.jour = () => {
  const d = day(cur), t = sum(d.items), G = goals(cur), A = activity(cur), rest = G.k - t.k;
  const srcTxt = A.src === 'sync' ? `Montre ${A.watch} kcal + iPhone ${A.phone} kcal` : A.src === 'manual' ? `Activité saisie à la main : ${A.total} kcal` : 'Activité pas encore synchronisée';
  const srcBtn = A.src === 'sync' ? ago(d.sync.at) : (cur === today() ? 'Synchroniser' : '');
  const mk = [['Protéines','p','var(--p)'],['Glucides','g','var(--g)'],['Lipides','l','var(--l)'],['Fibres','f','var(--f)']];
  return `<section class="hero"><div class="row">
    <div class="ring">${ring(t.k, G.k, '#c4ee3a', 140, 14, '#2c2f35')}<b>${r(Math.abs(rest))}<span>${rest >= 0 ? 'kcal restantes' : 'kcal en trop'}</span></b></div>
    <div class="eq">
      <div>Métabolisme<strong>${bmr()}</strong></div>
      <div>Activité<strong>+ ${A.total}</strong></div>
      <div>Déficit visé<strong>− ${P().deficit}</strong></div>
      <hr><div>Objectif<strong>${G.k}</strong></div>
      <div>Mangé<strong>${r(t.k)}</strong></div>
    </div></div>
    <button class="src" data-act="${A.src === 'sync' || cur !== today() ? 'go-act' : 'run-sc'}"><i class="dot" style="background:${A.src === 'none' ? '#888' : '#c4ee3a'}"></i>${srcTxt}<b>${srcBtn}</b></button>
  </section>
  <section class="card"><div class="macros">${mk.map(([n,k,c]) => `<div><div class="mr">${ring(t[k], G[k], c, 62, 7, 'var(--line)')}<b>${r(t[k])}</b></div>${n}<small>/ ${G[k]} g</small></div>`).join('')}</div></section>
  ${MEALS.map(([id, n]) => { const its = d.items.filter(i => i.meal === id), x = sum(its); return `<section class="card">
    <div class="lbl"><h3>${n}</h3><span class="k">${r(x.k)} kcal</span></div>
    ${its.map(it => { const y = itemN(it); return `<button class="item" data-edit="${esc(it.id)}"><span>${esc(it.name)}<small>${r(it.q)} g · P ${r(y.p)} · G ${r(y.g)} · L ${r(y.l)} · F ${r1(y.f)}</small></span><span class="k">${r(y.k)}</span></button>`; }).join('')}
    <button class="add" data-meal="${id}">+ Ajouter</button></section>`; }).join('')}
  <p class="mut" style="text-align:center">Sucres ${r(t.su)} g · Sel ${r1(t.se)} g</p>`;
};

let addMode = 'scan', lastSearch = {q:'', res:null, busy:false, err:''};
V.add = () => {
  const chips = MEALS.map(([id, n]) => `<button data-msel="${id}" aria-pressed="${mealSel === id}">${n}</button>`).join('');
  const modes = [['scan','Scanner'],['search','Chercher'],['recent','Récents']].map(([k,n]) => `<button data-mode="${k}" aria-pressed="${addMode === k}">${n}</button>`).join('');
  let body = '';
  if (addMode === 'scan') body = `<div id="reader"></div><div class="camph" id="camph"><button class="btn" data-act="scan">Ouvrir la caméra</button></div>
    <p class="mut" id="scanmsg">Vise le code-barres. La fiche vient d'Open Food Facts.</p>
    <form id="codef" class="inrow"><input id="code" inputmode="numeric" autocomplete="off" placeholder="Ou tape le code (8 ou 13 chiffres)" aria-label="Code-barres"><button class="btn">OK</button></form>`;
  if (addMode === 'search') {
    const q = lastSearch.q.trim().toLowerCase();
    const gen = q ? GENERIC.filter(g => g[0].toLowerCase().includes(q)) : [];
    const cus = q ? S.custom.filter(c => c.name.toLowerCase().includes(q)) : S.custom;
    body = `<form id="srchf" class="inrow"><input id="srch" type="search" autocomplete="off" placeholder="Ex. skyr, pain complet, poulet" value="${esc(lastSearch.q)}" aria-label="Chercher un aliment"><button class="btn">Chercher</button></form>
    ${cus.length ? `<h3 style="margin:16px 0 4px">Mes aliments</h3>${cus.map((c, i) => resRow(c, `custom:${S.custom.indexOf(c)}`)).join('')}` : ''}
    ${gen.length ? `<h3 style="margin:16px 0 4px">Aliments courants</h3>${gen.map(g => resRow(genFood(g), `gen:${GENERIC.indexOf(g)}`)).join('')}` : ''}
    ${lastSearch.busy ? '<p class="empty">Recherche sur Open Food Facts…</p>' : lastSearch.err ? `<p class="empty">${esc(lastSearch.err)}</p>` : lastSearch.res ? `<h3 style="margin:16px 0 4px">Open Food Facts</h3>${lastSearch.res.length ? lastSearch.res.map((f, i) => resRow(f, `off:${i}`)).join('') : '<p class="empty">Aucun produit trouvé.</p>'}` : ''}
    <button class="btn g w" style="margin-top:14px" data-act="new-custom">Créer un aliment à la main</button>`;
  }
  if (addMode === 'recent') body = S.recent.length ? S.recent.map((f, i) => resRow(f, `rec:${i}`)).join('') : '<p class="empty">Les aliments que tu ajoutes apparaîtront ici.</p>';
  return `<p class="mut" style="margin:0">Ajouter au</p><div class="chips" style="margin:6px 0 14px">${chips}</div>
    <div class="tabs">${modes}</div>${body}`;
};
const resRow = (f, ref) => `<button class="res" data-pick="${esc(ref)}">${f.img ? `<img src="${esc(f.img)}" alt="" loading="lazy">` : '<i class="ph"></i>'}<span>${esc(f.name)}<small>${esc(f.brand || '')}${f.brand ? ' · ' : ''}${r(f.n.k)} kcal / 100 g</small></span>${f.ns ? `<i class="ns" style="background:${NS[f.ns]}">${f.ns}</i>` : ''}</button>`;
const genFood = g => ({name: g[0], brand: 'Valeur moyenne', n: {k:g[1], p:g[2], g:g[3], l:g[4], f:g[5], su:g[6], se:g[7]}, por: g[8]});

V.act = () => {
  const d = day(cur), A = activity(cur), s = d.sync;
  const rows = [['Métabolisme de base', bmr(), 'var(--w)'], ['Actif, montre', A.watch, 'var(--or)'], ['Actif, pas de l\'iPhone', A.phone, 'var(--t)']];
  const mx = Math.max(...rows.map(x => x[1]), 1);
  return `<section class="card"><div class="lbl"><h3>Calories dépensées</h3><span class="pill">${A.src === 'sync' ? 'Apple Santé' : A.src === 'manual' ? 'Saisie manuelle' : 'Pas de données'}</span></div>
    <span class="big">${burn(cur)}</span> <span class="mut">kcal</span>
    <div style="margin-top:14px">${rows.map(([n, v, c]) => `<div style="margin-bottom:10px"><div class="lbl" style="margin:0 0 4px;font-size:15px"><span>${n}</span><b>${v} kcal</b></div><div class="bar"><i style="width:${v/mx*100}%;background:${c}"></i></div></div>`).join('')}</div>
  </section>
  ${s && A.src === 'sync' ? `<section class="card"><h3>Pas</h3>
    <p style="margin:8px 0 0">${r(s.st).toLocaleString('fr-FR')} pas au total, dont ${r(s.ws).toLocaleString('fr-FR')} enregistrés par la montre.</p>
    <p class="mut" style="margin:6px 0 0">Les ${A.phoneSteps.toLocaleString('fr-FR')} pas comptés seulement par l'iPhone (montre retirée) ajoutent ${A.phone} kcal, à ${r1(kcalPerStep()*1000)} kcal pour 1 000 pas. Synchronisé ${ago(s.at)}.</p></section>` : ''}
  ${cur === today() ? `<button class="btn w" data-act="run-sc">Synchroniser avec Apple Santé</button>` : ''}
  <section class="card" style="margin-top:12px"><h3>Saisir l'activité à la main</h3>
    <p class="mut" style="margin:6px 0 0">Si tu n'as pas le Raccourci, mets ici les calories actives de la journée. Ça remplace la synchro.</p>
    <form id="manf" class="inrow" style="margin-top:10px"><input id="man" inputmode="numeric" placeholder="kcal actives" value="${d.manual ?? ''}" aria-label="Calories actives"><button class="btn">OK</button></form>
    ${d.manual != null ? '<button class="btn d" data-act="clear-man">Revenir à la synchro</button>' : ''}
  </section>
  ${guide()}`;
};

const guide = () => `<section class="card" id="guide"><h3>Créer le Raccourci iPhone (une seule fois)</h3>
  <p class="mut" style="margin:6px 0 8px">Il lit Apple Santé et ouvre l'appli avec tes chiffres du jour. Prérequis : dans l'appli Coros, Profil > Applications tierces > Apple Santé, tout autoriser.</p>
  <ol class="guide">
    <li>Ouvre l'appli <b>Raccourcis</b>, touche <b>+</b>, nomme le raccourci <code>${SHORTCUT}</code>.</li>
    <li>Ajoute <b>Rechercher des échantillons de santé</b> : Type <i>Énergie active</i>, filtre <i>Date de début</i> est <i>aujourd'hui</i>, et filtre <i>Source</i> est <i>COROS</i>.</li>
    <li>Ajoute <b>Calculer des statistiques</b> : <i>Somme</i> des résultats. Renomme la variable <code>KcalMontre</code> (touche et maintiens le résultat, puis Renommer).</li>
    <li>Recommence les étapes 2 et 3 avec Type <i>Nombre de pas</i>, Source <i>COROS</i> → variable <code>PasMontre</code>.</li>
    <li>Recommence avec Type <i>Nombre de pas</i>, Source <i>iPhone</i> → variable <code>PasiPhone</code>.</li>
    <li>Ajoute <b>Calculer</b> : <code>PasMontre</code> + <code>PasiPhone</code> → variable <code>PasTotal</code>. (L'appli ne compte que les pas iPhone en plus de ceux de la montre, donc pas de double comptage.)</li>
    <li>Ajoute <b>Texte</b> : <code>${esc(location.origin + location.pathname)}?ae=</code>KcalMontre<code>&amp;ws=</code>PasMontre<code>&amp;st=</code>PasTotal (insère les variables aux bons endroits).</li>
    <li>Ajoute <b>Ouvrir les URL</b> avec ce Texte. Lance-le une fois et accepte l'accès à Santé.</li>
    <li>Optionnel : <b>Ajouter à l'écran d'accueil</b> depuis le menu du raccourci. Cette icône devient ton bouton pour ouvrir l'appli déjà synchronisée.</li>
  </ol>
  <p class="mut" style="margin:0">Si ta montre apparaît sous un autre nom dans Santé (Parcourir > Activité > Énergie active > Sources de données), utilise ce nom à la place de COROS.</p>
</section>`;

V.reg = () => { const p = P(), G = goals(cur); return `
  ${!p.setup ? '<section class="card" style="background:var(--orS)"><h3>Bienvenue</h3><p style="margin:6px 0 0">Remplis ton profil pour que l\'appli calcule ton métabolisme et tes objectifs. Tout reste sur ce téléphone.</p></section>' : ''}
  <form id="proff" class="card"><h3>Profil</h3>
    <div class="row2">
      <div><label class="f" for="sex">Sexe</label><select id="sex"><option value="h" ${p.sex==='h'?'selected':''}>Homme</option><option value="f" ${p.sex==='f'?'selected':''}>Femme</option></select></div>
      <div><label class="f" for="age">Âge</label><input id="age" inputmode="numeric" value="${p.age}"></div>
      <div><label class="f" for="height">Taille (cm)</label><input id="height" inputmode="numeric" value="${p.height}"></div>
      <div><label class="f" for="weight">Poids (kg)</label><input id="weight" inputmode="decimal" value="${p.weight}"></div>
    </div>
    <h3 style="margin-top:20px">Objectifs</h3>
    <label class="f" for="deficit">Déficit visé (kcal/jour, négatif pour prendre du poids)</label><input id="deficit" inputmode="numeric" value="${p.deficit}">
    <div class="row2">
      <div><label class="f" for="goalP">Protéines (g/jour)</label><input id="goalP" inputmode="numeric" value="${p.goalP || ''}" placeholder="Auto : ${r(1.8*p.weight)}"></div>
      <div><label class="f" for="goalF">Fibres (g/jour)</label><input id="goalF" inputmode="numeric" value="${p.goalF}"></div>
    </div>
    <p class="mut" style="margin:12px 0 0">Métabolisme de base estimé : ${bmr()} kcal (formule de Mifflin-St Jeor). Lipides calculés à 28 % de l'objectif (${G.l} g aujourd'hui), glucides pour le reste (${G.g} g).</p>
    <button class="btn w" style="margin-top:14px">Enregistrer</button>
  </form>
  <section class="card"><h3>Sauvegarde</h3>
    <p class="mut" style="margin:6px 0 10px">Tes données sont dans Safari sur ce téléphone. Copie-les de temps en temps dans Notes pour ne rien perdre.</p>
    <div class="btns" style="margin-top:0"><button class="btn g" data-act="export">Copier mes données</button><button class="btn g" data-act="import">Restaurer</button></div>
  </section>
  <p class="mut" style="text-align:center">Données produits : <a href="https://world.openfoodfacts.org">Open Food Facts</a> (licence ODbL).</p>`; };

const TITLES = {jour:'', add:'Ajouter', act:'Activité', reg:'Profil'};
function draw() {
  if (tab !== 'add') stopScan();
  const isT = cur === today();
  $('ttl').textContent = tab === 'jour' || tab === 'act' ? (isT ? 'Aujourd\'hui' : cur === shift(today(), -1) ? 'Hier' : parseKey(cur).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})) : TITLES[tab];
  $('sub').textContent = parseKey(cur).toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long'}).replace(/^./, c => c.toUpperCase());
  const showNav = tab === 'jour' || tab === 'act';
  $('prev').style.visibility = $('next').style.visibility = showNav ? 'visible' : 'hidden';
  $('next').disabled = isT;
  $('main').innerHTML = V[tab]();
  $('nav').innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${n}</button>`).join('');
}
const go = t => { tab = t; draw(); $('main').scrollTop = 0; };
function toast(m) { const e = $('toast'); e.textContent = m; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3000); }

// ---------- Open Food Facts ----------
const mapOff = p => {
  const n = p.nutriments || {};
  let k = n['energy-kcal_100g']; if (k == null && n.energy_100g != null) k = n.energy_100g / 4.184;
  const g = x => { const v = num(n[x]); return isNaN(v) ? 0 : v; };
  const ns = (p.nutriscore_grade || '').toUpperCase();
  return {code: p.code, name: p.product_name_fr || p.product_name || 'Produit sans nom', brand: (p.brands || '').split(',')[0].trim(),
    img: /^https:\/\//.test(p.image_front_small_url || '') ? p.image_front_small_url : '', ns: NS[ns] ? ns : '',
    por: num(p.serving_quantity) > 0 ? r(num(p.serving_quantity)) : 100, missing: k == null,
    n: {k: num(k) || 0, p: g('proteins_100g'), g: g('carbohydrates_100g'), l: g('fat_100g'), f: g('fiber_100g'), su: g('sugars_100g'), se: g('salt_100g')}};
};
async function lookup(code) {
  code = String(code).replace(/\D/g, '');
  if (code.length < 8) return toast('Code-barres trop court.');
  const local = S.custom.find(c => c.code === code) || S.recent.find(c => c.code === code);
  if (local) return openFood(local);
  toast('Recherche du produit…');
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
    const j = await res.json();
    if (j.status !== 1 || !j.product) { toast('Produit absent d\'Open Food Facts. Crée-le à la main.'); return customForm({code}); }
    const f = mapOff(j.product);
    if (f.missing) { toast('Calories manquantes sur ce produit. Complète-les.'); return customForm(f); }
    $('toast').hidden = true; openFood(f);
  } catch (e) { toast('Pas de connexion à Open Food Facts. Réessaie.'); }
}
async function searchOff(q) {
  lastSearch = {q, res: null, busy: true, err: ''}; draw();
  try {
    const u = `https://fr.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=${OFF_FIELDS}`;
    const j = await (await fetch(u)).json();
    lastSearch.res = (j.products || []).map(mapOff).filter(f => !f.missing);
  } catch (e) { lastSearch.err = 'Recherche impossible pour le moment (connexion ou limite d\'Open Food Facts). Réessaie dans une minute.'; }
  lastSearch.busy = false; if (tab === 'add') draw();
}

// ---------- Scanner ----------
async function startScan() {
  if (!window.Html5Qrcode) return toast('Le scanner n\'a pas chargé. Recharge la page.');
  $('camph').hidden = true;
  const F = window.Html5QrcodeSupportedFormats;
  qr = new Html5Qrcode('reader', {formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E], verbose: false, experimentalFeatures: {useBarCodeDetectorIfSupported: true}});
  try {
    await qr.start({facingMode: 'environment'}, {fps: 10, qrbox: (w, h) => ({width: Math.floor(w * .85), height: Math.floor(Math.min(w, h) * .45)})},
      code => { stopScan(); if (navigator.vibrate) navigator.vibrate(60); lookup(code); }, () => {});
  } catch (e) {
    qr = null; $('camph').hidden = false;
    $('scanmsg').textContent = 'Caméra indisponible. Autorise la caméra pour ce site dans Safari (aA > Réglages du site), ou tape le code.';
  }
}
function stopScan() { if (qr) { const q = qr; qr = null; q.stop().then(() => q.clear()).catch(() => {}); } }

// ---------- Fiches ----------
const sheet = html => { $('sh').innerHTML = `<div class="grab"></div>${html}`; $('sheet').hidden = false; };
const closeSheet = () => { $('sheet').hidden = true; $('sh').innerHTML = ''; };
const ROWS = [['Énergie','k','kcal'],['Protéines','p','g'],['Glucides','g','g'],['dont sucres','su','g'],['Lipides','l','g'],['Fibres','f','g'],['Sel','se','g']];

function openFood(f, item) {
  let q = item ? item.q : (f.por || 100), meal = item ? item.meal : mealSel;
  const body = () => {
    sheet(`<div class="ph1">${f.img ? `<img src="${esc(f.img)}" alt="">` : ''}<div style="flex:1"><h3 style="font-size:19px">${esc(f.name)}</h3><small>${esc(f.brand || '')}${f.code ? ' · ' + esc(f.code) : ''}</small></div>${f.ns ? `<i class="ns" style="background:${NS[f.ns]}">${f.ns}</i>` : ''}</div>
    <table><tr><th></th><th>100 g</th><th>${r(q)} g</th></tr>${ROWS.map(([n, k, u]) => `<tr><td>${n}</td><td>${r1(f.n[k] || 0)} ${u}</td><td><b>${k === 'k' ? r((f.n[k]||0) * q / 100) : r1((f.n[k]||0) * q / 100)} ${u}</b></td></tr>`).join('')}</table>
    <label class="f" for="qty">Quantité (g ou ml)</label>
    <div class="step"><button data-q="-10" aria-label="Moins 10">−</button><input id="qty" inputmode="decimal" value="${r(q)}"><button data-q="10" aria-label="Plus 10">+</button></div>
    ${f.por && f.por !== 100 ? `<div class="chips"><button data-qs="${f.por}">1 portion (${f.por} g)</button><button data-qs="100">100 g</button></div>` : ''}
    <label class="f" for="ml">Repas</label>
    <select id="ml">${MEALS.map(([id, n]) => `<option value="${id}" ${id === meal ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <div class="btns">${item ? '<button class="btn d" id="del">Supprimer</button>' : '<button class="btn g" id="cancel">Annuler</button>'}<button class="btn" id="ok">${item ? 'Enregistrer' : `Ajouter ${r((f.n.k||0) * q / 100)} kcal`}</button></div>`);
  };
  body();
  $('sh').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    meal = $('ml').value;
    if (b.dataset.q) { q = Math.max(1, q + +b.dataset.q); body(); }
    if (b.dataset.qs) { q = +b.dataset.qs; body(); }
    if (b.id === 'cancel') closeSheet();
    if (b.id === 'del') { const d = day(cur); d.items = d.items.filter(i => i !== item); save(); closeSheet(); draw(); toast('Supprimé'); }
    if (b.id === 'ok') {
      if (item) { item.q = q; item.meal = meal; }
      else {
        day(cur).items.push({id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: f.name, brand: f.brand || '', code: f.code || '', img: f.img || '', ns: f.ns || '', por: f.por || 100, n: f.n, q, meal, t: Date.now()});
        const keep = {name: f.name, brand: f.brand || '', code: f.code || '', img: f.img || '', ns: f.ns || '', por: f.por || 100, n: f.n};
        S.recent = [keep, ...S.recent.filter(x => (x.code && x.code === keep.code) ? false : !( !x.code && x.name === keep.name))].slice(0, 40);
        mealSel = meal;
      }
      save(); closeSheet(); toast(item ? 'Modifié' : `${f.name} ajouté`); go('jour');
    }
  };
  $('sh').onchange = e => { if (e.target.id === 'qty') { const v = num(e.target.value); if (v > 0) q = v; meal = $('ml').value; body(); } };
}

function customForm(pre = {}) {
  const n = pre.n || {};
  sheet(`<h3>Créer un aliment</h3><p class="mut" style="margin:6px 0 0">Recopie les valeurs pour 100 g de l'étiquette.</p>
  <form id="custf">
    <label class="f" for="c_name">Nom</label><input id="c_name" required value="${esc(pre.name || '')}">
    <div class="row2">
      ${[['k','Énergie (kcal)'],['p','Protéines (g)'],['g','Glucides (g)'],['su','dont sucres (g)'],['l','Lipides (g)'],['f','Fibres (g)'],['se','Sel (g)'],['por','Portion (g)']].map(([k, l]) => `<div><label class="f" for="c_${k}">${l}</label><input id="c_${k}" inputmode="decimal" value="${k === 'por' ? (pre.por || 100) : (n[k] || n[k] === 0 && pre.name ? r1(n[k]) : '')}" ${k === 'k' ? 'required' : ''}></div>`).join('')}
    </div>
    <label class="f" for="c_code">Code-barres (facultatif)</label><input id="c_code" inputmode="numeric" value="${esc(pre.code || '')}">
    <div class="btns"><button type="button" class="btn g" id="cancel">Annuler</button><button class="btn">Créer</button></div>
  </form>`);
  $('sh').onclick = e => { if (e.target.id === 'cancel') closeSheet(); };
  $('sh').onchange = null;
  $('custf').onsubmit = e => {
    e.preventDefault();
    const v = k => { const x = num($('c_' + k).value); return isNaN(x) ? 0 : x; };
    const f = {name: $('c_name').value.trim() || 'Aliment', brand: 'Mon aliment', code: $('c_code').value.replace(/\D/g, ''), img: pre.img || '', ns: pre.ns || '', por: v('por') || 100,
      n: {k: v('k'), p: v('p'), g: v('g'), l: v('l'), f: v('f'), su: v('su'), se: v('se')}};
    S.custom = [f, ...S.custom.filter(c => !(f.code && c.code === f.code))]; save();
    openFood(f);
  };
}

function textSheet(title, txt, mode) {
  sheet(`<h3>${title}</h3><p class="mut" style="margin:6px 0 10px">${mode === 'export' ? 'Copie ce texte dans Notes. Pour restaurer, colle-le dans Profil > Restaurer.' : 'Colle ici une sauvegarde copiée plus tôt. Elle remplace les données actuelles.'}</p>
  <textarea id="bk" aria-label="Sauvegarde">${esc(txt)}</textarea>
  <div class="btns"><button class="btn g" id="cancel">Fermer</button><button class="btn" id="go">${mode === 'export' ? 'Copier' : 'Restaurer'}</button></div>`);
  $('sh').onchange = null;
  $('sh').onclick = async e => {
    if (e.target.id === 'cancel') closeSheet();
    if (e.target.id !== 'go') return;
    if (mode === 'export') { try { await navigator.clipboard.writeText($('bk').value); toast('Copié'); } catch (err) { $('bk').select(); toast('Sélectionne le texte et copie-le.'); } }
    else { try { const o = JSON.parse($('bk').value); if (!o || !o.days) throw 0; S = Object.assign(blank(), o); save(); closeSheet(); draw(); toast('Données restaurées'); } catch (err) { toast('Ce texte n\'est pas une sauvegarde valide.'); } }
  };
}

// ---------- Événements ----------
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
$('prev').onclick = () => { cur = shift(cur, -1); draw(); };
$('next').onclick = () => { if (cur !== today()) { cur = shift(cur, 1); draw(); } };
let refs = {};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('#sh')) return;
  const D = b.dataset;
  if (D.tab) go(D.tab);
  if (D.meal) { mealSel = D.meal; go('add'); }
  if (D.msel) { mealSel = D.msel; draw(); }
  if (D.mode) { addMode = D.mode; draw(); }
  if (D.edit) { const it = day(cur).items.find(i => i.id === D.edit); if (it) openFood(it, it); }
  if (D.pick) {
    const [t, i] = D.pick.split(':');
    const f = t === 'gen' ? genFood(GENERIC[+i]) : t === 'custom' ? S.custom[+i] : t === 'off' ? lastSearch.res[+i] : S.recent[+i];
    if (f) openFood(f);
  }
  const a = D.act;
  if (a === 'scan') startScan();
  if (a === 'go-act') go('act');
  if (a === 'run-sc') location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(SHORTCUT);
  if (a === 'new-custom') customForm({name: lastSearch.q});
  if (a === 'clear-man') { day(cur).manual = null; save(); draw(); }
  if (a === 'export') textSheet('Copier mes données', JSON.stringify(S), 'export');
  if (a === 'import') textSheet('Restaurer', '', 'import');
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const id = e.target.id;
  if (id === 'codef') lookup($('code').value);
  if (id === 'srchf') { const q = $('srch').value.trim(); lastSearch.q = q; if (q.length >= 2) searchOff(q); else draw(); }
  if (id === 'manf') { const v = num($('man').value); day(cur).manual = isNaN(v) ? null : r(v); save(); draw(); }
  if (id === 'proff') {
    const p = P(), v = (k, d) => { const x = num($(k).value); return isNaN(x) ? d : x; };
    p.sex = $('sex').value; p.age = v('age', p.age); p.height = v('height', p.height); p.weight = v('weight', p.weight);
    p.deficit = v('deficit', p.deficit); p.goalP = v('goalP', 0); p.goalF = v('goalF', p.goalF); p.setup = true;
    save(); toast('Profil enregistré'); go('jour');
  }
});
document.addEventListener('input', e => { if (e.target.id === 'srch') { lastSearch.q = e.target.value; } });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopScan(); else if (cur !== today() && tab === 'jour') draw(); });

if (!P().setup) tab = 'reg';
draw();
}
