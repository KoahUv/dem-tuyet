/* Hộp nhạc và tiếng động, trình duyệt tự tổng hợp nên không cần file âm thanh nào.
   Giai điệu: "O Tannenbaum" và "Silent Night", đều là nhạc cổ đã hết bản quyền.
   Không cần sửa file này, nội dung nằm ở config.js. */
(function () {
  'use strict';

  const tanSo = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // Mỗi nốt: [số phím MIDI, số phách]. 0 là dấu lặng
  const F = 65, G = 67, A = 69, Bb = 70, C = 60, E = 64, C2 = 72, D2 = 74;
  const CAU_A = [[F, .75], [F, .25], [F, 1.5], [G, .5], [A, .75], [A, .25], [A, 1.5], [A, .5], [G, .5], [A, .5], [Bb, 1], [E, 1], [G, 1], [F, 1]];
  const TANNENBAUM = {
    nhip: 0.60, layDa: 0.5,
    not: [[C, .5], ...CAU_A, [0, .5], [C2, .5],
      [C2, .5], [A, .5], [D2, 1.5], [C2, .5], [C2, .5], [Bb, .5], [Bb, 1.5], [Bb, .5], [Bb, .5], [G, .5], [C2, 1.5], [Bb, .5], [Bb, .5], [A, .5], [A, 1.5], [C, .5],
      ...CAU_A, [0, 1]],
    hop: 'F F C F F C C F F F C F',
  };
  const d = (n) => n + 5;                       // chuyển từ Đô trưởng sang Fa trưởng
  const VE = [[67, 1.5], [69, .5], [67, 1], [64, 3]], VE2 = [[69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1]];
  const DEM_THANH = {
    nhip: 0.66, layDa: 0,
    not: [...VE, ...VE, [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], ...VE2, ...VE, ...VE2, ...VE,
      [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1.5], [67, .5], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]].map(([n, p]) => [d(n), p]),
    hop: 'F F F F C C F F B B F F B B F F C C F F F C F F',
  };
  const HOP_AM = { F: [53, 60, 69], C: [48, 58, 64], B: [46, 58, 65] };
  const NGU_CUNG = [65, 67, 69, 72, 74];
  const bac = (i) => NGU_CUNG[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

  window.taoAmThanh = function ({ amLuong = 0.6, ctx = null } = {}) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC && !ctx) return null;
    const mucTong = Math.min(1, Math.max(0, amLuong)) * 0.9;
    let tong, nhacG, tiengG, nhieu, hen = 0, hangDoi = [], hetLuc = 0, baiSo = 0, henTat = 0;

    function dung() {
      tong = ctx.createGain(); tong.gain.value = mucTong;
      const nen = ctx.createDynamicsCompressor(); nen.threshold.value = -14; nen.ratio.value = 5; nen.release.value = 0.3;
      tong.connect(nen).connect(ctx.destination);
      // tiếng vang của căn phòng nhỏ
      const n = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let k = 0; k < 2; k++) { const b = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * 0.45; b[i] = l * Math.pow(1 - i / n, 3.2); } }
      const vang = ctx.createConvolver(); vang.buffer = ir;
      const vangG = ctx.createGain(); vangG.gain.value = 0.5; vang.connect(vangG).connect(tong);
      nhacG = ctx.createGain(); tiengG = ctx.createGain(); nhacG.gain.value = 0.9;
      for (const g of [nhacG, tiengG]) { g.connect(tong); g.connect(vang); }
      nhieu = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const b = nhieu.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    if (ctx) dung();

    // Một chiếc răng hộp nhạc: âm gốc ngân dài, hoạ âm cao tắt nhanh
    function gay(phim, t, manh, ra, ngan = 1.9) {
      const f = tanSo(phim);
      for (const [he, muc, tat] of [[1, 1, 1], [2.004, .20, .5], [5.4, .07, .10]]) {
        if (f * he > 11000) continue;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f * he;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(manh * muc, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + ngan * tat);
        o.connect(g).connect(ra); o.start(t); o.stop(t + ngan * tat + 0.02);
      }
    }
    function xuyt(t, dai, loai, tu, den, manh, dinh = 0.1) {
      const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = nhieu; s.loop = true; l.type = loai; l.Q.value = 0.8;
      l.frequency.setValueAtTime(tu, t); l.frequency.exponentialRampToValueAtTime(den, t + dai);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(manh, t + dai * dinh); g.gain.exponentialRampToValueAtTime(0.0001, t + dai);
      s.connect(l).connect(g).connect(tiengG); s.start(t, Math.random() * 0.5); s.stop(t + dai + 0.02);
    }

    function xepBai(bai, t0) {
      const ds = [], n = bai.nhip; let t = t0;
      for (const [phim, phach] of bai.not) {
        if (phim) { ds.push([t + Math.random() * 0.012, phim + 12, 0.17 + Math.random() * 0.02, 2.1]); if (phach >= 2) ds.push([t + n, phim + 24, 0.03, 1.4]); }
        t += phach * n;
      }
      bai.hop.split(' ').forEach((h, i) => {
        const dau = t0 + (bai.layDa + i * 3) * n, [a, b, c] = HOP_AM[h];
        ds.push([dau, a + 12, 0.095, 2.6], [dau + n, b + 12, 0.045, 1.6], [dau + 2 * n, c + 12, 0.045, 1.6]);
      });
      ds.sort((x, y) => x[0] - y[0]);
      return { ds, het: t };
    }
    function tiepNhac(truoc) {
      while (true) {
        if (!hangDoi.length) { const b = xepBai([TANNENBAUM, DEM_THANH][baiSo++ % 2], hetLuc); hangDoi = b.ds; hetLuc = b.het + 1.6; }
        if (hangDoi[0][0] > ctx.currentTime + truoc) return;
        const [t, phim, manh, ngan] = hangDoi.shift();
        if (t > ctx.currentTime - 0.05) gay(phim, Math.max(t, ctx.currentTime), manh, nhacG, ngan);
      }
    }
    const luc = () => ctx.currentTime + 0.02;
    const dangMo = (f) => (...a) => { if (ctx && tong) f(...a); };

    return {
      // phải gọi trong một cú chạm thì điện thoại mới cho phát tiếng
      mo() { if (!ctx) { ctx = new AC(); dung(); } if (ctx.state !== 'running') ctx.resume().catch(() => {}); },
      batTat: dangMo((bat) => {
        clearTimeout(henTat); const t = ctx.currentTime;
        tong.gain.cancelScheduledValues(t); tong.gain.setTargetAtTime(bat ? mucTong : 0, t, 0.06);
        if (bat) ctx.resume().catch(() => {}); else henTat = setTimeout(() => ctx.suspend().catch(() => {}), 350);
      }),
      choiNhac: dangMo((tre = 0.2) => {
        clearInterval(hen); hangDoi = []; baiSo = 0; hetLuc = ctx.currentTime + tre;
        nhacG.gain.cancelScheduledValues(0); nhacG.gain.setValueAtTime(0.9, ctx.currentTime);
        tiepNhac(1.5); hen = setInterval(() => { if (ctx.state === 'running') tiepNhac(1.5); }, 350);
      }),
      dungNhac: dangMo(() => { clearInterval(hen); hangDoi = []; nhacG.gain.setTargetAtTime(0, ctx.currentTime, 0.25); }),

      // chuỗi nốt leo dần theo đốm sáng, tới ngọn thì ngân hợp âm cùng ngôi sao
      thapCay: dangMo((nhanh) => {
        const t = luc(), dai = nhanh ? 1.3 : 4.35, N = nhanh ? 8 : 27, dau = nhanh ? 0 : 0.35;
        for (let i = 0; i < N; i++) gay(bac(i * (nhanh ? 2 : .62) | 0), t + dau + Math.pow(i / N, 0.92) * (dai - dau), 0.05 + 0.07 * i / N, tiengG, 1.1);
        const s = t + (nhanh ? 1.4 : 4.82);
        if (!nhanh) xuyt(t + 3.1, 1.75, 'highpass', 2500, 7500, 0.035, 0.94);
        [65, 72, 77, 81, 84, 89].forEach((n, i) => gay(n, s + i * 0.035, 0.12, tiengG, 3));
      }),
      moChau: dangMo((i, ve) => { const t = luc(); (ve ? [0, 2, 4, 5] : [0, 2, 3]).forEach((b, k) => gay(bac(5 + b + i % 3), t + k * 0.085, 0.10, tiengG, 1.7)); }),
      dongThiep: dangMo(() => xuyt(luc(), 0.22, 'bandpass', 2400, 900, 0.05, 0.3)),
      lacChuong: dangMo(() => { const t = luc(); for (let i = 0; i < 6; i++) { const m = 0.028 * (1 - i / 8); gay(100 + (i % 2) * 3, t + i * 0.105, m, tiengG, 0.25); gay(107, t + i * 0.105 + 0.01, m * 0.7, tiengG, 0.2); } }),
      nhayTuyet: dangMo((i) => { const t = luc(); [0, 4, 7].forEach((b, k) => gay((i ? 84 : 77) + b, t + k * 0.07, 0.07, tiengG, 0.5)); }),
      saoBang: dangMo(() => { const t = luc(); for (let k = 0; k < 7; k++) gay(bac(17 - k), t + k * 0.055, 0.04, tiengG, 0.9); }),
      // chuông xe tuần lộc: từ xa lại gần rồi xa dần
      chuongXe: dangMo(() => {
        const t = luc();
        for (let k = 0; k < 24; k++) { const m = 0.034 * Math.pow(Math.sin((k + 0.5) / 24 * Math.PI), 1.4), s = t + k * 0.24 + (k % 2) * 0.035; gay(98 + (k % 2) * 3, s, m, tiengG, 0.24); gay(105, s + 0.012, m * 0.7, tiengG, 0.2); }
      }),
      // ly trà sữa đáp xuống tuyết
      traSua: dangMo(() => { const t = luc() + 0.85; xuyt(t, 0.22, 'lowpass', 420, 90, 0.4, 0.03); [77, 84, 89].forEach((n, i) => gay(n, t + 0.05 + i * 0.07, 0.08, tiengG, 0.6)); }),
      moHop: dangMo(() => {
        const t = luc(); xuyt(t, 0.9, 'bandpass', 400, 4200, 0.09, 0.5);
        for (let k = 0; k < 14; k++) gay(bac(4 + k), t + 0.35 + k * 0.115, 0.075, tiengG, 1.6);
      }),
      phao: dangMo((ds) => ds.forEach((s) => { const t = luc() + s; xuyt(t, 0.7, 'lowpass', 240, 60, 0.32, 0.02); xuyt(t + 0.28, 0.9, 'highpass', 5200, 7000, 0.022, 0.15); })),
      dongY: dangMo(() => { const t = luc(); [65, 69, 72, 77, 81, 84].forEach((n, i) => gay(n, t + i * 0.075, 0.12, tiengG, 2.4)); }),
      get trangThai() { return ctx ? ctx.state : 'chua-mo'; },
      _xepHet: (giay) => { hetLuc = 0; tiepNhac(giay); },   // dùng khi kiểm thử
    };
  };
})();
