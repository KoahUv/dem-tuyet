/* Điều khiển các cảnh. Không cần sửa file này, nội dung nằm ở config.js. */
(async function () {
  'use strict';

  const C = window.CAU_HINH || {};
  const $ = (id) => document.getElementById(id);
  const than = document.body;
  const itChuyenDong = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cho = (ms) => new Promise((r) => setTimeout(r, ms));
  const ghi = (id, chu) => { const e = $(id); e.textContent = chu || ''; e.hidden = !chu; };

  const muc = [
    ...(C.dieuAnhThich || []).map((d) => ({ ...d, loai: 'thu' })),
    ...(C.voucher || []).map((d) => ({ ...d, loai: 've' })),
  ];
  // Xen kẽ thiệp và vé để mở quả nào cũng bất ngờ
  const thu = muc.filter((m) => m.loai === 'thu'), ve = muc.filter((m) => m.loai === 've'), ds = [];
  while (thu.length || ve.length) { if (thu.length) ds.push(thu.shift()); if (ve.length) ds.push(ve.shift()); }

  /* ---------- Đổ chữ từ config ---------- */
  const loiGui = `${C.loiMoDau || 'Gửi'} ${C.tenGoi || '[tên người ấy]'},`;
  $('loi-gui').setAttribute('aria-label', loiGui);
  let dem = 0;
  loiGui.split(' ').forEach((tu, i) => {
    if (i) $('loi-gui').append(' ');
    const cum = document.createElement('span');
    cum.style.whiteSpace = 'nowrap'; cum.setAttribute('aria-hidden', 'true');
    for (const k of tu.normalize('NFC')) {
      const s = document.createElement('span');
      s.className = 'chu'; s.style.setProperty('--i', dem++); s.textContent = k;
      cum.append(s);
    }
    $('loi-gui').append(cum);
  });
  ghi('goi-y-cham', C.goiYThapSang || 'Chạm để thắp sáng');
  ghi('tieu-de-cuoi', C.tieuDeCuoi);
  ghi('loi-ru', C.loiRu);
  ghi('nut-dong-y', C.nutDongY || 'Đi chứ!');
  ghi('nut-tra-sua', C.nutTraSua);
  ghi('nut-xem-lai', C.nutXemLai || 'Xem lại');

  /* ---------- Nhạc ---------- */
  // Có song.mp3 thì phát file đó, không có thì chơi bản hộp nhạc tự tổng hợp
  const am = C.hopNhac !== false && window.taoAmThanh ? window.taoAmThanh({ amLuong: C.amLuong ?? 0.6 }) : null;
  const nhac = { a: null, bat: true, hong: !C.nhac, daMo: false, choHop: false };
  const keu = (ten, ...a) => { if (am && nhac.bat && nhac.daMo) am[ten](...a); };
  const rung = (ms) => { if (!itChuyenDong && navigator.vibrate) navigator.vibrate(ms); };
  if (C.nhac) {
    const a = nhac.a = new Audio();
    a.loop = true; a.preload = 'auto'; a.volume = 0;
    a.addEventListener('error', () => { nhac.hong = true; if (!am) $('nut-nhac').hidden = true; else if (nhac.choHop) hopNhac(); });
    a.addEventListener('playing', () => { $('nut-nhac').hidden = false; });
    a.src = C.nhac;
  }
  let toDan = 0;
  function hopNhac() { nhac.choHop = true; if (nhac.hong) keu('choiNhac', 0.4); }
  function phatNhac() {
    nhac.daMo = true;
    if (am && nhac.bat) { am.mo(); am.batTat(true); $('nut-nhac').hidden = false; }
    if (!nhac.a || nhac.hong || !nhac.bat) return;
    nhac.a.play().then(() => {
      const dich = Math.min(1, Math.max(0, C.amLuong ?? 0.6));
      clearInterval(toDan);
      toDan = setInterval(() => { nhac.a.volume = Math.min(dich, nhac.a.volume + dich / 24); if (nhac.a.volume >= dich) clearInterval(toDan); }, 80);
    }).catch(() => {});
  }
  $('nut-nhac').addEventListener('click', () => {
    nhac.bat = !nhac.bat;
    $('nut-nhac').setAttribute('aria-pressed', nhac.bat);
    $('nut-nhac').setAttribute('aria-label', nhac.bat ? 'Tắt tiếng' : 'Bật tiếng');
    if (nhac.bat) return phatNhac();
    if (nhac.a) nhac.a.pause();
    if (am) am.batTat(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (!nhac.daMo) return;
    if (!document.hidden) return phatNhac();
    if (nhac.a) nhac.a.pause();
    if (am) am.batTat(false);
  });

  /* ---------- Trạng thái ---------- */
  let canh = 'cho', S = null, dangMo = -1, goiYHen = 0, luot = 0;
  const daMo = new Set();
  const doiCanh = (ten) => { canh = ten; than.dataset.canh = ten; };
  const veDem = () => { $('so-dem').textContent = `${daMo.size}/${ds.length}`; $('bo-dem').setAttribute('aria-label', `Đã mở ${daMo.size} trên ${ds.length} quả châu`); };
  function goiY(chu, ms) {
    clearTimeout(goiYHen);
    $('goi-y').classList.toggle('hien', !!chu);
    if (chu) $('goi-y').textContent = chu;
    if (ms) goiYHen = setTimeout(() => $('goi-y').classList.remove('hien'), ms);
  }

  /* ---------- Nút bám theo quả châu ---------- */
  const nutChau = ds.map((m, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'qua-chau' + (m.loai === 've' ? ' vang' : '');
    b.setAttribute('aria-label', `Mở quả châu ${i + 1}`);
    b.addEventListener('click', () => { if (!vuaKeo) moChau(i); });
    $('cac-qua-chau').append(b);
    return b;
  });
  veDem();

  function bamTheo() {
    if (canh === 'cho') {
      const p = S.viTriDom();
      $('dom-sang').style.top = `${p.y}px`;
    } else if (canh === 'kham-pha') {
      nutChau.forEach((b, i) => {
        const p = S.viTriChau(i);
        b.style.transform = `translate(${p.x}px, ${p.y}px)`;
        b.style.pointerEvents = p.truoc > -0.12 ? 'auto' : 'none';
        b.style.zIndex = Math.round(p.truoc * 10) + 11;
      });
    } else if (canh === 'cho-qua') {
      const p = S.viTriHop();
      $('nut-hop-qua').style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
  }

  /* ---------- Vuốt để xoay ---------- */
  let ngon = null, vuaKeo = false;
  $('san').addEventListener('pointerdown', (e) => {
    if (canh !== 'kham-pha' || !S || ngon) return;
    ngon = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, x0: e.clientX, y0: e.clientY };
    vuaKeo = false;
  });
  addEventListener('pointermove', (e) => {
    if (!ngon || e.pointerId !== ngon.id) return;
    if (!vuaKeo) {
      if (Math.hypot(e.clientX - ngon.x0, e.clientY - ngon.y0) < 8) return;
      vuaKeo = true; S.keoBatDau(); ngon.x = e.clientX; ngon.y = e.clientY; ngon.t = e.timeStamp; return;
    }
    S.vetTay(e.clientX, e.clientY);
    S.keoDi(e.clientX - ngon.x, e.clientY - ngon.y, (e.timeStamp - ngon.t) / 1000);
    ngon.x = e.clientX; ngon.y = e.clientY; ngon.t = e.timeStamp;
  });
  const nhaTay = (e) => {
    if (!ngon || e.pointerId !== ngon.id) return;
    if (vuaKeo) { S.keoXong(e.timeStamp - ngon.t > 90); setTimeout(() => { vuaKeo = false; }, 60); }
    ngon = null;
  };
  addEventListener('pointerup', nhaTay);
  addEventListener('pointercancel', nhaTay);
  // chạm người tuyết thì hai bạn nhảy, chạm bầu trời thì có sao băng
  $('san').addEventListener('click', (e) => {
    if (canh !== 'kham-pha' || !S || vuaKeo || e.target !== $('san')) return;
    const gi = S.cham(e.clientX, e.clientY);
    if (gi === 'sao') keu('saoBang'); else if (gi === 'xe') keu('chuongXe'); else if (gi) { keu('nhayTuyet', +gi.slice(-1)); rung(10); }
  });

  /* ---------- 2. Thắp sáng ---------- */
  async function thapSang() {
    if (canh !== 'cho' || !than.classList.contains('san-sang')) return;
    const l = luot;
    phatNhac();
    doiCanh('thap');
    keu('thapCay', itChuyenDong || !S);
    if (S) await S.thapSang(); else await cho(700);
    if (l !== luot) return;
    hopNhac(); rung(18);
    if (S) S.hienHop();
    doiCanh('kham-pha');
    goiY(S ? 'Vuốt để xoay cây, chạm vào quả châu để mở' : 'Chạm vào từng quả châu để mở');
  }
  $('mo-dau').addEventListener('click', thapSang);

  /* ---------- 3. Mở thiệp ---------- */
  const the = (ten, lop, chu) => { const e = document.createElement(ten); if (lop) e.className = lop; if (chu) e.textContent = chu; return e; };
  const HINH = {
    an: 'M13 6v13M9.5 6v7.5a3.5 3.5 0 0 0 7 0V6M13 19v23M33 42V6c-5 2.5-7 9-7 18h7',
    phim: 'M7 18h34v23H7zM7 18l-1.5-7 33-6.5L40 11 7 18M14 9.6l5 5.8M23.5 7.8l5 5.8M33 6l5 5.6',
  };
  function dungThiep(m) {
    const to = the('div', `to ${m.loai}`);
    const chinh = the('p', 'chinh', m.noiDung || '[nội dung]'); chinh.id = 'thiep-chinh';
    if (m.loai === 'thu') {
      to.append(the('p', 'nho', m.tieuDe), chinh);
      if (m.ghiChu) to.append(the('p', 'phu', m.ghiChu));
      return to;
    }
    const trong = the('div', 've-trong'), thanVe = the('div', 've-than'), cuong = the('div', 've-cuong');
    thanVe.append(the('p', 'nho', m.tieuDe), chinh);
    if (m.ghiChu) thanVe.append(the('p', 'phu', m.ghiChu));
    const dl = the('dl');
    for (const [a, b] of [['Khách mời', C.tenNguoiNhan], ['Người mời', C.tenNguoiGui]]) if (b) { const d = the('div'); d.append(the('dt', '', a), the('dd', '', b)); dl.append(d); }
    thanVe.append(dl);
    const phim = /phim/i.test(`${m.tieuDe} ${m.noiDung}`);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 46 48'); svg.setAttribute('aria-hidden', 'true');
    const net = document.createElementNS(svg.namespaceURI, 'path');
    for (const [k, v] of Object.entries({ d: phim ? HINH.phim : HINH.an, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) net.setAttribute(k, v);
    svg.append(net); cuong.append(svg);
    trong.append(thanVe, cuong); to.append(trong);
    return to;
  }

  async function moChau(i) {
    if (canh !== 'kham-pha') return;
    const l = luot;
    dangMo = i;
    doiCanh('thiep'); goiY('');
    keu('moChau', i, ds[i].loai === 've'); rung(10);
    if (S) { S.toiChau(i); await cho(itChuyenDong ? 150 : 1050); }
    if (l !== luot) return;
    const nut = the('button', 'nut', 'Cất thiệp'); nut.id = 'nut-cat'; nut.type = 'button';
    if (ds[i].loai === 've') nut.textContent = 'Cất vé';
    nut.addEventListener('click', dongThiep);
    $('thiep').replaceChildren(dungThiep(ds[i]), nut);
    $('lop-thiep').classList.remove('dong');
    $('lop-thiep').hidden = false;
    nut.focus({ preventScroll: true });
    daMo.add(i); nutChau[i].classList.add('da-mo');
    nutChau[i].setAttribute('aria-label', `Quả châu ${i + 1}, đã mở`);
    veDem();
  }

  async function dongThiep() {
    if (dangMo < 0 || $('lop-thiep').hidden || $('lop-thiep').classList.contains('dong')) return;
    const l = luot, i = dangMo;
    dangMo = -1;
    $('lop-thiep').classList.add('dong'); keu('dongThiep');
    if (S) S.roiChau();
    await cho(280);
    $('lop-thiep').hidden = true;
    if (l !== luot) return;
    if (daMo.size === ds.length) return goiHopQua();
    doiCanh('kham-pha');
    nutChau[i].focus({ preventScroll: true }); nutChau[i].blur();
    // mở được một nửa thì cỗ xe tuần lộc bay ngang mặt trăng
    if (S && !itChuyenDong && daMo.size === Math.ceil(ds.length / 2)) {
      await cho(900);
      if (l !== luot || canh !== 'kham-pha') return;
      if (S.xeTuanLoc()) { keu('chuongXe'); goiY(C.goiYTuanLoc || '', 4600); }
    } else if (daMo.size === 1) goiY(`Còn ${ds.length - 1} quả nữa`, 3200);
  }
  $('lop-thiep').addEventListener('click', (e) => { if (e.target === $('lop-thiep')) dongThiep(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') dongThiep(); });

  /* ---------- 4. Hộp quà ---------- */
  async function goiHopQua() {
    const l = luot;
    doiCanh('cho-qua');
    await cho(S && !itChuyenDong ? 900 : 100);
    if (l !== luot) return;
    if (S) { S.khiRung = () => keu('lacChuong'); S.goiHop(); }
    $('nut-hop-qua').hidden = false;
    goiY(C.goiYHopQua || 'Chạm vào hộp quà');
  }
  $('nut-hop-qua').addEventListener('click', async () => {
    if (canh !== 'cho-qua') return;
    const l = luot;
    $('nut-hop-qua').hidden = true; goiY('');
    doiCanh('phao');
    keu('moHop'); rung([20, 60, 30]);
    if (S) {
      const tre = S.moHop();       // tên hiện trước, pháo hoa nổ sau
      if (!itChuyenDong) keu('phao', S.lucPhao.map((t) => t + tre));
      await cho(tre * 1000 + (itChuyenDong ? 500 : 2900));
    }
    if (l !== luot) return;
    if (S) S.lamDiu(true);
    doiCanh('ket');
    $('ket-dap').hidden = true; $('ket-hoi').hidden = false; $('ket').hidden = false;
  });

  let daTraSua = false;
  function dongY(traSua) {
    ghi('loi-dap', C.loiNhanDongY || '[lời nhắn đồng ý]');
    ghi('dap-them', traSua ? C.themKhiChonTraSua : '');
    $('ket-hoi').hidden = true; $('ket-dap').hidden = false;
    daTraSua = traSua; keu('dongY'); rung(18);
    if (traSua) keu('traSua');
    if (S) { S.vuiMung(traSua); S.banPhao(); if (!itChuyenDong) keu('phao', S.lucPhao); }
  }
  $('nut-dong-y').addEventListener('click', () => dongY(false));
  $('nut-tra-sua').addEventListener('click', () => dongY(true));

  /* ---------- Vé hẹn: ảnh để lưu hoặc gửi lại ---------- */
  const V = C.veHen || {};
  ghi('nut-lay-ve', V.nutLay || 'Lấy vé hẹn');
  let tepVe = null, linkVe = '';
  const guiDuoc = () => { try { return !!(tepVe && navigator.canShare && navigator.canShare({ files: [tepVe] })); } catch { return false; } };
  $('nut-lay-ve').addEventListener('click', async () => {
    const l = luot, k = window.veTamVe.coAnh;
    const tranh = window.veTamVe(C, S ? S.chup(k.w, k.h) : null, daTraSua);
    const anh = await new Promise((r) => tranh.toBlob(r, 'image/jpeg', 0.92));
    if (l !== luot || !anh) return;
    if (linkVe) URL.revokeObjectURL(linkVe);
    tepVe = new File([anh], 've-hen.jpg', { type: 'image/jpeg' }); linkVe = URL.createObjectURL(anh);
    // dùng data URL để nhấn giữ lưu ảnh được cả trong Messenger, Zalo
    $('anh-ve').src = tranh.toDataURL('image/jpeg', 0.92);
    $('anh-ve').alt = [V.tieuDe, V.ngay, V.gio].filter(Boolean).join(', ');
    const chamTay = matchMedia('(pointer: coarse)').matches;
    $('ve-huong-dan').textContent = chamTay ? 'Nhấn giữ vào vé để lưu ảnh' : ''; $('ve-huong-dan').hidden = !chamTay;
    $('nut-gui-ve').textContent = guiDuoc() ? V.nutGui || 'Gửi vé' : 'Tải ảnh';
    $('nut-gui-ve').hidden = chamTay && !guiDuoc();
    $('lop-ve').hidden = false; $('nut-dong-ve').focus({ preventScroll: true }); keu('moChau', 1, true);
  });
  $('nut-gui-ve').addEventListener('click', () => {
    if (guiDuoc()) return navigator.share({ files: [tepVe] }).catch(() => {});
    const a = document.createElement('a'); a.href = linkVe; a.download = 've-hen.jpg'; a.click();
  });
  const dongVe = () => { if ($('lop-ve').hidden) return; $('lop-ve').hidden = true; $('nut-lay-ve').focus({ preventScroll: true }); };
  $('nut-dong-ve').addEventListener('click', dongVe);
  $('lop-ve').addEventListener('click', (e) => { if (e.target === $('lop-ve')) dongVe(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') dongVe(); });

  $('nut-xem-lai').addEventListener('click', () => {
    luot++; nhac.choHop = false;
    if (am && nhac.daMo) am.dungNhac();
    daMo.clear(); veDem(); dangMo = -1;
    nutChau.forEach((b, i) => { b.classList.remove('da-mo'); b.setAttribute('aria-label', `Mở quả châu ${i + 1}`); });
    $('ket').hidden = true; goiY('');
    if (S) S.datLai();
    than.classList.remove('san-sang');
    doiCanh('cho');
    requestAnimationFrame(() => requestAnimationFrame(() => than.classList.add('san-sang')));
  });

  /* ---------- Khởi động ---------- */
  try {
    S = await window.taoCanh({ canvas: $('khung'), loaiChau: ds.map((m) => m.loai), itChuyenDong });
    S.khiVe = bamTheo;
  } catch (loi) {
    console.warn('Không chạy được 3D, chuyển sang bản đơn giản:', loi);
    than.classList.add('khong-3d');
  }
  if (document.fonts) await Promise.race([Promise.all(['500 40px Cormorant', '600 40px Cormorant', '500 20px Mali', '400 20px Mali'].map((f) => document.fonts.load(f, 'Gửi ữệỗ'))), cho(2500)]).catch(() => {});
  if (S) S.datTen(C.tenBangSang);
  than.classList.add('san-sang');
})();
