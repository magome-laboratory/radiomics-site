/* ============================================================================
 * ibsi_engine.js — IBSI の定義にもとづく特徴量計算モジュール（共有）
 * © Magome Laboratory, Komazawa University. CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
 *
 * すべての Radiomics大全 ページが読み込む共有計算モジュール。
 * IBSI (Image Biomarker Standardisation Initiative) リファレンスマニュアルの定義にもとづく。
 *
 * 検証: IBSI digital phantom の公式参照値と有効数字3桁で一致（ibsi_verification.html / tests/run_checks.js）。
 *   First-order 18/18, Intensity histogram 23/23, IVH 6/6, GLCM 25/25, GLRLM 16/16,
 *   GLSZM 16/16, GLDZM 16/16, NGTDM 5/5, NGLDM 17/17  (2D averaged / 2D aggregation)
 *   局所強度 (localIntensity2D) は2Dの近似のため照合の対象外。CTファントムでの照合は未実施。
 *
 * データモデル:
 *   slice = { w, h, g:Int16Array(w*h) }   g[k] = 離散化グレーレベル 1..Ng
 *                                          g[k] = 0 は ROI 外（除外ボクセル）
 *   volume = [slice, slice, ...]           z 方向にスタック
 *
 * 2D テクスチャは IBSI「2D, averaged」(GLCM/GLRLM) または「2D」(GLSZM) 集約。
 * ========================================================================== */
(function (global) {
'use strict';

const log2 = x => Math.log(x) / Math.LN2;
/* 分母が0のときは未定義（NaN。画面では「—」と表示する） */
const ratio = (a, b) => b === 0 ? NaN : a / b;

/* ---------------------------------------------------------------------------
 * 離散化 (Fixed Bin Number, IBSI)
 *   k = floor(Ng * (x - Xmin) / (Xmax - Xmin)) + 1   ただし x==Xmax は Ng
 * 戻り値: Int16Array(levels 1..Ng)
 * ------------------------------------------------------------------------- */
function discretizeFBN(values, Ng, opt) {
  opt = opt || {};
  let mn = Infinity, mx = -Infinity;   /* 大きな画像では Math.min.apply が引数の数の上限を超えるので、1つずつ比べる */
  for (let i = 0; i < values.length; i++) { if (values[i] < mn) mn = values[i]; if (values[i] > mx) mx = values[i]; }
  if (opt.min !== undefined) mn = opt.min;
  if (opt.max !== undefined) mx = opt.max;
  const out = new Int16Array(values.length);
  if (mx === mn) { out.fill(1); return out; }   /* 完全に均一な画像はレベル1（Ngに張り付かせない） */
  const range = mx - mn;
  for (let i = 0; i < values.length; i++) {
    let k = Math.floor(Ng * (values[i] - mn) / range) + 1;
    if (values[i] >= mx) k = Ng;
    if (k < 1) k = 1; if (k > Ng) k = Ng;
    out[i] = k;
  }
  return out;
}

/* 固定ビン幅で分けたときのビン数（PyRadiomics の区切り方: 端を幅の倍数にそろえる）。
 * 引数は入力欄の文字列。33/1.1 を小数で割ると 29.999… になって1つ減るので、10進数の桁をそろえて整数で割る。
 * 数として読めない、幅が0以下、最大＜最小のときは null。正確に表せる整数（約9000兆）を超えるときは Infinity */
function fbsBinCount(min, max, width) {
  const v = [min, max, width].map(t => {
    const m = /^([+-]?)(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i.exec(String(t).trim());
    return m && m[2] + m[3] ? { n: BigInt((m[1] === '-' ? '-' : '') + m[2] + m[3]), d: m[3].length - (Number(m[4]) || 0) } : null;
  });
  if (v.some(x => !x || Math.abs(x.d) > 2000)) return null;   /* 1e-1000000 のような桁は計算できない */
  const d = Math.max(v[0].d, v[1].d, v[2].d), a = v.map(x => x.n * BigInt('1' + '0'.repeat(d - x.d))), zero = BigInt(0), one = BigInt(1);
  if (a[2] <= zero || a[1] < a[0]) return null;
  const floorDiv = (p, q) => p / q - (p % q < zero ? one : zero);
  const bins = Number(floorDiv(a[1], a[2]) - floorDiv(a[0], a[2]) + one);
  return Number.isSafeInteger(bins) ? bins : Infinity;
}

/* nearest-rank percentile（IBSIは計算法を指定していない。PyRadiomicsは線形補間）: value at ceil(p/100 * N)-th of sorted x (1-based) */
function percentile(sorted, p) {
  const N = sorted.length;
  let k = Math.ceil(p / 100 * N);
  if (k < 1) k = 1; if (k > N) k = N;
  return sorted[k - 1];
}

/* ===========================================================================
 * Intensity-based statistics (First-order) — IBSI 18 features
 * 入力: values = ROI 内ボクセルの「元の」強度値 (離散化前) の配列
 * ========================================================================= */
function firstOrderStatistics(values) {
  const N = values.length;
  let sum = 0; for (let i = 0; i < N; i++) sum += values[i];
  const mean = sum / N;
  let m2 = 0, m3 = 0, m4 = 0, eng = 0;
  for (let i = 0; i < N; i++) {
    const d = values[i] - mean;
    m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; eng += values[i] * values[i];
  }
  const variance = m2 / N, sd = Math.sqrt(variance);
  const sorted = Array.prototype.slice.call(values).sort((a, b) => a - b);
  const median = (sorted[Math.floor((N - 1) / 2)] + sorted[Math.ceil((N - 1) / 2)]) / 2;
  const mn = sorted[0], mx = sorted[N - 1];
  const p10 = percentile(sorted, 10), p25 = percentile(sorted, 25),
        p75 = percentile(sorted, 75), p90 = percentile(sorted, 90);
  let mad = 0, medad = 0; for (let i = 0; i < N; i++) { mad += Math.abs(values[i] - mean); medad += Math.abs(values[i] - median); }
  mad /= N; medad /= N;
  // robust MAD over [P10,P90]
  let rs = 0, rc = 0; for (let i = 0; i < N; i++) if (values[i] >= p10 && values[i] <= p90) { rs += values[i]; rc++; }
  const rmean = rs / rc; let rmad = 0; for (let i = 0; i < N; i++) if (values[i] >= p10 && values[i] <= p90) rmad += Math.abs(values[i] - rmean); rmad /= rc;
  return {
    'Mean': mean,
    'Variance': variance,
    'Skewness': variance > 0 && mx > mn ? (m3 / N) / Math.pow(variance, 1.5) : 0,
    'Kurtosis': variance > 0 && mx > mn ? (m4 / N) / (variance * variance) - 3 : 0,
    'Median': median,
    'Minimum': mn,
    '10th percentile': p10,
    '90th percentile': p90,
    'Maximum': mx,
    'Interquartile range': p75 - p25,
    'Range': mx - mn,
    'Mean absolute deviation': mad,
    'Robust mean absolute deviation': rmad,
    'Median absolute deviation': medad,
    'Coefficient of variation': ratio(sd, Math.abs(mean) > 1e-12 * Math.sqrt(eng / N) ? mean : 0),   /* 平均が計算誤差の範囲で0なら未定義 */
    'Quartile coefficient of dispersion': ratio(p75 - p25, p75 + p25),
    'Energy': eng,
    'Root mean square': Math.sqrt(eng / N)
  };
}

/* ===========================================================================
 * Intensity histogram — IBSI 23 features
 * 入力: levels = ROI 内ボクセルの離散化レベル(1..Ng) 配列, Ng
 * ========================================================================= */
function intensityHistogram(levels, Ng) {
  const N = levels.length;
  const H = new Float64Array(Ng);
  for (let i = 0; i < N; i++) H[levels[i] - 1]++;
  const p = new Float64Array(Ng); for (let g = 0; g < Ng; g++) p[g] = H[g] / N;
  let mu = 0; for (let g = 0; g < Ng; g++) mu += (g + 1) * p[g];
  let var_ = 0, m3 = 0, m4 = 0;
  for (let g = 0; g < Ng; g++) { const d = (g + 1) - mu; var_ += d * d * p[g]; m3 += d * d * d * p[g]; m4 += d * d * d * d * p[g]; }
  const sd = Math.sqrt(var_);
  const sorted = Array.prototype.slice.call(levels).sort((a, b) => a - b);
  const median = (sorted[Math.floor((N - 1) / 2)] + sorted[Math.ceil((N - 1) / 2)]) / 2;
  const p10 = percentile(sorted, 10), p25 = percentile(sorted, 25), p75 = percentile(sorted, 75), p90 = percentile(sorted, 90);
  let mad = 0, medad = 0; for (let i = 0; i < N; i++) { mad += Math.abs(levels[i] - mu); medad += Math.abs(levels[i] - median); } mad /= N; medad /= N;
  let rs = 0, rc = 0; for (let i = 0; i < N; i++) if (levels[i] >= p10 && levels[i] <= p90) { rs += levels[i]; rc++; }
  const rmean = rs / rc; let rmad = 0; for (let i = 0; i < N; i++) if (levels[i] >= p10 && levels[i] <= p90) rmad += Math.abs(levels[i] - rmean); rmad /= rc;
  let ent = 0, uni = 0; for (let g = 0; g < Ng; g++) { if (p[g] > 0) ent -= p[g] * log2(p[g]); uni += p[g] * p[g]; }
  /* Mode (IBSI AMMC): 最大度数のビンが複数ある場合は平均に最も近いレベルを選び、
   * 等距離なら平均より小さい側を採る。平均の丸め誤差で等距離が崩れないよう、N倍した整数どうしで比べる */
  let total = 0; for (let g = 0; g < Ng; g++) total += (g + 1) * H[g];
  const away = lv => Math.abs(lv * N - total);
  let mode = 0, hm = -1;
  for (let g = 0; g < Ng; g++) {
    if (H[g] > hm) { hm = H[g]; mode = g + 1; }
    else if (H[g] === hm && away(g + 1) < away(mode)) mode = g + 1;
  }
  // histogram gradient
  const grad = new Float64Array(Ng);
  for (let g = 0; g < Ng; g++) {
    if (g === 0) grad[g] = H[1] - H[0];
    else if (g === Ng - 1) grad[g] = H[Ng - 1] - H[Ng - 2];
    else grad[g] = (H[g + 1] - H[g - 1]) / 2;
  }
  /* ビンが1つだけのときは隣がなく、勾配は未定義（NaN） */
  let maxg = Ng > 1 ? -Infinity : NaN, maxgi = Ng > 1 ? 1 : NaN, ming = Ng > 1 ? Infinity : NaN, mingi = maxgi;
  for (let g = 0; g < Ng; g++) { if (grad[g] > maxg) { maxg = grad[g]; maxgi = g + 1; } if (grad[g] < ming) { ming = grad[g]; mingi = g + 1; } }
  return {
    'Mean': mu, 'Variance': var_,
    'Skewness': var_ > 0 ? m3 / Math.pow(var_, 1.5) : 0,
    'Kurtosis': var_ > 0 ? m4 / (var_ * var_) - 3 : 0,
    'Median': median, 'Minimum': sorted[0],
    '10th percentile': p10, '90th percentile': p90, 'Maximum': sorted[N - 1],
    'Mode': mode, 'Interquartile range': p75 - p25, 'Range': sorted[N - 1] - sorted[0],
    'Mean absolute deviation': mad, 'Robust mean absolute deviation': rmad, 'Median absolute deviation': medad,
    'Coefficient of variation': sd / mu, 'Quartile coefficient of dispersion': (p75 - p25) / (p75 + p25),
    'Entropy': ent, 'Uniformity': uni,
    'Maximum histogram gradient': maxg, 'Maximum histogram gradient intensity': maxgi,
    'Minimum histogram gradient': ming, 'Minimum histogram gradient intensity': mingi
  };
}

/* ===========================================================================
 * GLCM — IBSI 25 features (2D, averaged)
 * ========================================================================= */
const DIRS2D = [[0, 1], [1, 1], [1, 0], [1, -1]]; // [dy,dx]

function glcmMatrix(slice, dy, dx, Ng) {
  const { w, h, g } = slice;
  const P = new Float64Array(Ng * Ng);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gi = g[y * w + x]; if (gi === 0) continue;
    const yy = y + dy, xx = x + dx;
    if (yy >= 0 && yy < h && xx >= 0 && xx < w) {
      const gj = g[yy * w + xx]; if (gj === 0) continue;
      const i = gi - 1, j = gj - 1;
      P[i * Ng + j]++; P[j * Ng + i]++;
    }
  }
  return P;
}

function glcmFeatures(P, Ng) {
  let s = 0; for (let k = 0; k < P.length; k++) s += P[k];
  if (s === 0) return null;
  const p = new Float64Array(Ng * Ng); for (let k = 0; k < P.length; k++) p[k] = P[k] / s;
  // marginals
  const pi = new Float64Array(Ng), pj = new Float64Array(Ng);
  for (let i = 0; i < Ng; i++) for (let j = 0; j < Ng; j++) { pi[i] += p[i * Ng + j]; pj[j] += p[i * Ng + j]; }
  let mu = 0; for (let i = 0; i < Ng; i++) mu += (i + 1) * pi[i];
  let sig2 = 0; for (let i = 0; i < Ng; i++) sig2 += (i + 1 - mu) * (i + 1 - mu) * pi[i];
  // diff & sum distributions
  const pmk = new Float64Array(Ng);              // |i-j| = 0..Ng-1
  const psk = new Float64Array(2 * Ng + 1);      // i+j = 2..2Ng
  let jointMax = 0, jointEnt = 0, asm_ = 0, contrast = 0, diss = 0, id = 0, idn = 0, idm = 0, idmn = 0, invVar = 0, autoc = 0;
  let jvar = 0, ctend = 0, cshade = 0, cprom = 0, ijp = 0;
  for (let i = 0; i < Ng; i++) for (let j = 0; j < Ng; j++) {
    const v = p[i * Ng + j]; if (v === 0) continue;
    const gi = i + 1, gj = j + 1, d = Math.abs(gi - gj);
    if (v > jointMax) jointMax = v;
    jointEnt -= v * log2(v);
    asm_ += v * v;
    contrast += d * d * v;
    diss += d * v;
    id += v / (1 + d);
    idn += v / (1 + d / Ng);
    idm += v / (1 + d * d);
    idmn += v / (1 + d * d / (Ng * Ng));
    if (gi !== gj) invVar += v / (d * d);
    autoc += gi * gj * v;
    ijp += gi * gj * v;
    jvar += (gi - mu) * (gi - mu) * v;
    const sm = gi + gj - 2 * mu;
    ctend += sm * sm * v;
    cshade += sm * sm * sm * v;
    cprom += sm * sm * sm * sm * v;
    pmk[d] += v;
    psk[gi + gj] += v;
  }
  // difference stats
  let diffAvg = 0; for (let k = 0; k < Ng; k++) diffAvg += k * pmk[k];
  let diffVar = 0, diffEnt = 0; for (let k = 0; k < Ng; k++) { diffVar += (k - diffAvg) * (k - diffAvg) * pmk[k]; if (pmk[k] > 0) diffEnt -= pmk[k] * log2(pmk[k]); }
  // sum stats
  let sumAvg = 0; for (let a = 2; a <= 2 * Ng; a++) sumAvg += a * psk[a];
  let sumVar = 0, sumEnt = 0; for (let a = 2; a <= 2 * Ng; a++) { sumVar += (a - sumAvg) * (a - sumAvg) * psk[a]; if (psk[a] > 0) sumEnt -= psk[a] * log2(psk[a]); }
  // information correlations
  let HX = 0; for (let i = 0; i < Ng; i++) if (pi[i] > 0) HX -= pi[i] * log2(pi[i]);
  let HXY1 = 0, HXY2 = 0;
  for (let i = 0; i < Ng; i++) for (let j = 0; j < Ng; j++) {
    const v = p[i * Ng + j], pp = pi[i] * pj[j];
    if (pp > 0) { if (v > 0) HXY1 -= v * log2(pp); HXY2 -= pp * log2(pp); }
  }
  const HXY = jointEnt;
  const ic1 = HX > 0 ? (HXY - HXY1) / HX : 0;
  let ic2v = 1 - Math.exp(-2 * (HXY2 - HXY)); if (ic2v < 0) ic2v = 0;
  const ic2 = Math.sqrt(ic2v);
  return {
    'Joint maximum': jointMax, 'Joint average': (function () { let a = 0; for (let i = 0; i < Ng; i++) for (let j = 0; j < Ng; j++) a += (i + 1) * p[i * Ng + j]; return a; })(),
    'Joint variance': jvar, 'Joint entropy': jointEnt,
    'Difference average': diffAvg, 'Difference variance': diffVar, 'Difference entropy': diffEnt,
    'Sum average': sumAvg, 'Sum variance': sumVar, 'Sum entropy': sumEnt,
    'Angular second moment': asm_, 'Contrast': contrast, 'Dissimilarity': diss,
    'Inverse difference': id, 'Normalised inverse difference': idn,
    'Inverse difference moment': idm, 'Normalised inverse difference moment': idmn,
    'Inverse variance': invVar,
    'Correlation': sig2 > 0 ? (ijp - mu * mu) / sig2 : 1,
    'Autocorrelation': autoc, 'Cluster tendency': ctend, 'Cluster shade': cshade, 'Cluster prominence': cprom,
    'Information correlation 1': ic1, 'Information correlation 2': ic2
  };
}

function averageFeatureList(list) {
  const keys = Object.keys(list[0]);
  const out = {};
  for (const k of keys) { let s = 0; for (const f of list) s += f[k]; out[k] = s / list.length; }
  return out;
}

function glcm2Daveraged(slices, Ng) {
  const feats = [];
  for (const sl of slices) for (const [dy, dx] of DIRS2D) {
    const f = glcmFeatures(glcmMatrix(sl, dy, dx, Ng), Ng);
    if (f) feats.push(f);
  }
  return feats.length ? averageFeatureList(feats) : null;
}

/* ===========================================================================
 * GLRLM — IBSI 16 features (2D, averaged)
 * ========================================================================= */
function rlmMatrix(slice, dy, dx, Ng) {
  const { w, h, g } = slice;
  const maxrun = Math.max(w, h);
  const P = []; for (let i = 0; i < Ng; i++) P.push(new Float64Array(maxrun + 1));
  const seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x; const gi = g[k]; if (gi === 0 || seen[k]) continue;
    const py = y - dy, px = x - dx;
    if (py >= 0 && py < h && px >= 0 && px < w && g[py * w + px] === gi) continue; // not a run start
    let rl = 0, cy = y, cx = x;
    while (cy >= 0 && cy < h && cx >= 0 && cx < w && g[cy * w + cx] === gi) { seen[cy * w + cx] = 1; rl++; cy += dy; cx += dx; }
    P[gi - 1][rl]++;
  }
  return { P, maxrun };
}

function rlmFeatures(mat, Nv, Ng) {
  const { P, maxrun } = mat;
  let Ns = 0; for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxrun; j++) Ns += P[i][j];
  if (Ns === 0) return null;
  const ri = new Float64Array(Ng), rj = new Float64Array(maxrun + 1);
  let sre = 0, lre = 0, lglre = 0, hglre = 0, srlgle = 0, srhgle = 0, lrlgle = 0, lrhgle = 0, ent = 0;
  for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxrun; j++) {
    const c = P[i][j]; if (c === 0) continue;
    const gi = i + 1, i2 = gi * gi, j2 = j * j;
    ri[i] += c; rj[j] += c;
    sre += c / j2; lre += c * j2; lglre += c / i2; hglre += c * i2;
    srlgle += c / (i2 * j2); srhgle += c * i2 / j2; lrlgle += c * j2 / i2; lrhgle += c * i2 * j2;
    const pr = c / Ns; ent -= pr * log2(pr);
  }
  let glnu = 0, mu = 0; for (let i = 0; i < Ng; i++) { glnu += ri[i] * ri[i]; mu += (i + 1) * ri[i]; } mu /= Ns;
  let rlnu = 0, muj = 0; for (let j = 1; j <= maxrun; j++) { rlnu += rj[j] * rj[j]; muj += j * rj[j]; } muj /= Ns;
  let glvar = 0; for (let i = 0; i < Ng; i++) glvar += (i + 1 - mu) * (i + 1 - mu) * ri[i]; glvar /= Ns;
  let rlvar = 0; for (let j = 1; j <= maxrun; j++) rlvar += (j - muj) * (j - muj) * rj[j]; rlvar /= Ns;
  return {
    'Short runs emphasis': sre / Ns, 'Long runs emphasis': lre / Ns,
    'Low grey level run emphasis': lglre / Ns, 'High grey level run emphasis': hglre / Ns,
    'Short run low grey level emphasis': srlgle / Ns, 'Short run high grey level emphasis': srhgle / Ns,
    'Long run low grey level emphasis': lrlgle / Ns, 'Long run high grey level emphasis': lrhgle / Ns,
    'Grey level non-uniformity': glnu / Ns, 'Normalised grey level non-uniformity': glnu / (Ns * Ns),
    'Run length non-uniformity': rlnu / Ns, 'Normalised run length non-uniformity': rlnu / (Ns * Ns),
    'Run percentage': Ns / Nv,
    'Grey level variance': glvar, 'Run length variance': rlvar, 'Run entropy': ent
  };
}

function glrlm2Daveraged(slices, Ng) {
  const feats = [];
  for (const sl of slices) {
    let Nv = 0; for (let k = 0; k < sl.g.length; k++) if (sl.g[k] !== 0) Nv++;
    if (Nv === 0) continue;
    for (const [dy, dx] of DIRS2D) {
      const f = rlmFeatures(rlmMatrix(sl, dy, dx, Ng), Nv, Ng);
      if (f) feats.push(f);
    }
  }
  return feats.length ? averageFeatureList(feats) : null;
}

/* ===========================================================================
 * GLSZM — IBSI 16 features (2D, 8-connected, per-slice averaged)
 * ========================================================================= */
function szmMatrix(slice, Ng) {
  const { w, h, g } = slice;
  const seen = new Uint8Array(w * h);
  const zones = []; // {gl,size}
  let maxs = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k0 = y * w + x; const gl = g[k0]; if (gl === 0 || seen[k0]) continue;
    let size = 0; const stack = [k0]; seen[k0] = 1;
    while (stack.length) {
      const k = stack.pop(); size++;
      const cy = Math.floor(k / w), cx = k % w;
      for (let ddy = -1; ddy <= 1; ddy++) for (let ddx = -1; ddx <= 1; ddx++) {
        if (ddy === 0 && ddx === 0) continue;
        const yy = cy + ddy, xx = cx + ddx;
        if (yy >= 0 && yy < h && xx >= 0 && xx < w) {
          const kk = yy * w + xx;
          if (!seen[kk] && g[kk] === gl) { seen[kk] = 1; stack.push(kk); }
        }
      }
    }
    zones.push([gl, size]); if (size > maxs) maxs = size;
  }
  const M = []; for (let i = 0; i < Ng; i++) M.push(new Float64Array(maxs + 1));
  for (const [gl, size] of zones) M[gl - 1][size]++;
  return { M, maxs };
}

function szmFeatures(mat, Nv, Ng) {
  const { M, maxs } = mat;
  let Ns = 0; for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxs; j++) Ns += M[i][j];
  if (Ns === 0) return null;
  const ri = new Float64Array(Ng), rj = new Float64Array(maxs + 1);
  let sze = 0, lze = 0, lglze = 0, hglze = 0, szlgle = 0, szhgle = 0, lzlgle = 0, lzhgle = 0, ent = 0;
  for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxs; j++) {
    const c = M[i][j]; if (c === 0) continue;
    const gi = i + 1, i2 = gi * gi, j2 = j * j;
    ri[i] += c; rj[j] += c;
    sze += c / j2; lze += c * j2; lglze += c / i2; hglze += c * i2;
    szlgle += c / (i2 * j2); szhgle += c * i2 / j2; lzlgle += c * j2 / i2; lzhgle += c * i2 * j2;
    const pr = c / Ns; ent -= pr * log2(pr);
  }
  let glnu = 0, mu = 0; for (let i = 0; i < Ng; i++) { glnu += ri[i] * ri[i]; mu += (i + 1) * ri[i]; } mu /= Ns;
  let zsnu = 0, muj = 0; for (let j = 1; j <= maxs; j++) { zsnu += rj[j] * rj[j]; muj += j * rj[j]; } muj /= Ns;
  let glvar = 0; for (let i = 0; i < Ng; i++) glvar += (i + 1 - mu) * (i + 1 - mu) * ri[i]; glvar /= Ns;
  let zsvar = 0; for (let j = 1; j <= maxs; j++) zsvar += (j - muj) * (j - muj) * rj[j]; zsvar /= Ns;
  return {
    'Small zone emphasis': sze / Ns, 'Large zone emphasis': lze / Ns,
    'Low grey level zone emphasis': lglze / Ns, 'High grey level zone emphasis': hglze / Ns,
    'Small zone low grey level emphasis': szlgle / Ns, 'Small zone high grey level emphasis': szhgle / Ns,
    'Large zone low grey level emphasis': lzlgle / Ns, 'Large zone high grey level emphasis': lzhgle / Ns,
    'Grey level non-uniformity': glnu / Ns, 'Normalised grey level non-uniformity': glnu / (Ns * Ns),
    'Zone size non-uniformity': zsnu / Ns, 'Normalised zone size non-uniformity': zsnu / (Ns * Ns),
    'Zone percentage': Ns / Nv,
    'Grey level variance': glvar, 'Zone size variance': zsvar, 'Zone size entropy': ent
  };
}

function glszm2D(slices, Ng) {
  const feats = [];
  for (const sl of slices) {
    let Nv = 0; for (let k = 0; k < sl.g.length; k++) if (sl.g[k] !== 0) Nv++;
    if (Nv === 0) continue;
    const f = szmFeatures(szmMatrix(sl, Ng), Nv, Ng);
    if (f) feats.push(f);
  }
  return feats.length ? averageFeatureList(feats) : null;
}

/* ===========================================================================
 * Intensity-volume histogram (IVH) — discrete, G=[1,Ng], wd=1
 *   levels: 離散化レベル 1..Ng
 * ========================================================================= */
function ivhFeatures(levels, Ng) {
  const Nv = levels.length, Gmin = 1, Gmax = Ng;
  function nu(g) { let c = 0; for (let i = 0; i < Nv; i++) if (levels[i] >= g) c++; return c / Nv; }
  function Vx(x) { return nu(Gmin + x * (Gmax - Gmin)); }
  /* IBSI (GBPN): 体積割合が x 以下となる最小の離散化強度。Gmin から昇順に走査し
   * 最初に ν(g)≤x を満たす g を返す（IBSIファントムで I10=5, I90=2 を確認済み）。
   * 該当する g がないとき（最大レベルだけで体積の x を超えるとき）の扱いは IBSI に決まりがなく、ここでは Gmax を返す。 */
  function Ix(x) { for (let g = Gmin; g <= Gmax; g++) if (nu(g) <= x) return g; return Gmax; }
  const V10 = Vx(0.10), V90 = Vx(0.90), I10 = Ix(0.10), I90 = Ix(0.90);
  return {
    'Volume at intensity fraction (V10)': V10,
    'Volume at intensity fraction (V90)': V90,
    'Intensity at volume fraction (I10)': I10,
    'Intensity at volume fraction (I90)': I90,
    'Volume fraction difference (V10-V90)': V10 - V90,
    'Intensity fraction difference (I10-I90)': I10 - I90
  };
}

/* ===========================================================================
 * Local intensity (2D illustration of the 3D 1cm³-sphere definition)
 *   values: ROI内ボクセルの元強度(画像全体), w,h, mask(1=ROI), radius(px disk)
 *   近傍は画像内なら ROI 外も含む（IBSIの定義どおり）。
 * ========================================================================= */
function localIntensity2D(values, w, h, mask, radius) {
  const offs = [];
  const r = radius || 3;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) offs.push([dy, dx]);
  function lmean(x, y) { let s = 0, c = 0; for (const [dy, dx] of offs) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w) { s += values[yy * w + xx]; c++; } } return s / c; }
  let gmax = -Infinity; for (let k = 0; k < w * h; k++) if (mask[k] && values[k] > gmax) gmax = values[k];
  let localPeak = -Infinity, globalPeak = -Infinity;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (!mask[k]) continue; const m = lmean(x, y); if (m > globalPeak) globalPeak = m; if (values[k] === gmax && m > localPeak) localPeak = m; }
  return { 'Local intensity peak': localPeak, 'Global intensity peak': globalPeak };
}

/* ===========================================================================
 * GLDZM — IBSI 16 features (2D, per-slice averaged)
 *   ゾーン = GLSZM と同じ(8連結)。距離 = ROI境界からの距離(4連結エロージョン, 端=1)。
 * ========================================================================= */
function distanceMap2D(slice) {
  const { w, h, g } = slice;
  const dist = new Float64Array(w * h);
  const roi = new Uint8Array(w * h); let count = 0;
  for (let k = 0; k < w * h; k++) { roi[k] = g[k] !== 0 ? 1 : 0; if (roi[k]) count++; }
  let layer = 1;
  while (count > 0) {
    const bd = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x; if (!roi[k]) continue;
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1 || !roi[k - 1] || !roi[k + 1] || !roi[k - w] || !roi[k + w]) bd.push(k);
    }
    if (bd.length === 0) break;
    for (const k of bd) { dist[k] = layer; roi[k] = 0; count--; }
    layer++;
  }
  return dist;
}
function gldzmMatrix(slice, Ng) {
  const { w, h, g } = slice; const dm = distanceMap2D(slice);
  const seen = new Uint8Array(w * h); const zones = []; let maxd = 1;
  for (let y0 = 0; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
    const k0 = y0 * w + x0; const gl = g[k0]; if (gl === 0 || seen[k0]) continue;
    let mind = dm[k0]; const stack = [k0]; seen[k0] = 1;
    while (stack.length) {
      const k = stack.pop(); if (dm[k] < mind) mind = dm[k];
      const cy = Math.floor(k / w), cx = k % w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (dy === 0 && dx === 0) continue; const yy = cy + dy, xx = cx + dx;
        if (yy >= 0 && yy < h && xx >= 0 && xx < w) { const kk = yy * w + xx; if (!seen[kk] && g[kk] === gl) { seen[kk] = 1; stack.push(kk); } }
      }
    }
    const d = Math.round(mind); zones.push([gl, d]); if (d > maxd) maxd = d;
  }
  const M = []; for (let i = 0; i < Ng; i++) M.push(new Float64Array(maxd + 1));
  for (const [gl, d] of zones) M[gl - 1][d]++;
  return { M, maxd };
}
function gldzmFeatures(mat, Nv, Ng) {
  const { M, maxd } = mat; let Ns = 0; for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxd; j++) Ns += M[i][j];
  if (Ns === 0) return null;
  const ri = new Float64Array(Ng), rj = new Float64Array(maxd + 1);
  let sde = 0, lde = 0, lglze = 0, hglze = 0, sdlgle = 0, sdhgle = 0, ldlgle = 0, ldhgle = 0, ent = 0;
  for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxd; j++) {
    const c = M[i][j]; if (c === 0) continue; const gi = i + 1, i2 = gi * gi, j2 = j * j;
    ri[i] += c; rj[j] += c;
    sde += c / j2; lde += c * j2; lglze += c / i2; hglze += c * i2;
    sdlgle += c / (i2 * j2); sdhgle += c * i2 / j2; ldlgle += c * j2 / i2; ldhgle += c * i2 * j2;
    const pr = c / Ns; ent -= pr * log2(pr);
  }
  let glnu = 0, mu = 0; for (let i = 0; i < Ng; i++) { glnu += ri[i] * ri[i]; mu += (i + 1) * ri[i]; } mu /= Ns;
  let zdnu = 0, muj = 0; for (let j = 1; j <= maxd; j++) { zdnu += rj[j] * rj[j]; muj += j * rj[j]; } muj /= Ns;
  let glvar = 0; for (let i = 0; i < Ng; i++) glvar += (i + 1 - mu) * (i + 1 - mu) * ri[i]; glvar /= Ns;
  let zdvar = 0; for (let j = 1; j <= maxd; j++) zdvar += (j - muj) * (j - muj) * rj[j]; zdvar /= Ns;
  return {
    'Small distance emphasis': sde / Ns, 'Large distance emphasis': lde / Ns,
    'Low grey level zone emphasis': lglze / Ns, 'High grey level zone emphasis': hglze / Ns,
    'Small distance low grey level emphasis': sdlgle / Ns, 'Small distance high grey level emphasis': sdhgle / Ns,
    'Large distance low grey level emphasis': ldlgle / Ns, 'Large distance high grey level emphasis': ldhgle / Ns,
    'Grey level non-uniformity': glnu / Ns, 'Normalised grey level non-uniformity': glnu / (Ns * Ns),
    'Zone distance non-uniformity': zdnu / Ns, 'Normalised zone distance non-uniformity': zdnu / (Ns * Ns),
    'Zone percentage': Ns / Nv,
    'Grey level variance': glvar, 'Zone distance variance': zdvar, 'Zone distance entropy': ent
  };
}
function gldzm2D(slices, Ng) {
  const feats = [];
  for (const sl of slices) { let Nv = 0; for (let k = 0; k < sl.g.length; k++) if (sl.g[k] !== 0) Nv++; if (Nv === 0) continue; const f = gldzmFeatures(gldzmMatrix(sl, Ng), Nv, Ng); if (f) feats.push(f); }
  return feats.length ? averageFeatureList(feats) : null;
}

/* ===========================================================================
 * NGTDM — IBSI 5 features (2D, Chebyshev δ=1, per-slice averaged)
 * ========================================================================= */
function ngtdmSliceSums(slice, Ng) {
  const { w, h, g } = slice; const s = new Float64Array(Ng + 1), n = new Float64Array(Ng + 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gi = g[y * w + x]; if (gi === 0) continue;
    let tot = 0, cnt = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (dy === 0 && dx === 0) continue; const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) { const gj = g[yy * w + xx]; if (gj !== 0) { tot += gj; cnt++; } }
    }
    if (cnt > 0) { s[gi] += Math.abs(gi - tot / cnt); n[gi]++; }
  }
  return { s, n };
}
function ngtdmFeatures(s, n, Ng) {
  let Nvc = 0; for (let i = 1; i <= Ng; i++) Nvc += n[i]; if (Nvc === 0) return null;
  const p = new Float64Array(Ng + 1); const gls = [];
  for (let i = 1; i <= Ng; i++) { p[i] = n[i] / Nvc; if (p[i] > 0) gls.push(i); }
  const Ngp = gls.length;
  let psum = 0, ssum = 0; for (let i = 1; i <= Ng; i++) { psum += p[i] * s[i]; ssum += s[i]; }
  const coarseness = psum > 0 ? 1 / psum : 1e6;
  let cc = 0; for (const i1 of gls) for (const i2 of gls) cc += p[i1] * p[i2] * (i1 - i2) * (i1 - i2);
  const contrast = (Ngp > 1 ? cc / (Ngp * (Ngp - 1)) : 0) * (ssum / Nvc);
  /* 輝度が1種類だけなら慣例で0。2種類以上で i×p がすべて等しいと分母だけが0になり、値は決まらない（個数の整数で判定する） */
  let den = 0; for (const i1 of gls) for (const i2 of gls) den += Math.abs(i1 * p[i1] - i2 * p[i2]);
  const busyness = Ngp < 2 ? 0 : gls.every(i => i * n[i] === gls[0] * n[gls[0]]) ? NaN : psum / den;
  let comp = 0; for (const i1 of gls) for (const i2 of gls) comp += Math.abs(i1 - i2) * (p[i1] * s[i1] + p[i2] * s[i2]) / (p[i1] + p[i2]);
  const complexity = comp / Nvc;
  let st = 0; for (const i1 of gls) for (const i2 of gls) st += (p[i1] + p[i2]) * (i1 - i2) * (i1 - i2);
  const strength = ssum > 0 ? st / ssum : 0;
  return { 'Coarseness': coarseness, 'Contrast': contrast, 'Busyness': busyness, 'Complexity': complexity, 'Strength': strength };
}
function ngtdm2D(slices, Ng) {
  const feats = [];
  for (const sl of slices) { const { s, n } = ngtdmSliceSums(sl, Ng); const f = ngtdmFeatures(s, n, Ng); if (f) feats.push(f); }
  return feats.length ? averageFeatureList(feats) : null;
}

/* ===========================================================================
 * NGLDM — IBSI 17 features (2D, Chebyshev δ=1, coarseness α=0, per-slice averaged)
 * ========================================================================= */
function ngldmMatrix(slice, Ng, alpha) {
  alpha = alpha || 0; const { w, h, g } = slice; const zones = []; let maxj = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gi = g[y * w + x]; if (gi === 0) continue; let j = 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (dy === 0 && dx === 0) continue; const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) { const gj = g[yy * w + xx]; if (gj !== 0 && Math.abs(gi - gj) <= alpha) j++; }
    }
    zones.push([gi, j]); if (j > maxj) maxj = j;
  }
  const M = []; for (let i = 0; i < Ng; i++) M.push(new Float64Array(maxj + 1));
  for (const [gi, j] of zones) M[gi - 1][j]++;
  return { M, maxj };
}
function ngldmFeatures(mat, Nv, Ng) {
  const { M, maxj } = mat; let Ns = 0; for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxj; j++) Ns += M[i][j];
  if (Ns === 0) return null;
  const ri = new Float64Array(Ng), rj = new Float64Array(maxj + 1);
  let lde = 0, hde = 0, lgce = 0, hgce = 0, ldlge = 0, ldhge = 0, hdlge = 0, hdhge = 0, ent = 0, energy = 0;
  for (let i = 0; i < Ng; i++) for (let j = 1; j <= maxj; j++) {
    const c = M[i][j]; if (c === 0) continue; const gi = i + 1, i2 = gi * gi, j2 = j * j;
    ri[i] += c; rj[j] += c;
    lde += c / j2; hde += c * j2; lgce += c / i2; hgce += c * i2;
    ldlge += c / (i2 * j2); ldhge += c * i2 / j2; hdlge += c * j2 / i2; hdhge += c * i2 * j2;
    const pr = c / Ns; ent -= pr * log2(pr); energy += pr * pr;
  }
  let glnu = 0, mu = 0; for (let i = 0; i < Ng; i++) { glnu += ri[i] * ri[i]; mu += (i + 1) * ri[i]; } mu /= Ns;
  let dcnu = 0, muj = 0; for (let j = 1; j <= maxj; j++) { dcnu += rj[j] * rj[j]; muj += j * rj[j]; } muj /= Ns;
  let glvar = 0; for (let i = 0; i < Ng; i++) glvar += (i + 1 - mu) * (i + 1 - mu) * ri[i]; glvar /= Ns;
  let dcvar = 0; for (let j = 1; j <= maxj; j++) dcvar += (j - muj) * (j - muj) * rj[j]; dcvar /= Ns;
  return {
    'Low dependence emphasis': lde / Ns, 'High dependence emphasis': hde / Ns,
    'Low grey level count emphasis': lgce / Ns, 'High grey level count emphasis': hgce / Ns,
    'Low dependence low grey level emphasis': ldlge / Ns, 'Low dependence high grey level emphasis': ldhge / Ns,
    'High dependence low grey level emphasis': hdlge / Ns, 'High dependence high grey level emphasis': hdhge / Ns,
    'Grey level non-uniformity': glnu / Ns, 'Normalised grey level non-uniformity': glnu / (Ns * Ns),
    'Dependence count non-uniformity': dcnu / Ns, 'Normalised dependence count non-uniformity': dcnu / (Ns * Ns),
    'Dependence count percentage': Ns / Nv,
    'Grey level variance': glvar, 'Dependence count variance': dcvar,
    'Dependence count entropy': ent, 'Dependence count energy': energy
  };
}
function ngldm2D(slices, Ng, alpha) {
  const feats = [];
  for (const sl of slices) { let Nv = 0; for (let k = 0; k < sl.g.length; k++) if (sl.g[k] !== 0) Nv++; if (Nv === 0) continue; const f = ngldmFeatures(ngldmMatrix(sl, Ng, alpha), Nv, Ng); if (f) feats.push(f); }
  return feats.length ? averageFeatureList(feats) : null;
}

/* ---------------------------------------------------------------------------
 * 高水準ヘルパー: 単一 2D 画像(0..L グレースケール)を離散化して全特徴量を計算
 *   image: Float/typed array length w*h (元強度), Ng: ビン数
 * 戻り値: { firstorder, ih, glcm, glrlm, glszm, levels, Ng }
 * ------------------------------------------------------------------------- */
function computeAll2D(image, w, h, Ng, opt) {
  opt = opt || {};
  const values = Array.prototype.slice.call(image);
  const levels = discretizeFBN(values, Ng, opt);
  const slice = { w, h, g: levels };           // 単一スライス, 全画素 ROI
  return {
    Ng,
    levels,
    firstorder: firstOrderStatistics(values),
    ih: intensityHistogram(levels, Ng),
    glcm: glcm2Daveraged([slice], Ng),
    glrlm: glrlm2Daveraged([slice], Ng),
    glszm: glszm2D([slice], Ng)
  };
}

const IBSI = {
  discretizeFBN, fbsBinCount, percentile,
  firstOrderStatistics, intensityHistogram, ivhFeatures, localIntensity2D,
  glcmMatrix, glcmFeatures, glcm2Daveraged,
  rlmMatrix, rlmFeatures, glrlm2Daveraged,
  szmMatrix, szmFeatures, glszm2D,
  distanceMap2D, gldzmMatrix, gldzmFeatures, gldzm2D,
  ngtdmSliceSums, ngtdmFeatures, ngtdm2D,
  ngldmMatrix, ngldmFeatures, ngldm2D,
  computeAll2D,
  DIRS2D
};

if (typeof module !== 'undefined' && module.exports) module.exports = IBSI;
global.IBSI = IBSI;

})(typeof window !== 'undefined' ? window : globalThis);
