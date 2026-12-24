#!/usr/bin/env node
// tools/tv-gear-shot.js — ふだんの部屋の TV で、右上の浮いた ⚙ が 字・時計・QR・札 に重ならないかを測る（指示79 1-2 の門）
//
//   node tools/tv-gear-shot.js [--only onaji,home] [--shot] [--all] [--jobs 8] [--port 3979] [--cdp 9679] [--out DIR]
//
// 文化祭の TV には ⚙ が出ない（指示75 2-11）ので、文化祭のためのどの道具も ⚙ の重なりを数えていなかった（落とし穴47）。
// ふだんの部屋の TV に出る新しい見た目の場面を、見本データ（tools/v2-lab/）で全部開き、1920×1080 と 1280×720 で測る。
// サーバーも bot も要らない。場面は名前で並べず、見本の一覧から導く（足した場面は自動で入る・落とし穴4）。
//
// 数える物：⚙ の箱にかかる「見えている字の行」「時計」「QR」「絵」「地や枠のある箱（札・盤のマス）」。
// 背景（丸・名前の壁・早答えの照明の光・ロケットの空の銀河）は数えない。測る前に、⚙ をわざと字の上へ動かして「重なり」と言うかを確かめる（落とし穴28・47）。
//
// --before は、時計がよける印を付けずに測る（直す前の形。この道具が赤くなることの確かめ）。
// --all は、⚙ に関係なく見えている物の場所を全部 記録.json に書く（いつも空いている所を探す時に使う）。
// 写真（--shot）と 記録.json は --out（既定 docs/監査_指示79の画像/gear。git に入れない）

const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp');
const { 配り手, 開く, ROOT } = require('./v2-lab/open');
const { SCENES } = require('./v2-lab/scenes');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const PORT = +arg('port', 3979), CDP = +arg('cdp', 9679), SHOT = !!arg('shot', false), ALL = !!arg('all', false), JOBS = +arg('jobs', 8);
const ONLY = arg('only', null) ? String(arg('only')).split(',') : null;
const OUT = path.resolve(arg('out', path.join(ROOT, 'docs', '監査_指示79の画像', 'gear')));
const SIZES = [[1920, 1080], [1280, 720]];

/**
 * ふだんの部屋の TV に出る場面か。
 * - 文化祭の場面（fes2-…・fes-tv）は ⚙ が出ないので除く。ただしクイズ解除の解除中（fes2-tv-play…）は、ふだんの部屋も同じ画面を使う（bombV2Room）
 * - 動きの途中を撮るための場面（-film-・-play で終わる物）は、終わりの形が同じ場面と重なるので除く
 * - 「次のゲームが決まった」の幕（dec-tv）は ⚙ の上にかぶさる重なりなので除く（⚙ が見えない）
 */
const 要る = (s) => s.kind === 'tv' && !/-film-|flight-play$|-fes$/.test(s.id) && s.id !== 'dec-tv' &&
  (/^fes2-tv-play/.test(s.id) || !/^fes/.test(s.id));

const 測る = `(function(){
  var scr=document.querySelector('.screen.active'), gear=document.getElementById('floatingGearBtn'), g=gear.getBoundingClientRect(), out=[];
  function 当たる(r){ if(window.__全部) return r.width>0.5&&r.height>0.5; return r.width>0.5&&r.height>0.5&&r.left<g.right-0.5&&r.right>g.left+0.5&&r.top<g.bottom-0.5&&r.bottom>g.top+0.5; }
  function 見える(e){ for(var x=e;x&&x!==scr.parentElement;x=x.parentElement){ var c=getComputedStyle(x); if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05) return false; } return true; }
  function 足す(kind,r,what){ out.push({kind:kind,what:what,x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}); }
  var 字の数=0, w=document.createTreeWalker(scr,NodeFilter.SHOW_TEXT), n;
  while((n=w.nextNode())){
    var p=n.parentElement; if(!n.nodeValue.trim()||!p||p.closest('.v2-bg,.v2-nr,script,style')) continue;
    if(!見える(p)) continue; 字の数++;
    var rg=document.createRange(); rg.selectNodeContents(n);
    [].forEach.call(rg.getClientRects(),function(r){ if(当たる(r)) 足す(p.closest('.v2-cd')?'時計':'字',r,n.nodeValue.trim().slice(0,20)); });
  }
  [].forEach.call(scr.querySelectorAll('*'),function(e){
    if(e.closest('.v2-bg,.v2-nr,.v2-q2tv .v2-q2hops,.v2-sogalaxy')||e.classList.contains('v2-tvc')||e.classList.contains('v2-safe')) return;
    var r=e.getBoundingClientRect(); if(!当たる(r)||!見える(e)) return;
    var c=getComputedStyle(e), 名=(e.getAttribute('class')||e.tagName)+'';
    if(e.closest('.v2-tqr')){ if(e.classList.contains('v2-tqr')) 足す('QR',r,名); return; }
    if(e.tagName==='IMG'||(e.tagName==='svg')) return 足す('絵',r,名);
    if(r.width*r.height>innerWidth*innerHeight*0.4) return;   // 背景の幕（暗くする層・星空）は、⚙ が上に乗っていても読む物をかくさない
    if((c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.backgroundImage!=='none'||parseFloat(c.borderTopWidth)>0)) 足す('箱',r,名);
  });
  var top=document.elementFromPoint((g.left+g.right)/2,(g.top+g.bottom)/2);
  return { 画面:scr.id, gear:{x:Math.round(g.left),y:Math.round(g.top),w:Math.round(g.width),h:Math.round(g.height)}, 押せる:!!top&&gear.contains(top), 中:g.left>=0&&g.top>=0&&g.right<=innerWidth&&g.bottom<=innerHeight, 字の数:字の数, 重なり:out };
})()`;
/** ⚙ を出す（見本データの部屋は TV としてつながっていないので、goTo が出すのと同じ物＝⚙ と印をここで付ける）。
 *  演出「なし」の時は、印で変わる値が1コマおくれて効く（ごく短い transition）ので、2コマ待ってから測る */
const 出す = "new Promise(function(res){ document.getElementById('floatingGearBtn').style.display='block'; document.getElementById('app').classList.toggle('has-tv-gear'," + !arg('before', false) + "); var s=document.querySelector('.screen.active'); V2.fitTv(s); V2.relayout(s); requestAnimationFrame(function(){ requestAnimationFrame(function(){ setTimeout(function(){ res(s.id); }, 30); }); }); })";

module.exports = { 測る };   // 通しの道具（tools/home-play3.js）が、本物の部屋の TV で同じ物差しを当てる
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const list = SCENES.filter(要る).filter((s) => !ONLY || ONLY.some((p) => s.id.indexOf(p) === 0));
  const 仕事 = [].concat(...SIZES.map(([w, h]) => list.map((s) => ({ w, h, s }))));
  const 全部 = 仕事.length;
  const server = await 配り手(PORT);
  const b = await launch({ port: CDP });
  const 記録 = [];
  let bad = 0, 失敗 = 0, 自己 = 0;
  /** 1枚のページが、仕事を1つずつ取って測る（JOBS 枚を並べる。1分ほどで終わる） */
  async function 係(k) {
    const dev = await b.newDevice('TV' + k, { width: SIZES[0][0], height: SIZES[0][1], mobile: false, deviceScaleFactor: 1 });
    // 物差しの確かめは、ページごとに1回（⚙ をいちばん大きい字の上へ動かすと「字」に当たると言うか）
    let 確かめた = false, j;
    while ((j = 仕事.shift())) {
      const { w, h, s } = j;
      try {
        await dev.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        await 開く(dev, PORT, s, { freeze: 47, fx: 'skip' });
        await dev.ev(出す);
        if (!確かめた) {
          const r = await dev.ev("(function(){ var g=document.getElementById('floatingGearBtn'), t=[].slice.call(document.querySelectorAll('.screen.active .v2-safe *')).filter(function(e){ return !e.children.length && e.textContent.trim() && e.offsetParent; })[0].getBoundingClientRect(), a=g.getAttribute('style'), p=g.offsetParent.getBoundingClientRect(); g.style.setProperty('left',(t.left-p.left)+'px','important'); g.style.setProperty('right','auto','important'); g.style.setProperty('top',(t.top-p.top)+'px','important'); g.style.setProperty('bottom','auto','important'); var out=" + 測る + "; g.setAttribute('style',a); return out; })()");
          if (!r.重なり.some((x) => x.kind === '字' || x.kind === '時計')) throw new Error('物差しが効いていません（字の上に置いても重なりと言わない）');
          確かめた = true; 自己++;
        }
        const m = await dev.ev(測る);
        if (!m.字の数) throw new Error('字が1つも見えません（場面が描けていない）');
        const ng = m.重なり.length || !m.押せる || !m.中;
        if (ng) bad++;
        if (ng) console.log('✖ ' + w + ' ' + s.id + ' ' + (m.押せる ? '' : '押せない ') + (m.中 ? '' : '画面の外 ') + m.重なり.map((x) => x.kind + '「' + x.what + '」').slice(0, 5).join(' '));
        記録.push(Object.assign({ 場面: s.id, 大きさ: w + 'x' + h }, m, ALL ? { 全部: (await dev.ev('(window.__全部=true,' + 測る.replace(/;$/, '') + ')')).重なり } : {}));
        if (ALL) await dev.ev('(window.__全部=false,1)');
        if (SHOT) await dev.shot(path.join(OUT, w + '-' + s.id + '.png'));
      } catch (e) { 失敗++; console.log('！ ' + w + ' ' + s.id + ' 測れません：' + e.message); }
    }
    await dev.close();
  }
  try {
    await Promise.all(Array.from({ length: Math.min(JOBS, 全部) }, (_, k) => 係(k + 1)));
  } finally {
    記録.sort((x, y) => (x.大きさ + x.場面 < y.大きさ + y.場面 ? -1 : 1));
    fs.writeFileSync(path.join(OUT, '記録.json'), JSON.stringify(記録));
    await b.close(); server.close();
  }
  const だめ = bad || 失敗 || !自己 || 記録.length !== 全部;
  console.log((だめ ? '✖' : '○') + ' ⚙ の重なり ' + bad + '／測った ' + 記録.length + '（場面 ' + list.length + ' × 大きさ ' + SIZES.length + '）・測れなかった ' + 失敗 + '・物差しの確かめ ' + 自己 + '回');
  process.exit(だめ ? 1 : 0);
})();
