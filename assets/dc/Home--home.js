// Home: logic for the page's design-component template (see assets/dc.js)
window.__DC = (function () {
class Component extends DCLogic {
  renderVals() {
    const A = [-200, -100, -170, 15], a = [-1, -1, -6.5, 0.7], b = [0, 0, 11, 0.6], c = [-10, -10, -6.5, 0.7], x0 = [1, 0, -0.5, -1], y0 = [0, 0.5, 1.5, 1];
    const V = (x, y) => { let v = 0; for (let i = 0; i < 4; i++) v += A[i] * Math.exp(a[i] * (x - x0[i]) ** 2 + b[i] * (x - x0[i]) * (y - y0[i]) + c[i] * (y - y0[i]) ** 2); return v; };
    const P = (x, y) => [((x + 1.6) * 150).toFixed(1), ((2.05 - y) * 150).toFixed(1)];
    const N = 70, X = i => -1.6 + 2.9 * i / N, Y = j => -0.35 + 2.3 * j / N;
    const levels = [-140, -125, -110, -95, -80, -65, -50, -35, -20, -5, 10, 30, 60];
    const contours = levels.map((lv, k) => { let d = ''; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const q = [[X(i), Y(j)], [X(i + 1), Y(j)], [X(i + 1), Y(j + 1)], [X(i), Y(j + 1)]], v = q.map(p => V(p[0], p[1])), pts = []; for (let e = 0; e < 4; e++) { const v1 = v[e], v2 = v[(e + 1) % 4]; if ((v1 - lv) * (v2 - lv) < 0) { const t = (lv - v1) / (v2 - v1), p1 = q[e], p2 = q[(e + 1) % 4]; pts.push(P(p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1]))); } } if (pts.length >= 2) d += 'M' + pts[0][0] + ' ' + pts[0][1] + 'L' + pts[1][0] + ' ' + pts[1][1]; } return { d, color: k < 5 ? '#007273' : '#4D9C9C', w: k < 5 ? 1.3 : 0.9, delay: 'animation-delay: ' + (k * 0.08).toFixed(2) + 's' }; }).filter(o => o.d);
    const pts = [[-0.558, 1.442], [-0.70, 1.15], [-0.822, 0.624], [-0.45, 0.55], [-0.05, 0.467], [0.12, 0.35], [0.212, 0.293], [0.45, 0.12], [0.623, 0.028]];
    const mep = pts.map((p, i) => { const q = P(p[0], p[1]); return (i ? 'L' : 'M') + q[0] + ' ' + q[1]; }).join('');
    const mk = (p, label, dx, dy) => { const q = P(p[0], p[1]); return { x: q[0], y: q[1], tx: (+q[0] + dx).toFixed(1), ty: (+q[1] + dy).toFixed(1), label }; };
    const marks = [mk(pts[0], 'R', 10, -8), mk(pts[2], '‡₁', -26, 4), mk(pts[4], 'I', 4, -12), mk(pts[6], '‡₂', 8, -10), mk(pts[8], 'P', 10, 4)];
    return { contours, mep, marks };
  }
}
return Component;
})();
