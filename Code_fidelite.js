/**
 * SYSTÈME DE FIDÉLITÉ - Google Sheets + Google Forms + WhatsApp
 * À coller dans : Google Sheet > Extensions > Apps Script (fichier Code.gs)
 *
 * Onglets requis : Clients, Visites, Réglages
 * Clients : A ID | B Prénom | C WhatsApp | D Inscrit le | E Tampons | F Dernière visite | G Code parrain | H Parrainé par | I Récompenses
 */

const SHEET_CLIENTS = 'Clients';
const SHEET_VISITES = 'Visites';
const SHEET_REGLAGES = 'Réglages';

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

// ---------- RÉGLAGES ----------
function reglages_() {
  const data = ss_().getSheetByName(SHEET_REGLAGES).getDataRange().getValues();
  const r = {};
  data.forEach(function (l) { if (l[0]) r[String(l[0]).trim()] = l[1]; });
  return {
    tamponsRequis: Number(r.tampons_requis) || 10,
    tamponsParCoupe: Number(r.tampons_par_coupe) || 1,
    relanceJours: Number(r.relance_jours) || 15,
    bonusParrainage: Number(r.bonus_parrainage) || 1,
    salon: String(r.nom_salon || 'Notre salon'),
    cleAdmin: String(r.cle_admin || ''),
    lienFormulaire: String(r.lien_formulaire || ''),
    indicatif: String(r.indicatif_defaut || ''),
    msgRelance: String(r.msg_relance || '{prenom}, ton dégradé repousse. On te garde un fauteuil cette semaine ?'),
    urlApp: ScriptApp.getService().getUrl()
  };
}

// ---------- OUTILS ----------
function tel_(s, indicatif) {
  var n = String(s || '').replace(/\D/g, '');
  if (n.indexOf('00') === 0) n = n.slice(2);
  if (indicatif) {
    n = n.replace(/^0+/, '');
    if (n.length <= 10 && n.indexOf(indicatif) !== 0) n = indicatif + n;
  }
  return n;
}

function code_(len, existing) {
  var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var c;
  do {
    c = '';
    for (var i = 0; i < len; i++) c += A.charAt(Math.floor(Math.random() * A.length));
  } while (existing.has(c));
  existing.add(c);
  return c;
}

function trouverLigne_(sh, cle, indicatif) {
  var k = String(cle || '').trim();
  if (!k) return 0;
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var rows = sh.getRange(2, 1, last - 1, 9).getValues();
  var t = tel_(k, indicatif);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === k.toUpperCase()) return i + 2;
    if (t && tel_(rows[i][2], '') === t) return i + 2;
  }
  return 0;
}

// Ajoute n tampons ; convertit en récompense à chaque seuil atteint
function crediter_(sh, row, n, R) {
  var r = sh.getRange(row, 5, 1, 5).getValues()[0]; // colonnes E à I
  var tampons = (Number(r[0]) || 0) + n;
  var recomp = Number(r[4]) || 0;
  var gagne = 0;
  while (tampons >= R.tamponsRequis) {
    tampons -= R.tamponsRequis;
    recomp++;
    gagne++;
  }
  sh.getRange(row, 5).setValue(tampons);
  sh.getRange(row, 9).setValue(recomp);
  return { tampons: tampons, gagne: gagne };
}

// ---------- INSCRIPTION AUTOMATIQUE (déclenchée par le formulaire) ----------
function onFormSubmit(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var R = reglages_();
    var v = e.values; // [horodateur, prénom, WhatsApp, code parrain]
    var prenom = String(v[1] || '').trim();
    var tel = tel_(v[2], R.indicatif);
    var codeParrain = String(v[3] || '').trim().toUpperCase();
    if (!prenom || !tel) return;

    var sh = ss_().getSheetByName(SHEET_CLIENTS);
    var rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues() : [];
    if (rows.some(function (r) { return tel_(r[2], '') === tel; })) return; // déjà inscrit

    var used = new Set();
    rows.forEach(function (r) { used.add(String(r[0])); used.add(String(r[6])); });
    var id = code_(6, used);
    var codeP = code_(5, used);

    var parrainId = '';
    if (codeParrain) {
      var p = rows.filter(function (r) { return String(r[6]).toUpperCase() === codeParrain; })[0];
      if (p) parrainId = p[0];
    }

    var n = sh.getLastRow() + 1;
    sh.getRange(n, 3).setNumberFormat('@');
    sh.getRange(n, 1, 1, 9).setValues([[id, prenom, tel, new Date(), 0, '', codeP, parrainId, 0]]);
  } finally {
    lock.releaseLock();
  }
}

// À exécuter UNE SEULE FOIS pour activer l'inscription automatique
function installerDeclencheur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss_()).onFormSubmit().create();
}

// ---------- ADMIN ----------
function verif_(cle) {
  var R = reglages_();
  if (!R.cleAdmin || String(cle) !== R.cleAdmin) throw new Error('Accès refusé');
  return R;
}

function adminDonnees(cle) {
  var R = verif_(cle);
  var sh = ss_().getSheetByName(SHEET_CLIENTS);
  var last = sh.getLastRow();
  var rows = last > 1 ? sh.getRange(2, 1, last - 1, 9).getValues() : [];
  var now = new Date();
  var clients = rows.filter(function (r) { return r[0]; }).map(function (r) {
    var der = r[5] ? new Date(r[5]) : null;
    var jours = der ? Math.floor((now - der) / 86400000) : null;
    var tel = String(r[2]);
    return {
      id: String(r[0]),
      prenom: String(r[1]),
      tel: tel,
      tampons: Number(r[4]) || 0,
      recomp: Number(r[8]) || 0,
      jours: jours,
      wa: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(R.msgRelance.replace('{prenom}', r[1])),
      waCarte: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(
        'Salut ' + r[1] + ', voici ta carte de fidélité ' + R.salon + ' : ' + R.urlApp + '?c=' + r[0])
    };
  });
  return { salon: R.salon, requis: R.tamponsRequis, relanceJours: R.relanceJours, clients: clients };
}

function adminTampon(cle, id) {
  var R = verif_(cle);
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = ss_().getSheetByName(SHEET_CLIENTS);
    var row = trouverLigne_(sh, id, '');
    if (!row) throw new Error('Client introuvable');
    var r = sh.getRange(row, 1, 1, 9).getValues()[0];
    var premiere = !r[5];

    var gagne = crediter_(sh, row, R.tamponsParCoupe, R).gagne;
    sh.getRange(row, 6).setValue(new Date());
    ss_().getSheetByName(SHEET_VISITES).appendRow([new Date(), r[0], R.salon]);

    var bonusTxt = '';
    if (premiere && r[7]) {
      var pRow = trouverLigne_(sh, r[7], '');
      if (pRow) {
        gagne += crediter_(sh, row, R.bonusParrainage, R).gagne;
        crediter_(sh, pRow, R.bonusParrainage, R);
        bonusTxt = ' (+ bonus parrainage)';
      }
    }
    var finale = sh.getRange(row, 5).getValue();
    return r[1] + ' : ' + finale + '/' + R.tamponsRequis + bonusTxt + (gagne ? ' 🎁 Coupe offerte gagnée !' : '');
  } finally {
    lock.releaseLock();
  }
}

function adminOffrir(cle, id) {
  verif_(cle);
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = ss_().getSheetByName(SHEET_CLIENTS);
    var row = trouverLigne_(sh, id, '');
    if (!row) throw new Error('Client introuvable');
    var rec = Number(sh.getRange(row, 9).getValue()) || 0;
    if (rec < 1) throw new Error('Aucune coupe offerte disponible');
    sh.getRange(row, 9).setValue(rec - 1);
    return 'Coupe offerte utilisée pour ' + sh.getRange(row, 2).getValue();
  } finally {
    lock.releaseLock();
  }
}

// ---------- CARTE CLIENT ----------
function carte(c, t) {
  var R = reglages_();
  var sh = ss_().getSheetByName(SHEET_CLIENTS);
  var row = trouverLigne_(sh, c || t, R.indicatif);
  if (!row) return null;
  var r = sh.getRange(row, 1, 1, 9).getValues()[0];
  var msg = "Viens chez " + R.salon + " ! Quand tu t'inscris, utilise mon code " + r[6] +
    (R.lienFormulaire ? ' : ' + R.lienFormulaire : '.');
  return {
    prenom: String(r[1]),
    salon: R.salon,
    tampons: Number(r[4]) || 0,
    requis: R.tamponsRequis,
    recomp: Number(r[8]) || 0,
    code: String(r[6]),
    wa: 'https://wa.me/?text=' + encodeURIComponent(msg)
  };
}

// ---------- PAGES WEB ----------
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.page === 'admin') {
    var R = reglages_();
    if (!R.cleAdmin || p.key !== R.cleAdmin) return HtmlService.createHtmlOutput('Accès refusé');
    return page_(ADMIN_HTML.replace('__KEY__', function () { return JSON.stringify(String(p.key)); }), 'Admin');
  }
  return page_(CARTE_HTML.replace('__C__', function () { return JSON.stringify(String(p.c || '')); }), 'Ma carte');
}

function page_(html, titre) {
  return HtmlService.createHtmlOutput(html)
    .setTitle(titre)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

const ADMIN_HTML = `<!doctype html><html><head><meta charset="utf-8">
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f4f4f6;color:#111}
header{position:sticky;top:0;background:#111;color:#fff;padding:12px 14px}
h1{font-size:17px;margin:0 0 8px}
input{width:100%;box-sizing:border-box;padding:12px;font-size:16px;border-radius:8px;border:0}
.tabs{display:flex;gap:8px;margin-top:8px}
.tabs button{flex:1;padding:10px;border:0;border-radius:8px;background:#333;color:#fff;font-size:15px}
.tabs button.on{background:#1a8f4c}
.c{background:#fff;margin:10px;padding:12px;border-radius:10px}
.n{font-weight:700;font-size:17px}
.s{color:#555;font-size:14px;margin:2px 0 8px}
.b{display:flex;gap:6px;flex-wrap:wrap}
.b button,.b a{padding:10px 12px;border-radius:8px;border:0;font-size:15px;text-decoration:none;background:#1a8f4c;color:#fff}
.b .g{background:#e5e5ea;color:#111}
#msg{position:fixed;bottom:0;left:0;right:0;background:#111;color:#fff;padding:14px;display:none;text-align:center}
</style></head><body>
<header><h1 id="t">Admin</h1>
<input id="q" placeholder="Prénom ou numéro..." oninput="draw()">
<div class="tabs"><button id="b1" class="on" onclick="tab(1)">Clients</button><button id="b2" onclick="tab(2)">À relancer</button></div></header>
<div id="l"></div><div id="msg"></div>
<script>
var KEY=__KEY__, D=null, T=1;
function load(){google.script.run.withSuccessHandler(function(d){D=d;document.getElementById('t').textContent=d.salon;draw();}).withFailureHandler(err).adminDonnees(KEY);}
function err(e){toast(e.message||'Erreur');}
function toast(m){var x=document.getElementById('msg');x.textContent=m;x.style.display='block';setTimeout(function(){x.style.display='none';},3500);}
function tab(n){T=n;document.getElementById('b1').className=n==1?'on':'';document.getElementById('b2').className=n==2?'on':'';draw();}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function draw(){
 if(!D)return;
 var q=document.getElementById('q').value.toLowerCase().trim(), h='';
 D.clients.forEach(function(c){
  var relance=c.jours!==null&&c.jours>=D.relanceJours;
  if(T==2&&!relance)return;
  if(q&&(c.prenom+' '+c.tel).toLowerCase().indexOf(q)<0)return;
  h+='<div class="c"><div class="n">'+esc(c.prenom)+'</div><div class="s">'+c.tampons+'/'+D.requis+' tampons'+(c.recomp?' · 🎁 '+c.recomp+' coupe(s) offerte(s)':'')+' · '+(c.jours===null?'jamais venu':'dernière visite il y a '+c.jours+' j')+'</div><div class="b">';
  h+='<button data-id="'+c.id+'" onclick="tampon(this.dataset.id)">+ Tampon</button>';
  if(c.recomp)h+='<button class="g" data-id="'+c.id+'" onclick="offrir(this.dataset.id)">🎁 Offrir</button>';
  if(relance)h+='<a href="'+c.wa+'" target="_blank">Relancer</a>';
  h+='<a class="g" href="'+c.waCarte+'" target="_blank">Envoyer la carte</a></div></div>';
 });
 document.getElementById('l').innerHTML=h||'<div class="c">Aucun client.</div>';
}
function tampon(id){google.script.run.withSuccessHandler(function(m){toast(m);load();}).withFailureHandler(err).adminTampon(KEY,id);}
function offrir(id){google.script.run.withSuccessHandler(function(m){toast(m);load();}).withFailureHandler(err).adminOffrir(KEY,id);}
load();
</script></body></html>`;

const CARTE_HTML = `<!doctype html><html><head><meta charset="utf-8">
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#111;color:#fff;display:flex;justify-content:center}
.w{width:100%;max-width:420px;padding:20px;box-sizing:border-box}
h1{font-size:20px;margin:0 0 4px}
.card{background:#1d1d22;border-radius:16px;padding:18px;margin-top:14px}
.g{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin:14px 0}
.d{aspect-ratio:1;border-radius:50%;border:2px solid #555;display:flex;align-items:center;justify-content:center;font-size:18px}
.d.on{background:#1a8f4c;border-color:#1a8f4c}
input{width:100%;box-sizing:border-box;padding:14px;font-size:16px;border-radius:10px;border:0;margin:10px 0}
button,a.btn{display:block;width:100%;box-sizing:border-box;text-align:center;padding:14px;border-radius:10px;border:0;background:#1a8f4c;color:#fff;font-size:16px;text-decoration:none}
.p{color:#aaa;font-size:14px}
</style></head><body><div class="w" id="app"></div>
<script>
var C=__C__;
var app=document.getElementById('app');
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function form(msg){
 app.innerHTML='<h1>Ma carte de fidélité</h1><div class="card"><div class="p">Entre ton numéro WhatsApp</div><input id="t" type="tel" placeholder="Ton numéro avec indicatif"><button onclick="go()">Voir ma carte</button><div class="p">'+(msg||'')+'</div></div>';
}
function go(){chercher('',document.getElementById('t').value);}
function chercher(c,t){
 google.script.run.withSuccessHandler(function(d){if(!d){form('Carte introuvable. Vérifie ton numéro.');}else{show(d);}}).withFailureHandler(function(){form('Erreur, réessaie.');}).carte(c,t);
}
function show(d){
 var h='<h1>'+esc(d.salon)+'</h1><div class="p">Carte de '+esc(d.prenom)+'</div><div class="card"><div><b>'+d.tampons+'/'+d.requis+'</b> tampons</div><div class="g">';
 for(var i=0;i<d.requis;i++){h+='<div class="d'+(i<d.tampons?' on':'')+'">'+(i<d.tampons?'✂':'')+'</div>';}
 h+='</div><div class="p">Encore '+(d.requis-d.tampons)+' tampon(s) avant ta coupe offerte.</div>';
 if(d.recomp){h+='<p>🎁 Tu as '+d.recomp+' coupe(s) offerte(s) à utiliser !</p>';}
 h+='</div><div class="card"><div>Parraine un ami : vous gagnez chacun un tampon.</div><div class="p">Ton code : <b>'+esc(d.code)+'</b></div><br><a class="btn" target="_blank" href="'+d.wa+'">Partager sur WhatsApp</a></div>';
 app.innerHTML=h;
}
if(C){chercher(C,'');}else{form('');}
</script></body></html>`;
