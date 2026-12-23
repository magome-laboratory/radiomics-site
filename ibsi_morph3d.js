/* ============================================================================
 * ibsi_morph3d.js — IBSI Morphology (3D) feature engine
 * © Magome Laboratory, Komazawa University. CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ （marching cubes の表を除く）
 *  29 morphology features. 参照値のある25特徴量は IBSI digital phantom と有効数字3桁で一致
 *  （OMBB・MVEE の密度4つは IBSI に参照値がない）。照合は ibsi_verification.html / tests/run_checks.js
 *
 *  ROI 表現: { nx, ny, nz, sp:[sx,sy,sz], mask:Uint8Array, img:Float64Array }
 *    index = z*ny*nx + y*nx + x ;  mask[idx]∈{0,1} ;  img は強度（任意）
 *
 *  メッシュは mask をゼロ1層パディングし marching cubes (iso=0.5) で生成。
 *  体積=発散定理、表面積=三角形面積和。
 * ========================================================================== */
(function (global) {
'use strict';

/* ---- Marching cubes の表。Cory Gene Bloyd の marchingsource.cpp（パブリックドメイン）と同じ
        https://paulbourke.net/geometry/polygonise/marchingsource.cpp ／ 方法: Lorensen & Cline 1987 ---- */
const ET=[0x0,0x109,0x203,0x30a,0x406,0x50f,0x605,0x70c,0x80c,0x905,0xa0f,0xb06,0xc0a,0xd03,0xe09,0xf00,0x190,0x99,0x393,0x29a,0x596,0x49f,0x795,0x69c,0x99c,0x895,0xb9f,0xa96,0xd9a,0xc93,0xf99,0xe90,0x230,0x339,0x33,0x13a,0x636,0x73f,0x435,0x53c,0xa3c,0xb35,0x83f,0x936,0xe3a,0xf33,0xc39,0xd30,0x3a0,0x2a9,0x1a3,0xaa,0x7a6,0x6af,0x5a5,0x4ac,0xbac,0xaa5,0x9af,0x8a6,0xfaa,0xea3,0xda9,0xca0,0x460,0x569,0x663,0x76a,0x66,0x16f,0x265,0x36c,0xc6c,0xd65,0xe6f,0xf66,0x86a,0x963,0xa69,0xb60,0x5f0,0x4f9,0x7f3,0x6fa,0x1f6,0xff,0x3f5,0x2fc,0xdfc,0xcf5,0xfff,0xef6,0x9fa,0x8f3,0xbf9,0xaf0,0x650,0x759,0x453,0x55a,0x256,0x35f,0x55,0x15c,0xe5c,0xf55,0xc5f,0xd56,0xa5a,0xb53,0x859,0x950,0x7c0,0x6c9,0x5c3,0x4ca,0x3c6,0x2cf,0x1c5,0xcc,0xfcc,0xec5,0xdcf,0xcc6,0xbca,0xac3,0x9c9,0x8c0,0x8c0,0x9c9,0xac3,0xbca,0xcc6,0xdcf,0xec5,0xfcc,0xcc,0x1c5,0x2cf,0x3c6,0x4ca,0x5c3,0x6c9,0x7c0,0x950,0x859,0xb53,0xa5a,0xd56,0xc5f,0xf55,0xe5c,0x15c,0x55,0x35f,0x256,0x55a,0x453,0x759,0x650,0xaf0,0xbf9,0x8f3,0x9fa,0xef6,0xfff,0xcf5,0xdfc,0x2fc,0x3f5,0xff,0x1f6,0x6fa,0x7f3,0x4f9,0x5f0,0xb60,0xa69,0x963,0x86a,0xf66,0xe6f,0xd65,0xc6c,0x36c,0x265,0x16f,0x66,0x76a,0x663,0x569,0x460,0xca0,0xda9,0xea3,0xfaa,0x8a6,0x9af,0xaa5,0xbac,0x4ac,0x5a5,0x6af,0x7a6,0xaa,0x1a3,0x2a9,0x3a0,0xd30,0xc39,0xf33,0xe3a,0x936,0x83f,0xb35,0xa3c,0x53c,0x435,0x73f,0x636,0x13a,0x33,0x339,0x230,0xe90,0xf99,0xc93,0xd9a,0xa96,0xb9f,0x895,0x99c,0x69c,0x795,0x49f,0x596,0x29a,0x393,0x99,0x190,0xf00,0xe09,0xd03,0xc0a,0xb06,0xa0f,0x905,0x80c,0x70c,0x605,0x50f,0x406,0x30a,0x203,0x109,0x0];
const TT=[[],[0,8,3],[0,1,9],[1,8,3,9,8,1],[1,2,10],[0,8,3,1,2,10],[9,2,10,0,2,9],[2,8,3,2,10,8,10,9,8],[3,11,2],[0,11,2,8,11,0],[1,9,0,2,3,11],[1,11,2,1,9,11,9,8,11],[3,10,1,11,10,3],[0,10,1,0,8,10,8,11,10],[3,9,0,3,11,9,11,10,9],[9,8,10,10,8,11],[4,7,8],[4,3,0,7,3,4],[0,1,9,8,4,7],[4,1,9,4,7,1,7,3,1],[1,2,10,8,4,7],[3,4,7,3,0,4,1,2,10],[9,2,10,9,0,2,8,4,7],[2,10,9,2,9,7,2,7,3,7,9,4],[8,4,7,3,11,2],[11,4,7,11,2,4,2,0,4],[9,0,1,8,4,7,2,3,11],[4,7,11,9,4,11,9,11,2,9,2,1],[3,10,1,3,11,10,7,8,4],[1,11,10,1,4,11,1,0,4,7,11,4],[4,7,8,9,0,11,9,11,10,11,0,3],[4,7,11,4,11,9,9,11,10],[9,5,4],[9,5,4,0,8,3],[0,5,4,1,5,0],[8,5,4,8,3,5,3,1,5],[1,2,10,9,5,4],[3,0,8,1,2,10,4,9,5],[5,2,10,5,4,2,4,0,2],[2,10,5,3,2,5,3,5,4,3,4,8],[9,5,4,2,3,11],[0,11,2,0,8,11,4,9,5],[0,5,4,0,1,5,2,3,11],[2,1,5,2,5,8,2,8,11,4,8,5],[10,3,11,10,1,3,9,5,4],[4,9,5,0,8,1,8,10,1,8,11,10],[5,4,0,5,0,11,5,11,10,11,0,3],[5,4,8,5,8,10,10,8,11],[9,7,8,5,7,9],[9,3,0,9,5,3,5,7,3],[0,7,8,0,1,7,1,5,7],[1,5,3,3,5,7],[9,7,8,9,5,7,10,1,2],[10,1,2,9,5,0,5,3,0,5,7,3],[8,0,2,8,2,5,8,5,7,10,5,2],[2,10,5,2,5,3,3,5,7],[7,9,5,7,8,9,3,11,2],[9,5,7,9,7,2,9,2,0,2,7,11],[2,3,11,0,1,8,1,7,8,1,5,7],[11,2,1,11,1,7,7,1,5],[9,5,8,8,5,7,10,1,3,10,3,11],[5,7,0,5,0,9,7,11,0,1,0,10,11,10,0],[11,10,0,11,0,3,10,5,0,8,0,7,5,7,0],[11,10,5,7,11,5],[10,6,5],[0,8,3,5,10,6],[9,0,1,5,10,6],[1,8,3,1,9,8,5,10,6],[1,6,5,2,6,1],[1,6,5,1,2,6,3,0,8],[9,6,5,9,0,6,0,2,6],[5,9,8,5,8,2,5,2,6,3,2,8],[2,3,11,10,6,5],[11,0,8,11,2,0,10,6,5],[0,1,9,2,3,11,5,10,6],[5,10,6,1,9,2,9,11,2,9,8,11],[6,3,11,6,5,3,5,1,3],[0,8,11,0,11,5,0,5,1,5,11,6],[3,11,6,0,3,6,0,6,5,0,5,9],[6,5,9,6,9,11,11,9,8],[5,10,6,4,7,8],[4,3,0,4,7,3,6,5,10],[1,9,0,5,10,6,8,4,7],[10,6,5,1,9,7,1,7,3,7,9,4],[6,1,2,6,5,1,4,7,8],[1,2,5,5,2,6,3,0,4,3,4,7],[8,4,7,9,0,5,0,6,5,0,2,6],[7,3,9,7,9,4,3,2,9,5,9,6,2,6,9],[3,11,2,7,8,4,10,6,5],[5,10,6,4,7,2,4,2,0,2,7,11],[0,1,9,4,7,8,2,3,11,5,10,6],[9,2,1,9,11,2,9,4,11,7,11,4,5,10,6],[8,4,7,3,11,5,3,5,1,5,11,6],[5,1,11,5,11,6,1,0,11,7,11,4,0,4,11],[0,5,9,0,6,5,0,3,6,11,6,3,8,4,7],[6,5,9,6,9,11,4,7,9,7,11,9],[10,4,9,6,4,10],[4,10,6,4,9,10,0,8,3],[10,0,1,10,6,0,6,4,0],[8,3,1,8,1,6,8,6,4,6,1,10],[1,4,9,1,2,4,2,6,4],[3,0,8,1,2,9,2,4,9,2,6,4],[0,2,4,4,2,6],[8,3,2,8,2,4,4,2,6],[10,4,9,10,6,4,11,2,3],[0,8,2,2,8,11,4,9,10,4,10,6],[3,11,2,0,1,6,0,6,4,6,1,10],[6,4,1,6,1,10,4,8,1,2,1,11,8,11,1],[9,6,4,9,3,6,9,1,3,11,6,3],[8,11,1,8,1,0,11,6,1,9,1,4,6,4,1],[3,11,6,3,6,0,0,6,4],[6,4,8,11,6,8],[7,10,6,7,8,10,8,9,10],[0,7,3,0,10,7,0,9,10,6,7,10],[10,6,7,1,10,7,1,7,8,1,8,0],[10,6,7,10,7,1,1,7,3],[1,2,6,1,6,8,1,8,9,8,6,7],[2,6,9,2,9,1,6,7,9,0,9,3,7,3,9],[7,8,0,7,0,6,6,0,2],[7,3,2,6,7,2],[2,3,11,10,6,8,10,8,9,8,6,7],[2,0,7,2,7,11,0,9,7,6,7,10,9,10,7],[1,8,0,1,7,8,1,10,7,6,7,10,2,3,11],[11,2,1,11,1,7,10,6,1,6,7,1],[8,9,6,8,6,7,9,1,6,11,6,3,1,3,6],[0,9,1,11,6,7],[7,8,0,7,0,6,3,11,0,11,6,0],[7,11,6],[7,6,11],[3,0,8,11,7,6],[0,1,9,11,7,6],[8,1,9,8,3,1,11,7,6],[10,1,2,6,11,7],[1,2,10,3,0,8,6,11,7],[2,9,0,2,10,9,6,11,7],[6,11,7,2,10,3,10,8,3,10,9,8],[7,2,3,6,2,7],[7,0,8,7,6,0,6,2,0],[2,7,6,2,3,7,0,1,9],[1,6,2,1,8,6,1,9,8,8,7,6],[10,7,6,10,1,7,1,3,7],[10,7,6,1,7,10,1,8,7,1,0,8],[0,3,7,0,7,10,0,10,9,6,10,7],[7,6,10,7,10,8,8,10,9],[6,8,4,11,8,6],[3,6,11,3,0,6,0,4,6],[8,6,11,8,4,6,9,0,1],[9,4,6,9,6,3,9,3,1,11,3,6],[6,8,4,6,11,8,2,10,1],[1,2,10,3,0,11,0,6,11,0,4,6],[4,11,8,4,6,11,0,2,9,2,10,9],[10,9,3,10,3,2,9,4,3,11,3,6,4,6,3],[8,2,3,8,4,2,4,6,2],[0,4,2,4,6,2],[1,9,0,2,3,4,2,4,6,4,3,8],[1,9,4,1,4,2,2,4,6],[8,1,3,8,6,1,8,4,6,6,10,1],[10,1,0,10,0,6,6,0,4],[4,6,3,4,3,8,6,10,3,0,3,9,10,9,3],[10,9,4,6,10,4],[4,9,5,7,6,11],[0,8,3,4,9,5,11,7,6],[5,0,1,5,4,0,7,6,11],[11,7,6,8,3,4,3,5,4,3,1,5],[9,5,4,10,1,2,7,6,11],[6,11,7,1,2,10,0,8,3,4,9,5],[7,6,11,5,4,10,4,2,10,4,0,2],[3,4,8,3,5,4,3,2,5,10,5,2,11,7,6],[7,2,3,7,6,2,5,4,9],[9,5,4,0,8,6,0,6,2,6,8,7],[3,6,2,3,7,6,1,5,0,5,4,0],[6,2,8,6,8,7,2,1,8,4,8,5,1,5,8],[9,5,4,10,1,6,1,7,6,1,3,7],[1,6,10,1,7,6,1,0,7,8,7,0,9,5,4],[4,0,10,4,10,5,0,3,10,6,10,7,3,7,10],[7,6,10,7,10,8,5,4,10,4,8,10],[6,9,5,6,11,9,11,8,9],[3,6,11,0,6,3,0,5,6,0,9,5],[0,11,8,0,5,11,0,1,5,5,6,11],[6,11,3,6,3,5,5,3,1],[1,2,10,9,5,11,9,11,8,11,5,6],[0,11,3,0,6,11,0,9,6,5,6,9,1,2,10],[11,8,5,11,5,6,8,0,5,10,5,2,0,2,5],[6,11,3,6,3,5,2,10,3,10,5,3],[5,8,9,5,2,8,5,6,2,3,8,2],[9,5,6,9,6,0,0,6,2],[1,5,8,1,8,0,5,6,8,3,8,2,6,2,8],[1,5,6,2,1,6],[1,3,6,1,6,10,3,8,6,5,6,9,8,9,6],[10,1,0,10,0,6,9,5,0,5,6,0],[0,3,8,5,6,10],[10,5,6],[11,5,10,7,5,11],[11,5,10,11,7,5,8,3,0],[5,11,7,5,10,11,1,9,0],[10,7,5,10,11,7,9,8,1,8,3,1],[11,1,2,11,7,1,7,5,1],[0,8,3,1,2,7,1,7,5,7,2,11],[9,7,5,9,2,7,9,0,2,2,11,7],[7,5,2,7,2,11,5,9,2,3,2,8,9,8,2],[2,5,10,2,3,5,3,7,5],[8,2,0,8,5,2,8,7,5,10,2,5],[9,0,1,5,10,3,5,3,7,3,10,2],[9,8,2,9,2,1,8,7,2,10,2,5,7,5,2],[1,3,5,3,7,5],[0,8,7,0,7,1,1,7,5],[9,0,3,9,3,5,5,3,7],[9,8,7,5,9,7],[5,8,4,5,10,8,10,11,8],[5,0,4,5,11,0,5,10,11,11,3,0],[0,1,9,8,4,10,8,10,11,10,4,5],[10,11,4,10,4,5,11,3,4,9,4,1,3,1,4],[2,5,1,2,8,5,2,11,8,4,5,8],[0,4,11,0,11,3,4,5,11,2,11,1,5,1,11],[0,2,5,0,5,9,2,11,5,4,5,8,11,8,5],[9,4,5,2,11,3],[2,5,10,3,5,2,3,4,5,3,8,4],[5,10,2,5,2,4,4,2,0],[3,10,2,3,5,10,3,8,5,4,5,8,0,1,9],[5,10,2,5,2,4,1,9,2,9,4,2],[8,4,5,8,5,3,3,5,1],[0,4,5,1,0,5],[8,4,5,8,5,3,9,0,5,0,3,5],[9,4,5],[4,11,7,4,9,11,9,10,11],[0,8,3,4,9,7,9,11,7,9,10,11],[1,10,11,1,11,4,1,4,0,7,4,11],[3,1,4,3,4,8,1,10,4,7,4,11,10,11,4],[4,11,7,9,11,4,9,2,11,9,1,2],[9,7,4,9,11,7,9,1,11,2,11,1,0,8,3],[11,7,4,11,4,2,2,4,0],[11,7,4,11,4,2,8,3,4,3,2,4],[2,9,10,2,7,9,2,3,7,7,4,9],[9,10,7,9,7,4,10,2,7,8,7,0,2,0,7],[3,7,10,3,10,2,7,4,10,1,10,0,4,0,10],[1,10,2,8,7,4],[4,9,1,4,1,7,7,1,3],[4,9,1,4,1,7,0,8,1,8,7,1],[4,0,3,7,4,3],[4,8,7],[9,10,8,10,11,8],[3,0,9,3,9,11,11,9,10],[0,1,10,0,10,8,8,10,11],[3,1,10,11,3,10],[1,2,11,1,11,9,9,11,8],[3,0,9,3,9,11,1,2,9,2,11,9],[0,2,11,8,0,11],[3,2,11],[2,3,8,2,8,10,10,8,9],[9,10,2,0,9,2],[2,3,8,2,8,10,0,1,8,1,10,8],[1,10,2],[1,3,8,9,1,8],[0,9,1],[0,3,8],[]];
const CORN=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const EDG=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];

/* mask3d: function (x,y,z)->0/1 over padded grid; dims padded; sp spacing [sx,sy,sz]
   returns {verts:[[x,y,z]...], area, volume} */
function marchingCubes(get, NX, NY, NZ, sp) {
  let area = 0, vol = 0; const verts = [];
  const cval = new Array(8);
  for (let z = 0; z < NZ - 1; z++) for (let y = 0; y < NY - 1; y++) for (let x = 0; x < NX - 1; x++) {
    let ci = 0;
    for (let c = 0; c < 8; c++) { const v = get(x + CORN[c][0], y + CORN[c][1], z + CORN[c][2]); cval[c] = v; if (v < 0.5) ci |= (1 << c); }
    const em = ET[ci]; if (em === 0) continue;
    const ev = {};
    for (let e = 0; e < 12; e++) if (em & (1 << e)) {
      const a = EDG[e][0], b = EDG[e][1];
      ev[e] = [(x + (CORN[a][0] + CORN[b][0]) / 2) * sp[0], (y + (CORN[a][1] + CORN[b][1]) / 2) * sp[1], (z + (CORN[a][2] + CORN[b][2]) / 2) * sp[2]];
    }
    const tri = TT[ci];
    for (let t = 0; t < tri.length; t += 3) {
      const v0 = ev[tri[t]], v1 = ev[tri[t + 1]], v2 = ev[tri[t + 2]];
      verts.push(v0, v1, v2);
      // area
      const e1 = sub(v1, v0), e2 = sub(v2, v0), cr = cross(e1, e2);
      area += 0.5 * norm(cr);
      // signed volume (divergence theorem)
      vol += dot(v0, cross(v1, v2)) / 6;
    }
  }
  return { verts, area, volume: Math.abs(vol) };
}

const sub = (a, b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm = a => Math.sqrt(dot(a, a));

/* 3x3 symmetric eigen-decomposition (Jacobi). Returns {val:[λ1>=λ2>=λ3], vec:[v1,v2,v3]} */
function eig3(A) {
  let a = [[A[0][0],A[0][1],A[0][2]],[A[1][0],A[1][1],A[1][2]],[A[2][0],A[2][1],A[2][2]]];
  let V = [[1,0,0],[0,1,0],[0,0,1]];
  for (let iter = 0; iter < 100; iter++) {
    let p = 0, q = 1, off = Math.abs(a[0][1]);
    if (Math.abs(a[0][2]) > off) { p = 0; q = 2; off = Math.abs(a[0][2]); }
    if (Math.abs(a[1][2]) > off) { p = 1; q = 2; off = Math.abs(a[1][2]); }
    if (off < 1e-12) break;
    const app = a[p][p], aqq = a[q][q], apq = a[p][q];
    const phi = 0.5 * Math.atan2(2 * apq, aqq - app);
    const c = Math.cos(phi), s = Math.sin(phi);
    for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c*akp - s*akq; a[k][q] = s*akp + c*akq; }
    for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c*apk - s*aqk; a[q][k] = s*apk + c*aqk; }
    for (let k = 0; k < 3; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c*vkp - s*vkq; V[k][q] = s*vkp + c*vkq; }
  }
  const items = [0,1,2].map(i => ({ l: a[i][i], v: [V[0][i], V[1][i], V[2][i]] }));
  items.sort((x, y) => y.l - x.l);
  return { val: items.map(o => o.l), vec: items.map(o => o.v) };
}
function eig3sym(A) { return eig3(A).val; }

/* 3D convex hull (quickhull; farthest-point-first).
   ボクセル由来メッシュは同一平面上の格子点を大量に含むため、任意順の逐次挿入では
   面の向き判定が壊れて誤った凸包を返すことがある（例: 立方体で体積が2倍超）。
   最遠点優先 + スケール比例の許容誤差で共面点を安全に無視する。
   returns {volume, area} */
function convexHull3D(rawPoints) {
  // dedupe (mesh vertices are shared across triangles → many duplicates)
  const seen = new Set(); const P = [];
  for (const p of rawPoints) { const k = p[0].toFixed(4) + ',' + p[1].toFixed(4) + ',' + p[2].toFixed(4); if (!seen.has(k)) { seen.add(k); P.push(p); } }
  const n = P.length;
  if (n < 4) return { volume: 0, area: 0 };
  // scale-aware tolerance
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of P) for (let a = 0; a < 3; a++) { if (p[a] < lo[a]) lo[a] = p[a]; if (p[a] > hi[a]) hi[a] = p[a]; }
  const diag = Math.sqrt((hi[0]-lo[0])**2 + (hi[1]-lo[1])**2 + (hi[2]-lo[2])**2);
  const EPS = Math.max(1e-9, diag * 1e-7);
  // 初期4頂点: 軸端点の最遠ペア → 直線から最遠 → 平面から最遠
  const ext = [];
  for (let a = 0; a < 3; a++) {
    let imin = 0, imax = 0;
    for (let i = 1; i < n; i++) { if (P[i][a] < P[imin][a]) imin = i; if (P[i][a] > P[imax][a]) imax = i; }
    ext.push(imin, imax);
  }
  let i0 = ext[0], i1 = ext[1], best = -1;
  for (let u = 0; u < ext.length; u++) for (let v = u + 1; v < ext.length; v++) {
    const d = norm(sub(P[ext[u]], P[ext[v]]));
    if (d > best) { best = d; i0 = ext[u]; i1 = ext[v]; }
  }
  if (best < EPS) return { volume: 0, area: 0 };
  const d01 = sub(P[i1], P[i0]), l01 = norm(d01) || 1;
  let i2 = -1; best = EPS;
  for (let i = 0; i < n; i++) {
    if (i === i0 || i === i1) continue;
    const d = norm(cross(d01, sub(P[i], P[i0]))) / l01;
    if (d > best) { best = d; i2 = i; }
  }
  if (i2 < 0) return { volume: 0, area: 0 };
  let n0 = cross(sub(P[i1], P[i0]), sub(P[i2], P[i0])); const ln0 = norm(n0) || 1;
  n0 = [n0[0]/ln0, n0[1]/ln0, n0[2]/ln0];
  let i3 = -1; best = EPS;
  for (let i = 0; i < n; i++) {
    if (i === i0 || i === i1 || i === i2) continue;
    const d = Math.abs(dot(sub(P[i], P[i0]), n0));
    if (d > best) { best = d; i3 = i; }
  }
  if (i3 < 0) return { volume: 0, area: 0 };
  // 内部参照点 = 初期四面体の重心。
  // （全点重心は、球のような対称形状では初期四面体の面上に乗り、面の向きが決まらず凸包が壊れる）
  const C = [0, 1, 2].map(k => (P[i0][k] + P[i1][k] + P[i2][k] + P[i3][k]) / 4);
  function mkFace(a, b, c) {
    let no = cross(sub(P[b], P[a]), sub(P[c], P[a]));
    if (dot(sub(C, P[a]), no) > 0) { const t = b; b = c; c = t; no = cross(sub(P[b], P[a]), sub(P[c], P[a])); }
    const ln = norm(no) || 1;
    return { a, b, c, n: [no[0]/ln, no[1]/ln, no[2]/ln], out: [], far: -1, fd: 0, dead: false };
  }
  let faces = [mkFace(i0, i1, i2), mkFace(i0, i1, i3), mkFace(i0, i2, i3), mkFace(i1, i2, i3)];
  const onHull = new Set([i0, i1, i2, i3]);
  // 各点を「最も外側にある面」の outside 集合へ（EPS 以内は凸包上とみなし捨てる）
  function assign(indices, targets) {
    for (const i of indices) {
      if (onHull.has(i)) continue;
      let bf = null, bd = EPS;
      for (const f of targets) {
        if (f.dead) continue;
        const d = dot(sub(P[i], P[f.a]), f.n);
        if (d > bd) { bd = d; bf = f; }
      }
      if (bf) { bf.out.push(i); if (bd > bf.fd) { bf.fd = bd; bf.far = i; } }
    }
  }
  const all = []; for (let i = 0; i < n; i++) all.push(i);
  assign(all, faces);
  for (let guard = 0; guard < 4 * n; guard++) {
    let fw = null;
    for (const f of faces) if (!f.dead && f.out.length) { fw = f; break; }
    if (!fw) break;
    const pi = fw.far, p = P[pi];
    const vis = [];
    for (const f of faces) if (!f.dead && dot(sub(p, P[f.a]), f.n) > EPS) vis.push(f);
    const edgeCount = new Map();
    const key = (u, v) => u < v ? u + '_' + v : v + '_' + u;
    for (const f of vis) for (const [u, v] of [[f.a, f.b], [f.b, f.c], [f.c, f.a]]) {
      const k = key(u, v); edgeCount.set(k, (edgeCount.get(k) || 0) + 1);
    }
    const orphans = [];
    for (const f of vis) { f.dead = true; for (const q of f.out) if (q !== pi) orphans.push(q); f.out = []; }
    onHull.add(pi);
    const fresh = [];
    for (const f of vis) for (const [u, v] of [[f.a, f.b], [f.b, f.c], [f.c, f.a]])
      if (edgeCount.get(key(u, v)) === 1) fresh.push(mkFace(u, v, pi));
    faces = faces.filter(f => !f.dead);
    faces.push(...fresh);
    assign(orphans, faces);
  }
  let vol = 0, area = 0;
  for (const f of faces) {
    const v0 = P[f.a], v1 = P[f.b], v2 = P[f.c];
    area += 0.5 * norm(cross(sub(v1, v0), sub(v2, v0)));
    vol += dot(v0, cross(v1, v2)) / 6;
  }
  const hv = new Set(); for (const f of faces) { hv.add(f.a); hv.add(f.b); hv.add(f.c); }
  return { volume: Math.abs(vol), area, pts: Array.from(hv, i => P[i]), normals: faces.map(f => f.n) };
}

/* AEE の表面積 — IBSI RDD2 の式どおり（ルジャンドル級数, ν=0..20, a>=b>=c） */
function aeeArea(a, b, c) {
  const a2 = 1 - (b * b) / (a * a), b2 = 1 - (c * c) / (a * a);   // α², β²
  const s = (a2 + b2) / 2, q = Math.max(a2 * b2, 0);              // αβ·x = s, (αβ)² = q
  // t_ν = (αβ)^ν P_ν(x) : (ν)t_ν = (2ν-1)·s·t_{ν-1} − (ν-1)·q·t_{ν-2}（α=0 や β=0 でも 0 除算しない）
  let t0 = 1, t1 = s, sum = 1 - t1 / 3;
  for (let v = 2; v <= 20; v++) {
    const t = ((2 * v - 1) * s * t1 - (v - 1) * q * t0) / v;
    sum += t / (1 - 4 * v * v); t0 = t1; t1 = t;
  }
  return 4 * Math.PI * a * b * sum;
}

/* 最小有向境界箱の3辺。箱の1面が凸包の面に接し、残り2軸は投影した2D凸包の辺に沿うとして、
 * 凸包の全ての面・辺を試す（軸に平行な箱も候補に含むので AABB を超えない）。
 * 近似であり、真の最小箱より大きいことがある（数ボクセルのROIで1〜2割、数百ボクセルの不規則な形で最大2%ほど）。実験台の6形状では差はない */
function ombb(P, normals) {
  const seen = new Set(), N = [[1,0,0],[0,1,0],[0,0,1]];
  for (const n of normals) {
    const s = (Math.abs(n[0]) > 1e-6 ? n[0] : Math.abs(n[1]) > 1e-6 ? n[1] : n[2]) < 0 ? -1 : 1;
    const k = n.map(v => (v * s + 0).toFixed(5)).join(); if (!seen.has(k)) { seen.add(k); N.push(n); }
  }
  let best = null;
  for (const w of N) {
    const t = Math.abs(w[0]) < 0.9 ? [1,0,0] : [0,1,0];
    let u = cross(w, t); const lu = norm(u); u = u.map(v => v / lu); const v = cross(w, u);
    let lo = Infinity, hi = -Infinity;
    const Q = P.map(p => { const h = dot(p, w); if (h < lo) lo = h; if (h > hi) hi = h; return [dot(p, u), dot(p, v)]; });
    Q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = pts => { const H = []; for (const q of pts) { while (H.length > 1 && (H[H.length-1][0]-H[H.length-2][0])*(q[1]-H[H.length-2][1]) - (H[H.length-1][1]-H[H.length-2][1])*(q[0]-H[H.length-2][0]) <= 1e-12) H.pop(); H.push(q); } H.pop(); return H; };
    const H = half(Q).concat(half(Q.slice().reverse()));
    for (let i = 0; i < H.length; i++) {
      const a = H[i], b = H[(i + 1) % H.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (l < 1e-9) continue;
      const c = (b[0]-a[0]) / l, s = (b[1]-a[1]) / l; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of H) { const x = c*q[0] + s*q[1], y = c*q[1] - s*q[0]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const vol = (x1-x0) * (y1-y0) * (hi-lo); if (!best || vol < best.vol) best = { vol, d: [x1-x0, y1-y0, hi-lo] };
    }
  }
  return best ? best.d : [0, 0, 0];
}

/* 最小体積外接楕円体の半軸 [a>=b>=c]（Khachiyan の重心座標降下法） */
function mvee(P, tol) {
  tol = tol || 1e-3; const n = P.length, d = 3; let u = new Float64Array(n).fill(1 / n), c, S;
  // 重み付き平均 c・共分散 S と、その逆行列によるマハラノビス距離²（4次元形式の M_i = 1 + m_i と等価）
  const stat = () => {
    c = [0,0,0]; S = [[0,0,0],[0,0,0],[0,0,0]];
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) c[a] += u[i] * P[i][a];
    for (let i = 0; i < n; i++) { const q = sub(P[i], c); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S[a][b] += u[i] * q[a] * q[b]; }
  };
  const maha = () => {
    const r0 = cross(S[1], S[2]), r1 = cross(S[2], S[0]), r2 = cross(S[0], S[1]), det = dot(S[0], r0);
    return P.map(p => { const q = sub(p, c); return (q[0]*(q[0]*r0[0]+q[1]*r0[1]+q[2]*r0[2]) + q[1]*(q[0]*r1[0]+q[1]*r1[1]+q[2]*r1[2]) + q[2]*(q[0]*r2[0]+q[1]*r2[1]+q[2]*r2[2])) / det; });
  };
  for (let it = 0; it < 5000; it++) {
    stat(); const m = maha(); let j = 0; for (let i = 1; i < n; i++) if (m[i] > m[j]) j = i;
    const Mj = 1 + m[j], step = (Mj - d - 1) / ((d + 1) * (Mj - 1));
    let e = 0; for (let i = 0; i < n; i++) { const v = (1 - step) * u[i] + (i === j ? step : 0); e += (v - u[i]) ** 2; u[i] = v; }
    if (Math.sqrt(e) < tol) break;
  }
  stat(); const k = Math.max.apply(null, maha());     // k 倍して全頂点を確実に包む
  return eig3(S).val.map(l => Math.sqrt(Math.max(l, 1e-12) * k));
}

/* main: roi = {nx,ny,nz,sp:[sx,sy,sz],mask:Uint8Array,img:Float64Array(optional)} */
function morphology(roi) {
  const { nx, ny, nz, mask } = roi;
  const sp = roi.sp || [1, 1, 1];
  const Vk = sp[0] * sp[1] * sp[2];
  const idx = (x, y, z) => z * ny * nx + y * nx + x;
  // padded accessor
  const get = (x, y, z) => { const xi = x - 1, yi = y - 1, zi = z - 1; if (xi < 0 || yi < 0 || zi < 0 || xi >= nx || yi >= ny || zi >= nz) return 0; return mask[idx(xi, yi, zi)] ? 1 : 0; };
  const mc = marchingCubes(get, nx + 2, ny + 2, nz + 2, sp);
  const Vmesh = mc.volume, Surf = mc.area;
  // voxel positions (mm) & intensities
  const pos = [], inten = [];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (mask[idx(x, y, z)]) {
    pos.push([x * sp[0], y * sp[1], z * sp[2]]);
    inten.push(roi.img ? roi.img[idx(x, y, z)] : 0);
  }
  const Nv = pos.length;
  const Vvox = Nv * Vk;
  // centroids
  const mean = [0,0,0]; for (const p of pos) { mean[0]+=p[0]; mean[1]+=p[1]; mean[2]+=p[2]; } mean[0]/=Nv; mean[1]/=Nv; mean[2]/=Nv;
  // covariance
  const C = [[0,0,0],[0,0,0],[0,0,0]];
  for (const p of pos) { const d = sub(p, mean); for (let a=0;a<3;a++) for (let b=0;b<3;b++) C[a][b] += d[a]*d[b]; }
  for (let a=0;a<3;a++) for (let b=0;b<3;b++) C[a][b] /= Math.max(Nv - 1, 1);   /* 不偏共分散 (n-1): IBSIファントム参照値 11.4 / 9.31 / 8.54 と一致 */
  const ed = eig3(C); const ev = ed.val; const evec = ed.vec;
  /* 厚みのない向きの固有値は0とする（計算誤差で生じる微小な値も0にそろえる） */
  const flat = l => l > ev[0] * 1e-12 ? l : 0;
  const l1 = Math.max(ev[0], 0), l2 = flat(ev[1]), l3 = flat(ev[2]);
  const major = 4*Math.sqrt(l1), minor = 4*Math.sqrt(l2), least = 4*Math.sqrt(l3);
  // mesh verts for max diameter & convex hull (dedup lightly)
  const mv = mc.verts;
  // convex hull
  const hull = convexHull3D(mv);
  // max 3D diameter: brute force over hull-relevant points (use mesh verts, subsample if huge)
  const pts = hull.pts && hull.pts.length ? hull.pts : mv;
  let maxd2 = 0; for (let i = 0; i < pts.length; i++) for (let j = i+1; j < pts.length; j++) { const dx=pts[i][0]-pts[j][0],dy=pts[i][1]-pts[j][1],dz=pts[i][2]-pts[j][2],d2=dx*dx+dy*dy+dz*dz; if (d2>maxd2) maxd2=d2; }
  const maxDiam = Math.sqrt(maxd2);
  // intensity-weighted COM
  let comShift = 0;
  if (roi.img) { let sw=0, sa=0; const com=[0,0,0]; for (let i=0;i<Nv;i++){ const w=inten[i]; sw+=w; sa+=Math.abs(w); com[0]+=w*pos[i][0]; com[1]+=w*pos[i][1]; com[2]+=w*pos[i][2]; } if (Math.abs(sw)>1e-12*sa){ com[0]/=sw;com[1]/=sw;com[2]/=sw; comShift=norm(sub(mean,com)); } else comShift=NaN; }   /* 強度の合計が0なら強度重心は未定義 */
  // AABB
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9]; for (const p of pos){ for(let a=0;a<3;a++){ if(p[a]<mn[a])mn[a]=p[a]; if(p[a]>mx[a])mx[a]=p[a]; } }
  const ext=[mx[0]-mn[0]+sp[0],mx[1]-mn[1]+sp[1],mx[2]-mn[2]+sp[2]];
  const Vaabb=ext[0]*ext[1]*ext[2], Aaabb=2*(ext[0]*ext[1]+ext[1]*ext[2]+ext[0]*ext[2]);
  // AEE (semi-axes 2√λ)
  const ea=2*Math.sqrt(l1),eb=2*Math.sqrt(l2),ec=2*Math.sqrt(l3);
  const Vaee=4/3*Math.PI*ea*eb*ec;                    /* 平面のROIでは楕円体の体積が0なので体積密度が未定義（NaN）。線・1ボクセルでは面積も0なので両方とも未定義 */
  const Aee=eb>0?aeeArea(ea,eb,ec):NaN;
  // OMBB: 凸包の面・辺に沿う箱を総当たりして体積最小のものを採る
  const od = ombb(pts, hull.normals || []);
  const Vombb = od[0]*od[1]*od[2], Aombb = 2*(od[0]*od[1]+od[1]*od[2]+od[0]*od[2]);
  // MVEE: Khachiyan 法で凸包頂点を包む最小体積楕円体（IBSI SWZ1, τ=0.001）
  const me = mvee(pts);
  const Vmvee = 4/3*Math.PI*me[0]*me[1]*me[2], Amvee = aeeArea(me[0], me[1], me[2]);
  // Moran's I & Geary's C
  let moran=NaN,geary=NaN;                            /* 強度がすべて同じときは 0÷0 で未定義 */
  if (roi.img && inten.some(v => v !== inten[0])) {
    const mi=inten.reduce((a,b)=>a+b,0)/Nv; let denom=0; for(const v of inten) denom+=(v-mi)*(v-mi);
    let Ws=0,numI=0,numC=0;
    for (let i=0;i<Nv;i++) for (let j=0;j<Nv;j++) if(i!==j){ const dx=pos[i][0]-pos[j][0],dy=pos[i][1]-pos[j][1],dz=pos[i][2]-pos[j][2]; const w=1/Math.sqrt(dx*dx+dy*dy+dz*dz); Ws+=w; numI+=w*(inten[i]-mi)*(inten[j]-mi); numC+=w*(inten[i]-inten[j])*(inten[i]-inten[j]); }
    moran = (Nv/Ws)*numI/denom;
    geary = ((Nv-1)/(2*Ws))*numC/denom;
  }
  const meanI = roi.img ? inten.reduce((a,b)=>a+b,0)/Nv : 0;
  const sphericity = Math.pow(36*Math.PI*Vmesh*Vmesh,1/3)/Surf;
  return {
    'Volume (mesh)': Vmesh,
    'Volume (voxel counting)': Vvox,
    'Surface area (mesh)': Surf,
    'Surface to volume ratio': Surf/Vmesh,
    'Compactness 1': Vmesh/(Math.sqrt(Math.PI)*Math.pow(Surf,1.5)),
    'Compactness 2': 36*Math.PI*Vmesh*Vmesh/Math.pow(Surf,3),
    'Spherical disproportion': Surf/Math.pow(36*Math.PI*Vmesh*Vmesh,1/3),
    'Sphericity': sphericity,
    'Asphericity': Math.pow(Math.pow(Surf,3)/(36*Math.PI*Vmesh*Vmesh),1/3)-1,
    'Centre of mass shift': comShift,
    'Maximum 3D diameter': maxDiam,
    'Major axis length': major,
    'Minor axis length': minor,
    'Least axis length': least,
    'Elongation': l1>0?Math.sqrt(l2/l1):NaN,
    'Flatness': l1>0?Math.sqrt(l3/l1):NaN,
    'Volume density (AABB)': Vmesh/Vaabb,
    'Area density (AABB)': Surf/Aaabb,
    'Volume density (AEE)': Vaee>0?Vmesh/Vaee:NaN,
    'Area density (AEE)': Surf/Aee,
    'Volume density (OMBB)': Vombb>0?Vmesh/Vombb:NaN,
    'Area density (OMBB)': Aombb>0?Surf/Aombb:NaN,
    'Volume density (MVEE)': Vmvee>0?Vmesh/Vmvee:NaN,
    'Area density (MVEE)': Amvee>0?Surf/Amvee:NaN,
    'Volume density (convex hull)': hull.volume>0?Vmesh/hull.volume:NaN,
    'Area density (convex hull)': hull.area>0?Surf/hull.area:NaN,
    'Integrated intensity': Vmesh*meanI,
    "Moran's I": moran,
    "Geary's C": geary,
    _mesh: mc, _hull: hull, _Nv: Nv
  };
}

const M = { marchingCubes, eig3sym, convexHull3D, morphology };
if (typeof module !== 'undefined' && module.exports) module.exports = M;
global.IBSI_MORPH = M;
})(typeof window !== 'undefined' ? window : globalThis);
