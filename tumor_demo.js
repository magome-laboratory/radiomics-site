/* ============================================================================
 * tumor_demo.js — 合成腫瘍のデモ（トップページと入門ページで共用）
 * © Magome Laboratory, Komazawa University. CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
 *   値は中央の36×36画素を、輝度0〜255を32段階に離散化して ibsi_engine.js で計算する。
 *   範囲を固定するのは、均一な画像が32段階に引き伸ばされてエントロピーが高止まりするのを防ぐため。
 * ========================================================================== */
(function () {
  'use strict';
  var N = 64, P = 36, OFF = (N - P) / 2;
  function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* 円形の腫瘍。het(0..1) で内部の不均一性を変える */
  function make(het, seed) {
    var r = rng(seed), img = new Float64Array(N * N), blobs = [];
    for (var b = 0; b < 14; b++) blobs.push({ x: 8 + r() * 48, y: 8 + r() * 48, s: 2 + r() * 4.5, a: (r() < 0.5 ? -1 : 1) * (30 + r() * 55) });
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = x - 32, dy = y - 32, d = Math.sqrt(dx * dx + dy * dy), v;
      if (d < 26) {
        var m = 0;
        for (var k = 0; k < blobs.length; k++) {
          var bx = x - blobs[k].x, by = y - blobs[k].y;
          m += blobs[k].a * Math.exp(-(bx * bx + by * by) / (2 * blobs[k].s * blobs[k].s));
        }
        v = 150 - d * 0.6 + het * m + (r() - 0.5) * (6 + 20 * het);
      } else {
        v = 34 + (r() - 0.5) * 10;
        if (d < 28) v = 80;
      }
      img[y * N + x] = clamp(v);
    }
    return img;
  }
  function draw(id, img, n) {
    var c = document.getElementById(id); if (!c) return;
    n = n || N; c.width = n; c.height = n;
    var ctx = c.getContext('2d'), im = ctx.createImageData(n, n);
    for (var i = 0; i < n * n; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = clamp(img[i]); im.data[i * 4 + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  function patch(img) {
    var out = new Float64Array(P * P);
    for (var y = 0; y < P; y++) for (var x = 0; x < P; x++) out[y * P + x] = img[(y + OFF) * N + x + OFF];
    return out;
  }
  function features(p) {
    var r = IBSI.computeAll2D(p, P, P, 32, { min: 0, max: 255 });
    return { entropy: r.ih['Entropy'], contrast: r.glcm['Contrast'] };
  }
  function set(id, t) { var e = document.getElementById(id); if (e) e.textContent = t; }

  /* スライダー: #hetSlider → #demoCanvas / #dvEnt / #dvCon */
  function slider() {
    var s = document.getElementById('hetSlider'); if (!s) return;
    function update() {
      var img = make(s.value / 100, 1234), f = features(patch(img));
      draw('demoCanvas', img); set('dvEnt', f.entropy.toFixed(2)); set('dvCon', f.contrast.toFixed(1));
    }
    s.addEventListener('input', update); update();
  }
  /* 同じ画素の並べ替え: 元のまま / 明るさ順 / ばらばら */
  function arrange() {
    if (!document.getElementById('arr0')) return;
    var a = patch(make(0.9, 1234)), sorted = Array.prototype.slice.call(a).sort(function (p, q) { return p - q; });
    var b = new Float64Array(P * P), c = Float64Array.from(a), r = rng(7), i, j, t;
    for (i = 0; i < P * P; i++) b[(i % P) * P + Math.floor(i / P)] = sorted[i];
    for (i = P * P - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = c[i]; c[i] = c[j]; c[j] = t; }
    [a, b, c].forEach(function (img, k) {
      var f = features(img);
      draw('arr' + k, img, P); set('arrE' + k, f.entropy.toFixed(2)); set('arrC' + k, f.contrast.toFixed(1));
    });
  }
  window.TumorDemo = { make: make, draw: draw };
  slider(); arrange();
})();
