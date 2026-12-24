/* Vẽ tấm vé hẹn thành một tấm ảnh để lưu lại hoặc gửi đi.
   Không cần sửa file này, nội dung nằm ở config.js. */
(function () {
  'use strict';
  const W = 1080, CAO_ANH = 1010, H = 1600, SERIF = 'Cormorant, "Times New Roman", serif', TAY = 'Mali, "Segoe Print", cursive', THUONG = '"Be Vietnam Pro", sans-serif';
  const TAU = Math.PI * 2;

  // Cây đơn giản, chỉ dùng khi máy không chạy được 3D
  function veCay(g) {
    const n = g.createLinearGradient(0, 0, 0, CAO_ANH); n.addColorStop(0, '#050b1a'); n.addColorStop(1, '#1d3560');
    g.fillStyle = n; g.fillRect(0, 0, W, CAO_ANH);
    for (let i = 0; i < 1500; i++) {
      const t = Math.pow(Math.random(), 0.6), x = W / 2 + (Math.random() * 2 - 1) * 300 * t, y = 190 + t * 690;
      g.fillStyle = ['#ffc76b', '#ffe9c4', '#4f8a5a', '#2f6b4a', '#c03a50'][i % 5]; g.globalAlpha = 0.35 + Math.random() * 0.6;
      g.beginPath(); g.arc(x, y, 1.5 + Math.random() * 4, 0, TAU); g.fill();
    }
    g.globalAlpha = 1; g.fillStyle = '#ffe2a0'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 48; g.lineTo(W / 2 + Math.cos(a) * r, 165 + Math.sin(a) * r); }
    g.fill();
  }

  function vuaKhung(g, chu, kieu, co, rong) {
    do { g.font = kieu.replace('$', co); co -= 2; } while (g.measureText(chu).width > rong && co > 20);
  }

  window.veTamVe = function (C, anh, traSua) {
    const V = C.veHen || {}, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (anh) g.drawImage(anh, 0, 0, W, CAO_ANH); else veCay(g);

    // nửa dưới là giấy
    g.fillStyle = '#fbf2e0'; g.fillRect(0, CAO_ANH, W, H - CAO_ANH);
    g.strokeStyle = 'rgba(138,28,50,.35)'; g.lineWidth = 2; g.strokeRect(34, CAO_ANH + 42, W - 68, H - CAO_ANH - 76);
    // đường xé và hai lỗ bấm
    g.setLineDash([4, 18]); g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(95,16,34,.55)';
    g.beginPath(); g.moveTo(66, CAO_ANH + 10); g.lineTo(W - 66, CAO_ANH + 10); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#081226'; for (const x of [0, W]) { g.beginPath(); g.arc(x, CAO_ANH + 10, 34, 0, TAU); g.fill(); }

    const y = CAO_ANH, L = 84;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#8a1c32'; const td = V.tieuDe || 'Vé đi chơi'; vuaKhung(g, td, `600 $px ${SERIF}`, 94, W - L * 2); g.fillText(td, L, y + 152);
    g.fillStyle = '#3d2320';
    if (V.ngay) { vuaKhung(g, V.ngay, `500 $px ${TAY}`, 58, 600); g.fillText(V.ngay, L, y + 246); }
    if (V.gio) { vuaKhung(g, V.gio, `400 $px ${TAY}`, 42, 600); g.fillText(V.gio, L, y + 312); }
    let x = L;
    for (const [nhan, ten] of [['Khách mời', C.tenNguoiNhan], ['Người mời', C.tenNguoiGui]]) {
      if (!ten) continue;
      g.fillStyle = '#8b6a5b'; g.font = `400 27px ${THUONG}`; g.fillText(nhan, x, y + 426);
      g.fillStyle = '#3d2320'; g.font = `600 54px ${SERIF}`; g.fillText(ten, x, y + 484); x += Math.max(260, g.measureText(ten).width + 64);
    }

    // con dấu đóng hơi lệch cho giống thật
    const dau = V.dau || 'Đã nhận lời', kem = traSua ? V.dauTraSua || '' : '';
    g.save(); g.translate(W - 206, y + 316); g.rotate(-0.21); g.globalCompositeOperation = 'multiply';
    g.strokeStyle = g.fillStyle = 'rgba(163,35,60,.86)';
    g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 134, 0, TAU); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 118, 0, TAU); g.stroke();
    g.textAlign = 'center'; vuaKhung(g, dau, `600 $px ${SERIF}`, 48, 206); g.fillText(dau, 0, kem ? 2 : 14);
    if (kem) { vuaKhung(g, kem, `500 $px ${TAY}`, 30, 180); g.fillText(kem, 0, 46); }
    g.restore();
    return c;
  };
  window.veTamVe.coAnh = { w: W, h: CAO_ANH };
})();
