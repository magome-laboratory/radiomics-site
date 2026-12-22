/* ============================================================================
 * site.js — Radiomics大全 共通スクリプト
 *  - MathJax (tex-svg) のロードと設定（右クリックメニュー＋クリックでLaTeXコピー）
 *  - 共有ナビゲーション生成（nav.sticky-nav[data-active] / 特徴量グループのみ）
 *  - 共有フッター注入（footer.site-footer[data-refs]）
 *  - qualifyTable(): 比較表の数値を「小／中／大」の定性表現に変換する共有ヘルパ
 * ========================================================================== */

/* ---- MathJax 設定（ロード前に定義） ---- */
window.MathJax = {
  tex: { inlineMath: [['\\(', '\\)']], displayMath: [['\\[', '\\]'], ['$$', '$$']] },
  svg: { fontCache: 'global' },
  loader: { load: ['ui/menu'] },               /* 右クリックメニュー（コピー機能）を有効化 */
  options: {
    skipHtmlTags: ['script', 'noscript', 'style', 'textarea'],
    menuOptions: { settings: { inTabOrder: true } }
  }
};
(function () {
  if (!/\\[(\[]/.test(document.body.textContent)) return;   /* 数式のないページでは読み込まない */
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js';
  s.async = true; s.id = 'MathJax-script';
  document.head.appendChild(s);
})();

/* ---- 数式をマウスでコピー（クリックでLaTeXソースをコピー） ---- */
function texForContainer(c) {
  try {
    var list = MathJax && MathJax.startup && MathJax.startup.document && MathJax.startup.document.math;
    if (!list) return null;
    for (var item of list) {
      var root = item.typesetRoot;
      if (!root) continue;
      if (root === c || (root.contains && root.contains(c)) || (c.contains && c.contains(root))) {
        return item.math;
      }
    }
  } catch (e) { /* noop */ }
  return null;
}
function copyText(txt) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(txt).then(function () { return true; }, function () { return fallbackCopy(txt); });
  }
  return Promise.resolve(fallbackCopy(txt));
}
function fallbackCopy(txt) {
  try {
    var ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) { return false; }
}
var _toastTimer = null;
function showToast(msg) {
  var t = document.getElementById('mj-toast');
  if (!t) { t = document.createElement('div'); t.id = 'mj-toast'; t.className = 'mj-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1600);
}
function copyFromContainer(c) {
  var tex = texForContainer(c);
  if (!tex) return;
  copyText(tex.trim()).then(function (ok) {
    showToast(ok ? '数式（LaTeX）をコピーしました' : 'コピーできませんでした');
  });
}
function initFormulaCopy() {
  document.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('mjx-container') : null;
    if (c) copyFromContainer(c);
  });
  /* キーボード操作: フォーカス中の数式で Enter / Space */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var a = document.activeElement;
    if (a && a.tagName && a.tagName.toLowerCase() === 'mjx-container') {
      e.preventDefault();
      copyFromContainer(a);
    }
  });
}

/* ---- サイト構成（特徴量グループ — IBSI ドキュメント記載順） ---- */
var SITE_PAGES = [
  { href: './',                  label: 'ホーム',       key: 'home' },
  { href: 'radiomics_basics.html',label: '入門',        key: 'basics' },
  { href: 'radiomics_features.html',label: '一覧',      key: 'features' },
  { href: 'radiomics_shape.html',label: '形状',         key: 'shape' },
  { href: 'radiomics_intensity_stats.html',      label: '強度統計',     key: 'firstorder' },
  { href: 'radiomics_ih.html',   label: 'ヒストグラム', key: 'ih' },
  { href: 'radiomics_glcm.html', label: 'GLCM',         key: 'glcm' },
  { href: 'radiomics_glrlm.html',label: 'GLRLM',        key: 'glrlm' },
  { href: 'radiomics_glszm.html',label: 'GLSZM',        key: 'glszm' },
  { href: 'radiomics_gldzm.html',label: 'GLDZM',        key: 'gldzm' },
  { href: 'radiomics_ngtdm.html',label: 'NGTDM',        key: 'ngtdm' },
  { href: 'radiomics_ngldm.html',label: 'NGLDM',        key: 'ngldm' }
];
/* 公開済みのグループのみナビに表示 */
var SITE_LIVE = { home:1, basics:1, features:1, shape:1, firstorder:1, ih:1, glcm:1, glrlm:1, glszm:1, gldzm:1, ngtdm:1, ngldm:1 };

function buildNav() {
  var nav = document.querySelector('nav.sticky-nav');
  if (!nav) return;
  var active = nav.getAttribute('data-active') || '';
  /* 静的リンクが既に書かれているページでは active 付与のみ行う
   * （リンクを静的HTMLに持たせて検索エンジンにクロールさせるため。SEO対応） */
  if (nav.querySelector('a')) {
    var map = {};
    SITE_PAGES.forEach(function (p) { map[p.href] = p.key; });
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
      if (map[a.getAttribute('href')] === active) {
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
        nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;   /* 狭い画面では横スクロールなので、現在地を見せる */
      }
    });
    syncScrollPadding(nav);
    return;
  }
  var html = '';
  SITE_PAGES.forEach(function (p) {
    if (!SITE_LIVE[p.key]) return;
    html += '<a href="' + p.href + '"' +
      (p.key === active ? ' class="active" aria-current="page"' : '') + '>' + p.label + '</a>';
  });
  /* ページ内見出しへのアンカーは表示しない（特徴量グループ間の移動のみ） */
  nav.innerHTML = html;
  syncScrollPadding(nav);
}

/* ナビは flex-wrap で幅により2〜4段に折り返す。CSS の固定 scroll-padding-top では
 * 狭い画面でアンカー先の見出しが sticky ナビの裏に隠れるため、実高に追従させる。 */
function syncScrollPadding(nav) {
  if (!nav) return;
  var apply = function () {
    document.documentElement.style.scrollPaddingTop = (nav.offsetHeight + 8) + 'px';
    document.documentElement.style.setProperty('--nav-h', nav.offsetHeight + 'px');
  };
  apply();
  if (window.ResizeObserver) new ResizeObserver(apply).observe(nav);
  window.addEventListener('resize', apply);
}

function buildFooter() {
  var f = document.querySelector('footer.site-footer');
  if (!f) return;
  var refs = f.getAttribute('data-refs') || '';
  f.innerHTML =
    '<div class="ft-inner">' +
      '<div class="ft-lab">駒澤大学 医療健康科学部 馬込研究室</div>' +
      '<div>本サイト「Radiomics大全」は馬込研究室が教育目的で作成しています ・ ' +
      '<a href="https://magome.wixsite.com/laboratory" target="_blank" rel="noopener">研究室ウェブサイト</a></div>' +
      '<div class="ft-disc">⚠ 内容には一部誤りが含まれている可能性があります。発見した誤りは随時修正していく予定です。' +
      '本サイトの情報は教育・参考目的であり、計算値の正確性を保証するものではありません。</div>' +
      (refs ? '<div class="ft-refs">参考: ' + refs + '</div>' : '') +
      '<div class="ft-act"><button type="button" id="ftShare">このページを共有</button><button type="button" id="ftCite">引用情報をコピー</button>' +
      '<a href="https://github.com/magome-laboratory/radiomics-site/issues" target="_blank" rel="noopener">誤りを報告する（GitHub）</a></div>' +
      '<div class="ft-copy">© 2026- Magome Laboratory, All Rights Reserved.</div>' +
    '</div>';
  document.getElementById('ftShare').addEventListener('click', function () {
    if (navigator.share) { navigator.share({ title: document.title, url: location.href }).catch(function () {}); return; }
    copyText(location.href).then(function (ok) { showToast(ok ? 'URLをコピーしました' : 'コピーできませんでした'); });
  });
  document.getElementById('ftCite').addEventListener('click', function () {
    var t = '駒澤大学 馬込研究室「' + document.title.replace(/^Radiomics大全 \| | \| Radiomics大全$/, '') + '」Radiomics大全. ' + location.href.split(/[?#]/)[0] + '（参照日: ' + new Date().toLocaleDateString('ja-JP') + '）';
    copyText(t).then(function (ok) { showToast(ok ? '引用情報をコピーしました' : 'コピーできませんでした'); });
  });
}

/* ---- 比較表を「小／中／大」の定性表現へ変換する共有ヘルパ ----
 * table     : <table> 要素（thead + tbody、1行=1特徴量、列=各パターン）
 * opt.skipCols : 先頭の見出し列数（既定1）
 * opt.legend   : 凡例を自動挿入するか（既定true）
 * 各行ごとに、パターン間で相対比較し 小/中/大 を割り当てる。
 * 実際の数値は各セルの title 属性（マウスオーバー）で確認できる。 */
function fmtNum(v) {
  if (!isFinite(v)) return '';
  var a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) return v.toExponential(3);
  return (Math.round(v * 1e4) / 1e4).toString();
}
function qualifyTable(table, opt) {
  if (!table) return;
  opt = opt || {};
  var skip = opt.skipCols != null ? opt.skipCols : 1;
  var labels = opt.labels || ['小', '中', '大'];
  var classes = ['q-low', 'q-mid', 'q-high'];
  var tb = table.tBodies[0];
  if (!tb) return;
  Array.prototype.forEach.call(tb.rows, function (row) {
    var cells = Array.prototype.slice.call(row.cells, skip);
    var nums = cells.map(function (c) {
      var t = c.getAttribute('data-val');
      if (t === null || t === undefined) t = c.textContent;
      return parseFloat(String(t).replace(/[, 　]/g, ''));
    });
    var valid = nums.filter(function (v) { return isFinite(v); });
    if (valid.length < 2) return;
    var mn = Math.min.apply(null, valid), mx = Math.max.apply(null, valid);
    var span = mx - mn;
    var scale = Math.max(Math.abs(mx), Math.abs(mn), 1e-12);
    var flat = (span <= 1e-12 || span / scale < 0.02);
    cells.forEach(function (c, i) {
      var v = nums[i];
      if (!isFinite(v)) return;
      if (flat) { c.innerHTML = '<span class="qchip q-na" title="' + fmtNum(v) + '">同程度<span class="sr-only">（値 ' + fmtNum(v) + '）</span></span>'; return; }
      var t = (v - mn) / span;                  // 0(最小)..1(最大)
      var col = 'rgb(' + Math.round(70 + 165 * t) + ',' + Math.round(140 - 45 * t) + ',' + Math.round(215 - 160 * t) + ')';
      var lab = (mx - v <= scale * 1e-12) ? '<span class="qbar-lab mx">最大</span>' : (v - mn <= scale * 1e-12) ? '<span class="qbar-lab mn">最小</span>' : '';
      c.innerHTML = '<span class="qbar" title="' + fmtNum(v) + '"><span class="qbar-fill" style="width:' + Math.max(4, t * 100).toFixed(0) + '%;background:' + col + '"></span>' + lab + '<span class="sr-only">値 ' + fmtNum(v) + '</span></span>';
    });
  });
  if (opt.legend !== false && table.parentNode && !table.parentNode.querySelector('.q-legend')) {
    var lg = document.createElement('div');
    lg.className = 'q-legend';
    lg.innerHTML = 'バーは、その行（特徴量）の中での相対的な大きさです（<span style="color:#3a6fc4;font-weight:700">短い・青＝小</span>、<span style="color:#c0392b;font-weight:700">長い・赤＝大</span>）。' +
      '<span class="q-legnote">セルをタップ（PCではマウスを乗せる）と実際の数値が表示されます</span>';
    table.parentNode.insertBefore(lg, table);
  }
}

/* ============================================================================
 * 特徴量の表示ヘルパ（全ページ共通）
 *  - 特徴量名は「略称（あれば）＋ 日本語 ＋ 英語」を全箇所で統一表示
 *  - 実測値パネルは値の下にインタラクティブな横バー（パターン間の相対量）
 *  - 解説カードは各ページのHTMLに直接書いてある（tools/features.json から tools/build.py で生成）
 *  EXPLAIN の各要素: { ab(略称), jp(日本語), en(英語=エンジンキー) }
 * ========================================================================== */
/* 略称が英語名と異なる時だけ略称を前置（重複表示を避ける） */
function fAbbr(e) { return (e.ab && e.ab !== e.en) ? '<b class="f-ab">' + e.ab + '</b> ' : ''; }
/* 比較表・パネル用の名称セル（日本語 + 英語、略称があれば前置） */
function featNameInline(e) { return fAbbr(e) + e.jp + '<span class="cmp-en">' + e.en + '</span>'; }

/* 実測値パネルを生成（値 + アニメーションバー付き） */
function buildFeatPanel(panelId, EXPLAIN) {
  var host = document.getElementById(panelId); if (!host) return;
  host.innerHTML = EXPLAIN.map(function (e) {
    return '<div class="feat-val">' +
      '<span class="fname">' + fAbbr(e) + e.jp + '<span class="en">' + e.en + '</span></span>' +
      '<span class="fval" data-k="' + e.en + '">—</span>' +
      '<div class="fbar"><i></i></div></div>';
  }).join('');
}

function toggleFormula(btn) {
  var b = btn.nextElementSibling;
  b.classList.toggle('open');
  var open = b.classList.contains('open');
  btn.textContent = open ? '数式を閉じる' : '数式を見る';
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

/* パターン別の特徴量オブジェクト配列から、各特徴量の最小・最大を求める */
function computeRanges(objs) {
  var r = {};
  objs.forEach(function (o) {
    for (var k in o) {
      var v = o[k];
      if (typeof v !== 'number' || !isFinite(v)) continue;
      if (!r[k]) r[k] = { min: v, max: v };
      else { if (v < r[k].min) r[k].min = v; if (v > r[k].max) r[k].max = v; }
    }
  });
  return r;
}
/* 実測値パネルのバー幅を、その特徴量の取りうる範囲に対する相対位置で更新 */
function applyBars(panelId, fobj, ranges) {
  document.querySelectorAll('#' + panelId + ' .feat-val').forEach(function (cell) {
    var fv = cell.querySelector('.fval'), bar = cell.querySelector('.fbar > i');
    if (!fv || !bar) return;
    var k = fv.getAttribute('data-k'), r = ranges && ranges[k], v = fobj ? fobj[k] : NaN;
    if (!r || typeof v !== 'number' || !isFinite(v) || r.max <= r.min) { bar.style.width = '0%'; return; }
    var t = (v - r.min) / (r.max - r.min);
    t = Math.max(0, Math.min(1, t));
    bar.style.width = (t * 100).toFixed(1) + '%';
  });
}

/* 比較表のセルをタップしたら数値を出す（タッチ端末には title の吹き出しがないため） */
function initCellTap() {
  document.addEventListener('click', function (e) {
    var td = e.target.closest ? e.target.closest('.cmp-table td') : null;
    var q = td && td.querySelector('.qbar,.qchip');
    if (q && q.title) showToast('値: ' + q.title);
  });
}

document.addEventListener('DOMContentLoaded', function () { buildNav(); buildFooter(); initFormulaCopy(); initCellTap(); });
