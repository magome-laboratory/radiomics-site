/* ============================================================================
 * site.js — Radiomics大全 共通スクリプト
 *  - MathJax (tex-svg) のロードと設定（右クリックメニュー＋クリックでLaTeXコピー）
 *  - 共有ナビゲーション生成（nav.sticky-nav[data-active] / 特徴量グループのみ）
 *  - 共有フッター注入（footer.site-footer[data-refs]）
 *  - qualifyTable(): 比較表の数値を「小／中／大」の定性表現に変換する共有ヘルパ
 *  - 英語ページ（<html lang="en">）では、i18n(日本語, 英語) で書いた文言がすべて英語になる
 * ========================================================================== */

/* ---- 表示言語 ---- */
var SITE_EN = /^en/i.test(document.documentElement.lang);
function i18n(ja, en) { return SITE_EN ? en : ja; }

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
function showToast(msg, ms) {
  var t = document.getElementById('mj-toast');
  if (!t) { t = document.createElement('div'); t.id = 'mj-toast'; t.className = 'mj-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 1600);
}
function copyFromContainer(c) {
  var tex = texForContainer(c);
  if (!tex) return;
  copyText(tex.trim()).then(function (ok) {
    showToast(ok ? i18n('数式（LaTeX）をコピーしました', 'LaTeX copied') : i18n('コピーできませんでした', 'Could not copy'));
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
var SITE_PAGES = SITE_EN ? [
  { href: './',               label: 'Home',         key: 'home' },
  { href: 'basics.html',      label: 'Intro',        key: 'basics' },
  { href: 'features.html',    label: 'Features',     key: 'features' },
  { href: 'shape.html',       label: 'Shape',        key: 'shape' },
  { href: 'first-order.html', label: 'First-order',  key: 'firstorder' },
  { href: 'histogram.html',   label: 'Histogram',    key: 'ih' },
  { href: 'glcm.html',        label: 'GLCM',         key: 'glcm' },
  { href: 'glrlm.html',       label: 'GLRLM',        key: 'glrlm' },
  { href: 'glszm.html',       label: 'GLSZM',        key: 'glszm' },
  { href: 'gldzm.html',       label: 'GLDZM',        key: 'gldzm' },
  { href: 'ngtdm.html',       label: 'NGTDM',        key: 'ngtdm' },
  { href: 'ngldm.html',       label: 'NGLDM',        key: 'ngldm' }
] : [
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
      '<div class="ft-lab">' + i18n('駒澤大学 医療健康科学部 馬込研究室', 'Magome Laboratory, Komazawa University') + '</div>' +
      '<div>' + i18n('本サイト「Radiomics大全」は馬込研究室が教育目的で作成しています ・ ', 'Radiomics Decoded is made by Magome Laboratory for teaching · ') +
      '<a href="https://magome.wixsite.com/laboratory" target="_blank" rel="noopener">' + i18n('研究室ウェブサイト', 'Laboratory website') + '</a></div>' +
      '<div class="ft-disc">' + i18n('⚠ 内容には一部誤りが含まれている可能性があります。発見した誤りは随時修正していく予定です。' +
      '本サイトの情報は教育・参考目的であり、計算値の正確性を保証するものではありません。',
      '⚠ This page may contain errors, and we correct them as we find them. ' +
      'It is meant for education and reference, and we do not guarantee that the calculated values are accurate.') + '</div>' +
      (refs ? '<div class="ft-refs">' + i18n('参考: ', 'References: ') + refs + '</div>' : '') +
      '<div class="ft-act"><button type="button" id="ftShare">' + i18n('このページを共有', 'Share this page') + '</button><button type="button" id="ftCite">' + i18n('引用情報をコピー', 'Copy citation') + '</button>' +
      '<a href="https://github.com/magome-laboratory/radiomics-site/issues" target="_blank" rel="noopener">' + i18n('誤りを報告する（GitHub）', 'Report an error (GitHub)') + '</a></div>' +
      '<div class="ft-copy">© 2026- Magome Laboratory, Komazawa University<br>' +
      i18n('特に断りのないかぎり、本サイトの内容は <a href="https://creativecommons.org/licenses/by/4.0/deed.ja" target="_blank" rel="license noopener">CC BY 4.0</a> で公開しています。出典とライセンス名（CC BY 4.0）を示せば、授業・発表・資料などに、商用も含めて自由に使えます。変更した場合は、その旨も書いてください。',
      'Unless otherwise noted, content is licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="license noopener">CC BY 4.0</a>. You are free to reuse and adapt it, including commercially, if you credit the source, link to the license and say if you made changes.') + '</div>' +
    '</div>';
  document.getElementById('ftShare').addEventListener('click', function () {
    var s = window.pageShare ? window.pageShare() : {}, url = s.url || location.href;   /* 特徴量一覧では、今の検索語を付けたURLにする */
    if (navigator.share) { navigator.share({ title: document.title, url: url }).then(function () { if (s.note) showToast(s.note, 4000); }).catch(function () {}); return; }
    copyText(url).then(function (ok) { showToast(ok ? i18n('URLをコピーしました', 'Link copied') + (s.note ? i18n('。', '. ') + s.note : '') : i18n('コピーできませんでした', 'Could not copy'), s.note ? 4000 : 0); });
  });
  document.getElementById('ftCite').addEventListener('click', function () {
    var url = location.href.split(/[?#]/)[0];
    var t = SITE_EN ? 'Magome Laboratory, Komazawa University. "' + document.title + '". Radiomics Decoded. ' + url + ' (accessed ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '). CC BY 4.0.'
      : '駒澤大学 馬込研究室「' + document.title.replace(/^Radiomics大全 \| | \| Radiomics大全$/, '') + '」Radiomics大全. ' + url + '（参照日: ' + new Date().toLocaleDateString('ja-JP') + '）CC BY 4.0';
    copyText(t).then(function (ok) { showToast(ok ? i18n('引用情報をコピーしました', 'Citation copied') : i18n('コピーできませんでした', 'Could not copy')); });
  });
}

/* ---- 数値の表示 ---- */
/* 1.53×10⁻⁵ の形にする */
function sciNum(v, digits) {
  var p = v.toExponential(digits).split('e');
  return p[0] + '×10' + p[1].replace('+', '').replace(/[-0-9]/g, function (c) { return c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]; });
}
/* 絶対値が0.001未満の値。0.0000 と丸めると本当の0と区別できないので指数で書く（1e-11未満は計算誤差とみなして0。実験台で出る意味のある最小値は 6e-8 ほど） */
function tinyNum(v) { return Math.abs(v) < 1e-11 ? '0' : sciNum(v, 2); }
function fmtNum(v) {
  if (!isFinite(v)) return '';
  var a = Math.abs(v);
  if (a < 1e-11) return '0';
  if (a < 1e-3 || a >= 1e5) return sciNum(v, 3);
  return (Math.round(v * 1e4) / 1e4).toString();
}
/* ---- 比較表を「小／中／大」の定性表現へ変換する共有ヘルパ ----
 * table     : <table> 要素（thead + tbody、1行=1特徴量、列=各パターン）
 * opt.skipCols : 先頭の見出し列数（既定1）
 * opt.legend   : 凡例を自動挿入するか（既定true）
 * 各行ごとに、パターン間で相対比較し 小/中/大 を割り当てる。
 * 実際の数値は各セルの title 属性（マウスオーバー）で確認できる。 */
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
      if (flat) { c.innerHTML = '<span class="qchip q-na" title="' + fmtNum(v) + '">' + i18n('同程度', 'Same') + '<span class="sr-only">' + i18n('（値 ' + fmtNum(v) + '）', ' (value ' + fmtNum(v) + ')') + '</span></span>'; return; }
      var t = (v - mn) / span;                  // 0(最小)..1(最大)
      var col = 'rgb(' + Math.round(70 + 165 * t) + ',' + Math.round(140 - 45 * t) + ',' + Math.round(215 - 160 * t) + ')';
      var lab = (mx - v <= scale * 1e-12) ? '<span class="qbar-lab mx">' + i18n('最大', 'max') + '</span>' : (v - mn <= scale * 1e-12) ? '<span class="qbar-lab mn">' + i18n('最小', 'min') + '</span>' : '';
      c.innerHTML = '<span class="qbar" title="' + fmtNum(v) + '"><span class="qbar-fill" style="width:' + Math.max(4, t * 100).toFixed(0) + '%;background:' + col + '"></span>' + lab + '<span class="sr-only">' + i18n('値 ', 'value ') + fmtNum(v) + '</span></span>';
    });
  });
  if (opt.legend !== false && table.parentNode && !table.parentNode.querySelector('.q-legend')) {
    var lg = document.createElement('div');
    lg.className = 'q-legend';
    lg.innerHTML = i18n('バーは、その行（特徴量）の中での相対的な大きさです（<span style="color:#3a6fc4;font-weight:700">短い・青＝小</span>、<span style="color:#c0392b;font-weight:700">長い・赤＝大</span>）。色は大小だけを示し、良い・悪いを意味しません。' +
      '<span class="q-legnote">セルをタップ（PCではマウスを乗せる）と実際の数値が表示されます</span>',
      'Each bar compares one feature across the patterns (<span style="color:#3a6fc4;font-weight:700">short, blue = low</span>; <span style="color:#c0392b;font-weight:700">long, red = high</span>). High and low do not mean good or bad. ' +
      '<span class="q-legnote">Tap a cell, or hover over it, to see the number.</span>');
    table.parentNode.insertBefore(lg, table);
  }
}

/* ============================================================================
 * 特徴量の表示ヘルパ（全ページ共通）
 *  - 特徴量名は「略称（あれば）＋ 日本語 ＋ 英語」を全箇所で統一表示
 *  - 実測値パネルは値の下にインタラクティブな横バー（パターン間の相対量）
 *  - 解説カードは各ページのHTMLに直接書いてある（tools/features.json から tools/build.py で生成）
 *  EXPLAIN の各要素: { ab(略称), jp(日本語), en(英語=エンジンキー) }
 *  英語ページでは { en, py(PyRadiomicsの名前) }。英語名の下に PyRadiomics の名前を添える
 * ========================================================================== */
/* 略称が英語名と異なる時だけ略称を前置（重複表示を避ける） */
function fAbbr(e) { return (e.ab && e.ab !== e.en) ? '<b class="f-ab">' + e.ab + '</b> ' : ''; }
/* 比較表・パネル用の名称セル（日本語 + 英語、略称があれば前置） */
function featNameInline(e) { return featName(e, 'cmp-en'); }
function featName(e, sub) { return i18n(fAbbr(e) + e.jp, e.en) + '<span class="' + sub + '">' + i18n(e.en, (e.py || '').replace(/([a-z])(?=[A-Z])/g, '$1<wbr>')) + '</span>'; }   /* PyRadiomicsの長い名前は、単語の切れ目で折り返せるようにする */

/* 実測値パネルを生成（値 + アニメーションバー付き） */
function buildFeatPanel(panelId, EXPLAIN) {
  var host = document.getElementById(panelId); if (!host) return;
  host.innerHTML = EXPLAIN.map(function (e) {
    return '<div class="feat-val">' +
      '<span class="fname">' + featName(e, 'en') + '</span>' +
      '<span class="fval" data-k="' + e.en + '">—</span>' +
      '<div class="fbar"><i></i></div></div>';
  }).join('');
}

function toggleFormula(btn) {
  var b = btn.nextElementSibling;
  b.classList.toggle('open');
  var open = b.classList.contains('open');
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;   // 「数式を見る」または「数式と補足を見る」
  btn.textContent = open ? i18n('閉じる', 'Hide') : btn.dataset.label;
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
/* 実測値パネルのバー幅を、その特徴量の取りうる範囲に対する相対位置で更新する。
 * 範囲を超えた値は、棒の端に濃い印を付ける。notes に { キー: 説明 } を渡すと、棒の代わりに説明を出す */
function applyBars(panelId, fobj, ranges, notes) {
  document.querySelectorAll('#' + panelId + ' .feat-val').forEach(function (cell) {
    var fv = cell.querySelector('.fval'), bar = cell.querySelector('.fbar > i');
    if (!fv || !bar) return;
    var k = fv.getAttribute('data-k'), r = ranges && ranges[k], v = fobj ? fobj[k] : NaN;
    var box = bar.parentNode, note = (notes && notes[k]) || '', nt = cell.querySelector('.fnote');
    box.classList.remove('over', 'under'); box.hidden = !!note;
    if (note && !nt) { nt = document.createElement('span'); nt.className = 'fnote'; cell.appendChild(nt); }
    if (nt) nt.textContent = note;
    if (!r || typeof v !== 'number' || !isFinite(v) || r.max <= r.min) { bar.style.width = '0%'; return; }
    var t = (v - r.min) / (r.max - r.min);
    if (t > 1 + 1e-9) box.classList.add('over'); else if (t < -1e-9) box.classList.add('under');
    t = Math.max(0, Math.min(1, t));
    bar.style.width = (t * 100).toFixed(1) + '%';
  });
}

/* 比較表のセルをタップしたら数値を出す（タッチ端末には title の吹き出しがないため） */
function initCellTap() {
  document.addEventListener('click', function (e) {
    var td = e.target.closest ? e.target.closest('.cmp-table td') : null;
    var q = td && td.querySelector('.qbar,.qchip');
    if (q && q.title) showToast(i18n('値: ', 'Value: ') + q.title);
  });
}

/* 言語の切り替え。いま開いている項目（#contrast など）を、もう一方の言語でも開く（id は日英で同じ） */
function initLangSwitch() {
  var a = document.querySelector('a.lang-sw');
  if (a) a.addEventListener('click', function () { a.href = a.getAttribute('href').split('#')[0] + location.hash; });
}

document.addEventListener('DOMContentLoaded', function () { initLangSwitch(); buildNav(); buildFooter(); initFormulaCopy(); initCellTap(); });
