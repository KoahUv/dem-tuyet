/* Cảnh 3D. Không cần sửa file này, nội dung nằm ở config.js. */
(function () {
  'use strict';

  const PHIEN_BAN = '0.160.1';
  const NGUON = [
    `https://cdn.jsdelivr.net/npm/three@${PHIEN_BAN}/build/three.module.min.js`,
    `https://unpkg.com/three@${PHIEN_BAN}/build/three.module.min.js`,
  ];

  async function taiThree() {
    let loi;
    for (const url of NGUON) {
      try { return await import(url); } catch (e) { loi = e; }
    }
    throw loi;
  }

  /* ---------- Hình dáng cây ---------- */
  const DAY = 0.62;          // chân tán lá
  const CAO = 4.75;          // chiều cao tán lá
  const RONG = 1.95;         // bán kính dưới cùng
  const VONG = 5;            // số vòng xoắn của đốm sáng
  const DINH = DAY + CAO + 0.24;
  const TAU = Math.PI * 2;
  const T_XOAN = 4.4;        // giây đốm sáng bay từ gốc lên ngọn
  const T_TONG = 5.9;        // toàn bộ cảnh thắp cây

  const banKinh = (t) => RONG * Math.pow(1 - t, 0.9) + 0.03;
  const kep = (x, a, b) => Math.min(b, Math.max(a, x));
  const muot = (x) => { x = kep(x, 0, 1); return x * x * (3 - 2 * x); };

  // Hàm xoắn ốc dùng chung cho đốm sáng, vệt sáng và dây đèn
  const GLSL_XOAN = `
    vec3 xoan(float p){
      float a = p * ${(VONG * TAU).toFixed(5)};
      float q = clamp(p, 0., 1.);
      float r = (${RONG.toFixed(3)} * pow(1. - q, .9) + .03) * 1.06;
      return vec3(cos(a) * r, ${DAY.toFixed(3)} + q * ${CAO.toFixed(3)}, sin(a) * r);
    }`;

  window.taoCanh = async function ({ canvas, loaiChau, itChuyenDong }) {
    const THREE = await taiThree();

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const nho = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
    let tiLe = Math.min(devicePixelRatio || 1, 2);
    renderer.setClearColor(0x081226, 1);
    const phatQuang = window.taoAnhSang ? window.taoAnhSang(THREE, renderer) : null;

    // Hạt giống cố định để cây lần nào cũng đẹp như nhau
    let hat = 20261225;
    const rnd = () => {
      hat = (hat + 0x6D2B79F5) | 0;
      let t = Math.imul(hat ^ (hat >>> 15), 1 | hat);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 0.82;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
    const cay = new THREE.Group();
    scene.add(cay);

    const U = {
      uT: { value: 0 },
      uP: { value: -0.3 },        // tiến độ đốm sáng: 0 ở gốc, 1 ở ngọn
      uSang: { value: 0 },        // độ sáng chung của cây
      uLoe: { value: 0 },         // chớp sáng khi ngôi sao bật
      uSong: { value: -1 },       // sóng sáng chạy từ ngọn xuống gốc
      uPx: { value: 1 },          // quy đổi đơn vị 3D ra pixel
      uMo: { value: 1 },          // làm dịu cây khi hiện chữ
      uTinh: { value: itChuyenDong ? 1 : 0 },
      uDom: { value: new THREE.Vector3() },
      uDomSang: { value: 1 },
      uGio: { value: 0 },         // góc tuyết bị cuốn theo khi xoay cây thật nhanh
      uNang: { value: 0 },        // tuyết được hất ngược lên bao nhiêu
      uBao: { value: 0 },         // độ dày của lớp tuyết thêm lúc cuộn
    };

    /* ---------- Nền trời ---------- */
    const nen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uSang: U.uSang, uLoe: U.uLoe, uMo: U.uMo, uTam: { value: new THREE.Vector2(.5, .5) }, uTl: { value: 1 }, uChan: { value: .2 }, uT: U.uT },
      vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `
        varying vec2 v; uniform float uSang, uLoe, uTl, uChan, uMo, uT; uniform vec2 uTam;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // hàng thông xa mờ ở chân trời
        float rung(float x, float s, float cao){
          float i = floor(x * s), f = abs(fract(x * s) - .5 + (h(vec2(i, 7.)) - .5) * .4);
          float c = cao * (.35 + .65 * h(vec2(i, s)));
          float rang = .82 + .18 * fract(f * 9.);          // mép cành răng cưa
          return c * max(0., 1. - f * 3.4 * rang);
        }
        void main(){
          vec3 c = mix(vec3(.066,.125,.235), vec3(.016,.034,.082), smoothstep(uChan, 1., v.y));
          vec2 d = (v - uTam) * vec2(uTl, 1.);
          float g = exp(-dot(d, d) * 7.);
          c += vec3(.20,.105,.045) * g * uSang * uMo * (.55 + uLoe * 1.3);
          float x = v.x * uTl + 3.;
          float doi = .016 + .012 * sin(x * 3.1) + .008 * sin(x * 7.3 + 1.);
          float r1 = doi + max(max(rung(x, 34., .040), rung(x + .031, 47., .034)), rung(x + .3, 61., .028));
          float r2 = doi * .3 + max(max(rung(x + .4, 23., .050), rung(x + .77, 31., .042)), rung(x + .11, 41., .034));
          c = mix(c, vec3(.040,.078,.150) + vec3(.05,.03,.01) * g * uSang, smoothstep(.004, -.004, v.y - uChan - r1) * .75);
          c = mix(c, vec3(.022,.046,.095) + vec3(.03,.018,.006) * g * uSang, smoothstep(.004, -.004, v.y - uChan - r2 * .8) * .8);
          c += (h(gl_FragCoord.xy) - .5) / 160.;
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    nen.frustumCulled = false; nen.renderOrder = -10;
    scene.add(nen);

    /* ---------- Mặt tuyết ---------- */
    const dat = new THREE.Mesh(new THREE.CircleGeometry(26, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uSang: U.uSang, uLoe: U.uLoe, uT: U.uT, uDom: U.uDom, uDomSang: U.uDomSang, uMo: U.uMo },
      vertexShader: `varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `
        varying vec3 w; uniform float uSang, uLoe, uT, uDomSang, uMo; uniform vec3 uDom;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          float d = length(w.xz);
          float gon = n(w.xz * 1.1) * .6 + n(w.xz * 3.1) * .4;
          vec3 c = mix(vec3(.105,.165,.285), vec3(.17,.245,.39), gon);
          c *= mix(1., .62, smoothstep(3., 15., d));
          float am = exp(-d * d * .16) * uSang * uMo;
          c += vec3(.80,.46,.17) * am * (.42 + gon * .5) * (.8 + uLoe * .5);
          c *= mix(1., .55, exp(-d * d * 1.6) * uSang);
          // hai hàng dấu chân đi cạnh nhau về phía cây
          for (int i = 0; i < 2; i++) {
            float ben = i == 0 ? -1. : 1.;
            float z = w.z + ben * .13, x = w.x - ben * .27 - .5 * sin((w.z - 3.) * .28);
            float o = floor(z / .34), le = mod(o, 2.) * 2. - 1.;
            vec2 q = vec2(x - le * .085, fract(z / .34) * .34 - .17);
            float r = length(q / vec2(.047, .098));
            float co = smoothstep(3.25, 3.7, w.z) * smoothstep(11., 8., w.z);
            c = mix(c, c * .66, smoothstep(1.05, .45, r) * co);
            c += vec3(.022,.030,.044) * smoothstep(.95, 1.2, r) * smoothstep(1.7, 1.2, r) * co;
          }
          float dd = length(w - uDom);
          c += vec3(1.,.66,.28) * uDomSang * .75 / (1. + dd * dd * 7.);
          vec2 o = floor(w.xz * 34.);
          float lap = step(.9935, h(o)) * smoothstep(.5, .1, length(fract(w.xz * 34.) - .5)) * pow(.5 + .5 * sin(uT * 1.6 + h(o + 3.) * 40.), 6.);
          c += vec3(1.,.86,.62) * lap * (.12 + am * 1.1) * smoothstep(11., 3., d);
          gl_FragColor = vec4(c, 1. - smoothstep(9., 24., d));
        }`,
    }));
    dat.renderOrder = -5;
    scene.add(dat);

    /* ---------- Cây bằng hạt ---------- */
    const hatVS = `
      attribute vec3 aDau; attribute vec4 aDl; attribute vec3 aMau; attribute float aLoai;
      uniform float uT, uP, uSang, uLoe, uSong, uPx, uMo, uTinh;
      varying vec3 vMau; varying float vA; varying float vCung;
      ${GLSL_XOAN}
      void main(){
        // aDl: x = lúc đốm sáng đi ngang, y = cỡ hạt, z = pha ngẫu nhiên, w = độ sáng
        float b = aDl.x;
        float bay = aLoai < .5
          ? smoothstep(b - .20 - aDl.z * .12, b + .015, uP)      // tụ về từ xung quanh
          : 1. - pow(1. - clamp((uP - b) / .13, 0., 1.), 3.);    // bung ra từ vệt sáng
        vec3 dau = aLoai < .5 ? aDau : xoan(b) + aDau;
        float e = bay * bay * (3. - 2. * bay);
        vec3 p = mix(dau, position, e);
        float xoay = (1. - e) * (aLoai < .5 ? 2.1 : .35);
        p.xz = mat2(cos(xoay), sin(xoay), -sin(xoay), cos(xoay)) * p.xz;
        p.y += sin(e * 3.14159) * .35 * (aDl.z - .3);
        if (uTinh > .5) p = position;

        float ht = (position.y - ${DAY.toFixed(2)}) / ${CAO.toFixed(2)};
        // cành đung đưa rất khẽ
        p.x += sin(uT * .7 + position.y * 1.7) * .012 * (1. - uTinh);

        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;

        float toi = step(b, uP);
        float moi = toi * exp(-(uP - b) * 15.);
        float song = exp(-pow((uSong - (1. - ht)) * 6., 2.));
        float nhay = .5 + .5 * sin(uT * (1.1 + aDl.z * 2.2) + aDl.z * 60.);
        nhay = mix(.75, nhay, aDl.w > 1. ? .75 : .4);

        // hạt ở mặt sau cây mờ đi để cây có khối
        vec3 truc = (modelViewMatrix * vec4(0., p.y, 0., 1.)).xyz;
        float truoc = clamp((mv.z - truc.z) / 1.5, -1., 1.);
        float khoi = mix(.16, 1., smoothstep(-.55, .75, truoc + (1. - e)));

        float hien = uTinh > .5 ? smoothstep(b, b + .15, uP) : smoothstep(.02, .35, bay);
        vA = aDl.w * hien * khoi * uMo * (.45 + .75 * nhay) * (1. - moi * .22 + song * .8 + uLoe * .4);
        vMau = mix(aMau, vec3(1., .80, .46), clamp((1. - e) * .8 + moi * .6 + song * .35, 0., 1.));
        vCung = aDl.w > 1. ? 1. : 0.;
        float co = aDl.y * (1. + moi * .18 + song * .25);
        float px = co * uPx / -mv.z;
        gl_PointSize = max(px, 1.6);
        vA *= min(1., px / 1.6);
      }`;
    const hatFS = `
      varying vec3 vMau; varying float vA; varying float vCung;
      void main(){
        float d = length(gl_PointCoord - .5) * 2.;
        if (d > 1.) discard;
        float quang = pow(1. - d, 2.4);
        float loi = smoothstep(.34, .08, d);
        vec3 c = vMau * quang + mix(vMau, vec3(1., .95, .84), .75) * loi * (.35 + vCung * .5);
        gl_FragColor = vec4(c * vA, 1.);
      }`;
    const congSang = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

    const dsHat = { pos: [], dau: [], dl: [], mau: [], loai: [] };
    // Thời điểm đốm sáng bay ngang một điểm trên cây
    function lucSang(x, y, z) {
      const h = kep((y - DAY) / CAO, 0, 1);
      const a = ((Math.atan2(z, x) / TAU) % 1 + 1) % 1;
      return kep((Math.round(h * VONG - a) + a) / VONG, 0.0, 1);
    }
    function themHat(x, y, z, co, sang, mau, tyLeVet) {
      const loai = rnd() < tyLeVet ? 1 : 0;
      dsHat.pos.push(x, y, z);
      if (loai) {
        dsHat.dau.push(gauss() * 0.12, gauss() * 0.12, gauss() * 0.12);
      } else {
        const a = rnd() * TAU, r = 2.6 + rnd() * 3.4;
        dsHat.dau.push(Math.cos(a) * r, kep(y + gauss() * 2.4, 0.05, 7), Math.sin(a) * r);
      }
      dsHat.dl.push(lucSang(x, y, z), co, rnd(), sang);
      dsHat.mau.push(...mau);
      dsHat.loai.push(loai);
    }
    const tron = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const XANH = [0.05, 0.31, 0.20], XANH_AM = [0.30, 0.42, 0.15], VANG = [1.0, 0.66, 0.27], KEM = [1.0, 0.86, 0.6], RUOU = [0.95, 0.16, 0.22];

    // Tán lá: từng cành mọc ra từ thân, đầu cành bắt sáng vàng
    const TONG_LA = nho ? 19000 : 36000;
    const SO_CANH = nho ? 620 : 900;
    const canhs = [];
    let tongDai = 0;
    for (let i = 0; i < SO_CANH; i++) {
      const u = (i + rnd()) / SO_CANH;
      let t = 1 - Math.pow(1 - u, 0.6);              // càng xuống dưới càng nhiều cành
      const tang = 9;                               // xếp thành tầng cho ra dáng cây thông
      t = kep(t + (Math.round(t * tang) / tang - t) * 0.42, 0, 0.995);
      const dai = banKinh(t) * (0.80 + rnd() * 0.24);
      canhs.push({ t, dai, a: i * 2.39996 + gauss() * 0.3 });
      tongDai += dai + 0.12;
    }
    for (const c of canhs) {
      const n = Math.round(TONG_LA * (c.dai + 0.12) / tongDai);
      for (let k = 0; k < n; k++) {
        const s = Math.pow(rnd(), 0.62);
        const xoe = (0.035 + 0.13 * c.dai * (1 - s * 0.75));
        const r = c.dai * s;
        const ngang = gauss() * xoe * 1.5;
        const x = Math.cos(c.a) * r - Math.sin(c.a) * ngang;
        const z = Math.sin(c.a) * r + Math.cos(c.a) * ngang;
        const y = DAY + c.t * CAO + 0.14 - c.dai * (0.36 * s - 0.12 * s * s * s) + gauss() * xoe * 0.45;
        const dauCanh = Math.pow(s, 3.2);
        const m = tron(tron(XANH, XANH_AM, rnd()), VANG, kep(dauCanh * (0.35 + rnd() * 0.85), 0, 1));
        themHat(x, y, z, 0.034 + rnd() * 0.040 + dauCanh * 0.014, 0.42 + dauCanh * 0.46, m, 0.35);
      }
    }
    // Dây đèn nằm lại đúng trên đường đốm sáng đã bay
    const SO_DAY = nho ? 900 : 1500;
    for (let i = 0; i < SO_DAY; i++) {
      const p = Math.pow(i / SO_DAY, 1.12), a = p * VONG * TAU, r = banKinh(p) * 1.05;
      themHat(Math.cos(a) * r + gauss() * 0.03, DAY + p * CAO + gauss() * 0.035, Math.sin(a) * r + gauss() * 0.03,
        0.045 + rnd() * 0.03, 0.62, tron(VANG, KEM, rnd()), 1);
    }
    // Bóng đèn to nhấp nháy
    const SO_DEN = nho ? 170 : 230;
    for (let i = 0; i < SO_DEN; i++) {
      const t = 1 - Math.pow(1 - (i + 0.5) / SO_DEN, 0.6), a = i * 2.39996 + 1, r = banKinh(t) * (0.9 + rnd() * 0.1);
      themHat(Math.cos(a) * r, DAY + t * CAO - r * 0.17 + 0.12, Math.sin(a) * r, 0.15 + rnd() * 0.10, 1.05,
        rnd() < 0.2 ? RUOU : tron(VANG, KEM, rnd() * 0.7), 1);
    }
    // Thân cây
    for (let i = 0; i < (nho ? 260 : 420); i++) {
      const a = rnd() * TAU, y = rnd() * (DAY + 0.1);
      themHat(Math.cos(a) * 0.13, y, Math.sin(a) * 0.13, 0.05, 0.3, [0.5, 0.26, 0.12], 0.3);
    }
    function taoDiem(ds, vs, fs, uniforms) {
      const g = new THREE.BufferGeometry();
      for (const [ten, arr, sl] of ds) g.setAttribute(ten, new THREE.BufferAttribute(new Float32Array(arr), sl));
      const o = new THREE.Points(g, new THREE.ShaderMaterial({ ...congSang, uniforms, vertexShader: vs, fragmentShader: fs }));
      o.frustumCulled = false;
      return o;
    }
    // Xáo thứ tự hạt để khi máy yếu có thể vẽ bớt mà cây vẫn đều
    {
      const n = dsHat.loai.length, tt = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tt[i], tt[j]] = [tt[j], tt[i]]; }
      for (const [k, sl] of [['pos', 3], ['dau', 3], ['dl', 4], ['mau', 3], ['loai', 1]]) {
        const cu = dsHat[k], moi = new Float32Array(cu.length);
        for (let i = 0; i < n; i++) for (let c = 0; c < sl; c++) moi[i * sl + c] = cu[tt[i] * sl + c];
        dsHat[k] = moi;
      }
    }
    const la = taoDiem([['position', dsHat.pos, 3], ['aDau', dsHat.dau, 3], ['aDl', dsHat.dl, 4], ['aMau', dsHat.mau, 3], ['aLoai', dsHat.loai, 1]], hatVS, hatFS, U);
    la.renderOrder = 2;
    cay.add(la);

    // Lõi tối mềm bên trong để cây có khối, không nhìn xuyên ra sau
    {
      const vien = [];
      for (let i = 0; i <= 24; i++) vien.push(new THREE.Vector2(banKinh(i / 24) * 0.93, DAY - 0.12 + (i / 24) * CAO));
      const loi = new THREE.Mesh(new THREE.LatheGeometry(vien, 40), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uP: U.uP, uMo: U.uMo },
        vertexShader: `varying vec3 n, e; varying float y; void main(){ y = position.y; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec3 n, e; varying float y; uniform float uP, uMo;
          void main(){
            float m = abs(dot(normalize(n), normalize(e)));
            float ht = (y - ${DAY.toFixed(2)}) / ${CAO.toFixed(2)};
            float a = smoothstep(.0, .75, m) * smoothstep(ht - .02, ht + .22, uP) * smoothstep(-.03, .10, ht);
            gl_FragColor = vec4(mix(vec3(.012,.040,.050), vec3(.060,.062,.032), pow(m, 3.) * uMo), a * .86);
          }`,
      }));
      loi.renderOrder = 1;
      cay.add(loi);
    }

    /* ---------- Quầng sáng dùng chung ---------- */
    const quangGeo = new THREE.PlaneGeometry(1, 1);
    function taoQuang(mau, kieu) {
      const m = new THREE.ShaderMaterial({
        ...congSang, depthTest: false,
        uniforms: { uMau: { value: new THREE.Vector3(...mau) }, uA: { value: 1 }, uCo: { value: 1 }, uT: U.uT },
        vertexShader: `varying vec2 v; uniform float uCo; void main(){ v = uv * 2. - 1.; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uCo; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: kieu === 'sao' ? `
          varying vec2 v; uniform vec3 uMau; uniform float uA, uT;
          void main(){
            float d = length(v), m = smoothstep(1., .2, d);
            float q = exp(-d * d * 9.) * .75 + exp(-d * 4.5) * .35;
            float t1 = exp(-abs(v.x) * 46.) * exp(-abs(v.y) * 3.6) + exp(-abs(v.y) * 46.) * exp(-abs(v.x) * 3.6);
            vec2 r = vec2(v.x + v.y, v.x - v.y) * .7071;
            float t2 = exp(-abs(r.x) * 60.) * exp(-abs(r.y) * 7.5) + exp(-abs(r.y) * 60.) * exp(-abs(r.x) * 7.5);
            gl_FragColor = vec4(uMau * (q + t1 * .8 + t2 * .4 * (.8 + .2 * sin(uT * 1.7))) * m * uA, 1.);
          }` : `
          varying vec2 v; uniform vec3 uMau; uniform float uA;
          void main(){ float d = length(v); gl_FragColor = vec4(uMau * (exp(-d * d * 7.) * .7 + exp(-d * d * 60.) * .5) * smoothstep(1., .5, d) * uA, 1.); }`,
      });
      const o = new THREE.Mesh(quangGeo, m);
      o.frustumCulled = false; o.renderOrder = 4;
      return o;
    }

    /* ---------- Đốm sáng và vệt sáng ---------- */
    const dom = new THREE.Group();
    const domQuang = taoQuang([1, 0.62, 0.26]); domQuang.material.uniforms.uCo.value = 1.5;
    const domLoi = taoQuang([1, 0.93, 0.78]); domLoi.material.uniforms.uCo.value = 0.34;
    dom.add(domQuang, domLoi);
    cay.add(dom);

    const vet = { a: [], p: [] };
    for (let i = 0; i < (nho ? 420 : 700); i++) {
      vet.p.push(gauss(), gauss(), gauss());
      vet.a.push(Math.pow(rnd(), 1.6), rnd(), rnd());
    }
    const vetSang = taoDiem([['position', vet.p, 3], ['aV', vet.a, 3]], `
      attribute vec3 aV; uniform float uP, uPx, uT, uTinh; varying float vA; varying vec3 vMau; varying float vCung;
      ${GLSL_XOAN}
      void main(){
        float q = uP - aV.x * .15;
        vec3 p = xoan(max(q, 0.)) + position * (.02 + aV.x * .34);
        p.y -= aV.x * aV.x * .5 * aV.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vA = step(.001, q) * pow(1. - aV.x, 1.6) * (.4 + .6 * sin(uT * 18. + aV.z * 40.)) * smoothstep(1.13, 1., uP) * (1. - uTinh);
        vA = max(vA, 0.); vMau = vec3(1., .74, .36); vCung = 1.;
        gl_PointSize = max((.05 + aV.y * .07) * uPx / -mv.z, 1.5);
      }`, hatFS, U);
    vetSang.renderOrder = 3;
    cay.add(vetSang);

    /* ---------- Ngôi sao ---------- */
    const sao = new THREE.Group();
    {
      const v = [], c = [], n = 5, R = 0.29, r = 0.125, day = 0.085;
      const dinh = (i) => { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q, 0]; };
      for (const mat of [1, -1]) for (let i = 0; i < n * 2; i++) {
        v.push(0, 0, day * mat, ...dinh(i), ...dinh(i + 1));
        const m = (i % 2 ? [1, 0.93, 0.72] : [0.98, 0.70, 0.30]);
        c.push(...m, ...m, ...m);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3));
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        side: THREE.DoubleSide, uniforms: { uLoe: U.uLoe, uMo: U.uMo },
        vertexShader: `attribute vec3 aC; varying vec3 c; void main(){ c = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `varying vec3 c; uniform float uLoe, uMo; void main(){ gl_FragColor = vec4(c * mix(vec3(.62, .50, .36), vec3(1.), uMo) + uLoe * .4, 1.); }`,
      }));
      mesh.renderOrder = 3;
      sao.add(mesh);
    }
    const saoQuang = taoQuang([1, 0.76, 0.40], 'sao');
    saoQuang.position.y = DINH;
    sao.position.y = DINH;
    scene.add(sao, saoQuang);

    /* ---------- Quả châu ---------- */
    const VI_TRI = [[0.20, 0.10], [0.36, 0.52], [0.13, 0.70], [0.55, 0.88], [0.30, 0.30], [0.44, 0.72], [0.10, 0.40], [0.62, 0.45]];
    const chauGeo = new THREE.SphereGeometry(0.205, 32, 24);
    const mocGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.06, 14).translate(0, 0.215, 0);
        const chaus = loaiChau.map((loai, i) => {
      const [h, a0] = VI_TRI[i % VI_TRI.length];
      const a = a0 * TAU, r = banKinh(h) * 0.98 + 0.12;
      const g = new THREE.Group();
      g.position.set(Math.cos(a) * r, DAY + h * CAO - 0.16, Math.sin(a) * r);
      const vang = loai === 've';
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          uA: { value: vang ? new THREE.Vector3(0.93, 0.62, 0.22) : new THREE.Vector3(0.62, 0.08, 0.15) },
          uB: { value: vang ? new THREE.Vector3(0.38, 0.19, 0.05) : new THREE.Vector3(0.20, 0.02, 0.06) },
          uSoi: { value: 0 }, uHien: { value: 0 }, uMo: U.uMo,
        },
        vertexShader: `varying vec3 n, e, o; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `
          varying vec3 n, e, o; uniform vec3 uA, uB; uniform float uSoi, uHien, uMo;
          void main(){
            vec3 N = normalize(n), E = normalize(e);
            float dn = dot(N, normalize(vec3(-.45, .65, .7))) * .5 + .5;
            vec3 c = mix(uB, uA, pow(dn, 1.6));
            float vien = pow(1. - max(dot(N, E), 0.), 2.6);
            c += vec3(1., .66, .30) * vien * .85;
            // hai dải nhũ vàng quanh bụng quả châu
            float y = o.y / .205;
            float dai = smoothstep(.055, .025, abs(abs(y) - .26));
            c = mix(c, vec3(1., .80, .45) * (.45 + dn * .75), dai * .85);
            vec3 H = normalize(normalize(vec3(-.45, .65, .7)) + E);
            c += vec3(1., .95, .85) * (pow(max(dot(N, H), 0.), 90.) * .95 + pow(max(dot(N, H), 0.), 10.) * .16);
            // bóng cảnh đêm in trên mặt quả châu: nền tuyết xanh phía dưới, dây đèn li ti phía trên
            vec3 R = reflect(-E, N);
            c += vec3(.13,.13,.17) * smoothstep(.05, -.65, R.y) * .45;
            vec2 o2 = vec2(atan(R.x, R.z) * 3.2, R.y * 6.5); o2.x += floor(o2.y) * .37;
            float hs = fract(sin(dot(floor(o2), vec2(12.99, 78.23))) * 43758.5);
            c += vec3(1., .74, .40) * smoothstep(.26, .04, length(fract(o2) - .5)) * step(.45, hs) * smoothstep(-.35, .1, R.y) * (.22 + uSoi * .45);
            c *= 1. + uSoi * .22;
            gl_FragColor = vec4(c * mix(.5, 1., uMo), uHien);
          }`,
      });
      const cau = new THREE.Mesh(chauGeo, mat); cau.renderOrder = 5;
      const mocMat = new THREE.MeshBasicMaterial({ color: 0xd9a24a, transparent: true });
      const moc = new THREE.Mesh(mocGeo, mocMat); moc.renderOrder = 5;
      const quang = taoQuang(vang ? [1, 0.72, 0.32] : [1, 0.40, 0.26]);
      g.add(quang, cau, moc);
      g.scale.setScalar(0.001);
      cay.add(g);
      return { g, mat, mocMat, quang, a, luc: lucSang(g.position.x, g.position.y, g.position.z), daMo: false, soi: 0, sang: 1 };
    });

    /* ---------- Hộp quà ---------- */
    const troi = new THREE.HemisphereLight(0x8fa9e0, 0x2a2030, 0.9);
    const denAm = new THREE.PointLight(0xffb45e, 0, 9, 1.6); denAm.position.set(-0.5, 2.1, 3.2);
    scene.add(troi, denAm);
    const QUA_Z = 2.45;
    const hop = new THREE.Group(); hop.position.set(0, 0, QUA_Z); hop.rotation.y = -0.42;
    const nap = new THREE.Group();
    const matHop = new THREE.MeshStandardMaterial({ color: 0x8f1b32, roughness: 0.55 });
    const matNap = new THREE.MeshStandardMaterial({ color: 0xa3233c, roughness: 0.5 });
    const matNo = new THREE.MeshStandardMaterial({ color: 0xf0b451, roughness: 0.32, metalness: 0.25, emissive: 0x5a3208, emissiveIntensity: 0.6 });
    const khoi = (w, h, d, m, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.y = y; return o; };
    hop.add(khoi(0.76, 0.52, 0.76, matHop, 0.26), khoi(0.13, 0.51, 0.775, matNo, 0.255), khoi(0.775, 0.51, 0.13, matNo, 0.255));
    const long = new THREE.Mesh(new THREE.PlaneGeometry(0.69, 0.69).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdf9a }));
    long.position.y = 0.523; hop.add(long);
    nap.position.y = 0.52;
    nap.add(khoi(0.85, 0.15, 0.85, matNap, 0.075), khoi(0.14, 0.158, 0.862, matNo, 0.077), khoi(0.862, 0.158, 0.14, matNo, 0.077));
    {
      // nơ: hai vòng ruy băng và hai đuôi
      const canhNo = (d) => {
        const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.14, 0.17, 0.03], [0.31, 0.19, 0], [0.32, 0.05, -0.03], [0.15, 0.01, 0]].map((p) => new THREE.Vector3(p[0] * d, p[1], p[2])), true);
        const o = new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.036, 8, true), matNo);
        o.scale.z = 1.9; o.position.y = 0.16; return o;
      };
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), matNo); nut.position.y = 0.2; nut.scale.y = 0.85;
      nap.add(canhNo(1), canhNo(-1), nut);
    }
    hop.add(nap);
    const hopQuang = taoQuang([1, 0.68, 0.30]); hopQuang.position.y = 0.45; hopQuang.material.uniforms.uCo.value = 3; hopQuang.material.uniforms.uA.value = 0;
    hopQuang.renderOrder = 1; hopQuang.material.depthTest = true;
    hop.add(hopQuang);
    const hopTrong = taoQuang([1, 0.88, 0.62]); hopTrong.position.y = 0.6; hopTrong.material.uniforms.uCo.value = 1.5; hopTrong.material.uniforms.uA.value = 0;
    hop.add(hopTrong);
    hop.scale.setScalar(0.001);
    scene.add(hop);

    /* ---------- Khung cảnh xung quanh ---------- */
    const uBat = { value: [0, 0, 0] };     // đèn cửa sổ của từng căn nhà
    const uniCanh = (them) => ({ uSang: U.uSang, uMo: U.uMo, uT: U.uT, ...them });

    // Sao trời
    {
      const p = [], a = [];
      for (let i = 0; i < 300; i++) { p.push((rnd() * 2 - 1) * 30, 3.5 + Math.pow(rnd(), 0.8) * 17, -30); a.push(rnd(), rnd()); }
      const o = taoDiem([['position', p, 3], ['aS', a, 2]], `
        attribute vec2 aS; uniform float uT, uPx, uMo, uTinh; varying float vA;
        void main(){
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
          float n = mix(.5 + .5 * sin(uT * (.5 + aS.x * 1.4) + aS.y * 40.), .7, uTinh);
          vA = (.16 + .7 * pow(aS.x, 5.)) * (.55 + .45 * n) * mix(.6, 1., uMo) * smoothstep(3.5, 8., position.y);
          gl_PointSize = max((.10 + .16 * pow(aS.x, 6.)) * uPx / 45., 1.6);
        }`, `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.80, .88, 1.) * smoothstep(1., .1, d) * vA, 1.); }`, U);
      o.renderOrder = -9; scene.add(o);
    }

    // Trăng
    const trang = new THREE.Mesh(quangGeo, new THREE.ShaderMaterial({
      ...congSang, depthTest: false, uniforms: uniCanh(),
      vertexShader: `varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying vec2 v; uniform float uMo;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 q = v * 5.; float d = length(q);
          float dia = smoothstep(1., .955, d);
          mat2 xoayV = mat2(.8, .6, -.6, .8); vec2 qv = q + .35 * vec2(n(q * 1.7 + 9.), n(q * 1.9 + 2.));
          float vet = n(xoayV * qv * 1.35 + 4.) * .62 + n(xoayV * xoayV * qv * 2.9 + 1.) * .27 + n(qv * 6.1) * .11;
          float sang = .74 + .26 * smoothstep(1.1, -1.1, dot(q, vec2(.6, -.5)));
          vec3 c = vec3(1., .95, .84) * dia * sang * (1. - .19 * smoothstep(.36, .74, vet));
          c += vec3(.42, .52, .74) * (exp(-max(d - 1., 0.) * 1.5) * .34 + exp(-max(d - 1., 0.) * .62) * .12) * (1. - dia) * smoothstep(1., .35, length(v));
          gl_FragColor = vec4(c * .86 * mix(.5, 1., uMo), 1.);
        }`,
    }));
    trang.renderOrder = -8; trang.scale.setScalar(7.8); trang.frustumCulled = false; scene.add(trang);

    // Đồi tuyết
    const DOI = [
      { z: -17, to: 0.42, h: (x) => 3.0 + 1.05 * Math.sin(x * 0.33 + 0.9) + 0.4 * Math.sin(x * 0.9 + 2) },
      { z: -11, to: 0.72, h: (x) => 1.35 + 0.85 * Math.exp(-Math.pow((x + 3.6) / 2.6, 2)) + 0.75 * Math.exp(-Math.pow((x - 8) / 3.2, 2)) + 0.12 * Math.sin(x * 1.1) },
      { z: -7.5, to: 1, h: (x) => 0.55 + 0.75 * Math.exp(-Math.pow((x - 3.6) / 1.9, 2)) + 0.6 * Math.exp(-Math.pow((x + 7.5) / 2.6, 2)) + 0.08 * Math.sin(x * 1.7 + 1) },
    ];
    DOI.forEach((l, k) => {
      const v = [], s = [], id = [], N = 90;
      for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * 60; v.push(x, l.h(x), l.z, x, -0.4, l.z); s.push(0, l.h(x) + 0.4); if (i < N) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(id);
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: uniCanh({ uTo: { value: l.to } }),
        vertexShader: `attribute float aS; varying float s; varying vec3 w; void main(){ s = aS; w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
        fragmentShader: `
          varying float s; varying vec3 w; uniform float uTo, uSang, uMo;
          void main(){
            vec3 c = mix(vec3(.052,.092,.172), vec3(.150,.215,.345), exp(-s * 1.7) * uTo + .12 * uTo);
            c += vec3(.30,.17,.07) * exp(-w.x * w.x * .035) * exp(-s * 1.1) * uSang * uMo * uTo * .42;
            gl_FragColor = vec4(c * mix(.75, 1., uMo), smoothstep(-.35, .35, w.y));
          }`,
      }));
      o.frustumCulled = false; o.renderOrder = -7 + k * 0.5; scene.add(o);
    });

    // Vẽ sẵn thông phủ tuyết và nhà gỗ lên canvas. Kênh đỏ là tuyết, kênh xanh lá trội là ô cửa sáng đèn
    function veTranh(w, h, ve) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; ve(c.getContext('2d'));
      const t = new THREE.CanvasTexture(c); t.anisotropy = 2; return t;
    }
    const tranhThong = veTranh(512, 512, (g) => {
      g.lineCap = 'round';
      for (let b = 0; b < 2; b++) {
        const cx = 128 + b * 256;
        g.fillStyle = '#0c0c0c'; g.fillRect(cx - 7, 460, 14, 48);
        for (let y = 474; y > 26; y -= 5) {
          const t = (y - 20) / 454, tang = (t * (b ? 7 : 8)) % 1;
          const r = (6 + 98 * t) * (0.62 + 0.38 * tang);
          for (const d of [-1, 1]) for (let k = 0; k < 3; k++) {
            const dai = r * (0.55 + rnd() * 0.5), xuong = dai * (0.30 + rnd() * 0.16), y0 = y - 12 + rnd() * 6;
            const m = Math.round(rnd() * 26);
            g.strokeStyle = `rgb(${m},${m},${m})`; g.lineWidth = 6;
            g.beginPath(); g.moveTo(cx, y0); g.quadraticCurveTo(cx + d * dai * 0.6, y0 + xuong * 0.35, cx + d * dai, y0 + xuong); g.stroke();
            if (rnd() < 0.42 + tang * 0.2) {
              const s = Math.round((d < 0 ? 120 : 185) + rnd() * 70), a = 0.45 + rnd() * 0.15;
              g.strokeStyle = `rgb(${s},${s},${s})`; g.lineWidth = 3 + rnd() * 2.6;
              g.beginPath(); g.moveTo(cx + d * dai * a, y0 + xuong * a * 0.7 - 3); g.quadraticCurveTo(cx + d * dai * 0.78, y0 + xuong * 0.6 - 3, cx + d * dai * 0.96, y0 + xuong * 0.93 - 2); g.stroke();
            }
          }
        }
      }
    });
    const tranhNha = veTranh(256, 256, (g) => {
      const x = (n) => `rgb(${n},${n},${n})`;
      g.fillStyle = x(34); g.fillRect(172, 52, 24, 60);                               // ống khói
      g.fillStyle = x(215); g.beginPath(); g.roundRect(167, 44, 34, 13, 6); g.fill();
      g.fillStyle = x(24); g.fillRect(46, 136, 164, 106);                             // vách gỗ
      g.strokeStyle = x(44); g.lineWidth = 2; for (let y = 148; y < 240; y += 12) { g.beginPath(); g.moveTo(46, y); g.lineTo(210, y); g.stroke(); }
      g.fillStyle = x(24); g.beginPath(); g.moveTo(46, 138); g.lineTo(128, 72); g.lineTo(210, 138); g.fill();
      g.fillStyle = '#00ff00'; g.fillRect(66, 164, 38, 36); g.fillRect(152, 164, 38, 36);
      g.beginPath(); g.arc(128, 116, 10, 0, TAU); g.fill();
      g.fillStyle = x(16); g.fillRect(83, 164, 4, 36); g.fillRect(66, 180, 38, 4); g.fillRect(169, 164, 4, 36); g.fillRect(152, 180, 38, 4);
      g.fillStyle = x(52); g.beginPath(); g.roundRect(114, 176, 28, 66, [14, 14, 0, 0]); g.fill();
      g.fillStyle = x(205); g.fillRect(62, 199, 46, 7); g.fillRect(148, 199, 46, 7);
      g.lineCap = g.lineJoin = 'round'; g.lineWidth = 25; g.strokeStyle = x(150); g.beginPath(); g.moveTo(34, 146); g.lineTo(128, 70); g.lineTo(222, 146); g.stroke();
      g.lineWidth = 19; g.strokeStyle = x(232); g.beginPath(); g.moveTo(34, 142); g.lineTo(128, 66); g.lineTo(222, 142); g.stroke();
      g.fillStyle = x(190); g.beginPath(); g.ellipse(128, 247, 112, 13, 0, 0, TAU); g.fill();
    });
    function taoTranh(ds, tex, thuTu) {
      const v = [], uv = [], t = [], id = [];
      ds.sort((a, b) => a.z - b.z).forEach((o, i) => {
        const w = o.w / 2, u0 = o.u0, u1 = o.u1, l = o.lat ? [u1, u0] : [u0, u1];
        v.push(o.x - w, o.y, o.z, o.x + w, o.y, o.z, o.x + w, o.y + o.h, o.z, o.x - w, o.y + o.h, o.z);
        uv.push(l[0], 0, l[1], 0, l[1], 1, l[0], 1);
        for (let k = 0; k < 4; k++) t.push(o.mu, o.am, o.so || 0);
        const a = i * 4; id.push(a, a + 1, a + 2, a, a + 2, a + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 3)); g.setIndex(id);
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: uniCanh({ uAnh: { value: tex }, uBat }),
        vertexShader: `attribute vec3 aT; uniform float uBat[3]; varying vec2 v, t; varying float vBat; void main(){ v = uv; t = aT.xy; vBat = aT.z < .5 ? uBat[0] : aT.z < 1.5 ? uBat[1] : uBat[2]; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
        fragmentShader: `
          varying vec2 v, t; varying float vBat; uniform sampler2D uAnh; uniform float uSang, uMo;
          void main(){
            vec4 a = texture2D(uAnh, v); if (a.a < .02) discard;
            float cua = clamp((a.g - a.r) * 1.2, 0., 1.), r = a.r;
            vec3 c = mix(vec3(.022,.050,.082), vec3(.31,.41,.59), r);
            c = mix(c, vec3(.066,.110,.195), t.x);
            c += vec3(.78,.44,.17) * (r * .9 + .05) * t.y * uSang * uMo;
            c = mix(c, mix(vec3(.040,.062,.11), vec3(1.,.74,.36), vBat), cua);
            gl_FragColor = vec4(c * mix(.62, 1., uMo), a.a * smoothstep(0., .05, v.y));
          }`,
      }));
      o.frustumCulled = false; o.renderOrder = thuTu; scene.add(o);
    }
    const NHA = [{ x: -3.05, d: 1, w: 1.5 }, { x: 3.35, d: 2, w: 1.25 }, { x: 8.3, d: 1, w: 1.6 }];
    const thong = (x, y, z, h, mu, am) => { const b = rnd() < 0.5 ? 0 : 0.5; return { x, y, z, h, w: h * 0.5, mu, am, u0: b, u1: b + 0.5, lat: rnd() < 0.5 }; };
    DOI.forEach((l, k) => {
      const ds = [];
      const buoc = [0.62, 0.95, 1.5][k];
      for (let x = -21; x < 21; x += buoc * (0.6 + rnd() * 0.8)) {
        if (NHA.some((n) => n.d === k && Math.abs(x - n.x) < n.w * 0.62 + 0.3)) continue;
        ds.push(thong(x, l.h(x) - 0.12, l.z + 0.05 + rnd() * 0.2, [1.1, 1.35, 1.6][k] * (0.65 + rnd() * 0.65), [0.72, 0.40, 0.16][k], [0, 0.03, 0.10][k]));
      }
      taoTranh(ds, tranhThong, -6.9 + k * 0.5);
    });
    [1, 2].forEach((k) => taoTranh(NHA.map((n, i) => ({ ...n, i })).filter((n) => n.d === k).map((n) => ({
      x: n.x, y: DOI[k].h(n.x) - 0.2, z: DOI[k].z + 0.4, h: n.w, w: n.w, mu: k === 1 ? 0.28 : 0.12, am: 0.05, so: n.i, u0: 0, u1: 1, lat: n.i === 1,
    })), tranhNha, -6.8 + k * 0.5));
    // Mấy cây thông gần, làm khung hai bên
    taoTranh([[-3.15, -4.2, 2.7], [3.2, -3.8, 2.3], [-4.6, -3.2, 3.5], [4.9, -3.4, 3.7], [-6.3, -4.4, 3.1], [6.7, -4.6, 3.3], [-8.0, -2.8, 4.1], [8.6, -3.0, 4.0], [-10.4, -4, 3.8], [10.9, -4, 3.9], [3.95, -5.2, 2.6], [-5.5, -5.4, 2.8]]
      .map(([x, z, h]) => thong(x, -0.08, z, h, 0.04, Math.min(0.36, 1.5 / (x * x + 1)))), tranhThong, -4.5);

    // Quầng sáng ấm trước cửa sổ và khói bếp
    const quangNha = NHA.map((n) => { const o = taoQuang([1, 0.62, 0.26]); o.position.set(n.x, DOI[n.d].h(n.x) + n.w * 0.12, DOI[n.d].z + 0.5); o.material.uniforms.uCo.value = n.w * 2.1; o.renderOrder = -4.6; scene.add(o); return o; });
    {
      const p = [], a = [];
      NHA.forEach((n, i) => { for (let k = 0; k < 16; k++) { p.push(n.x + n.w * (i === 1 ? -0.22 : 0.22), DOI[n.d].h(n.x) - 0.2 + n.w * 0.82, DOI[n.d].z + 0.3); a.push(k / 16, rnd(), i); } });
      const o = taoDiem([['position', p, 3], ['aS', a, 3]], `
        attribute vec3 aS; uniform float uT, uPx, uTinh, uMo; uniform float uBat[3]; varying float vA;
        void main(){
          float t = fract(aS.x + uT * .045 * (1. - uTinh)); vec3 p = position;
          p.y += t * 1.7; p.x += t * t * .75 + sin(t * 7. + aS.y * 5.) * .06 * t;
          vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = (.12 + t * .55) * uPx / -mv.z;
          float b = aS.z < .5 ? uBat[0] : aS.z < 1.5 ? uBat[1] : uBat[2];
          vA = b * .15 * smoothstep(0., .1, t) * pow(1. - t, 1.4) * uMo;
        }`, `varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.56, .64, .80, pow(max(1. - d, 0.), 1.5) * vA * 1.6); }`, { ...U, uBat });
      o.material.blending = THREE.NormalBlending; o.renderOrder = -4.55; scene.add(o);
    }

    // Bóng đổ mềm dưới chân đồ vật
    const bongMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; void main(){ gl_FragColor = vec4(.018, .034, .08, pow(max(1. - length(v), 0.), 1.3) * .85); }` });
    const bongGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const bong = (cha, w, d, x = 0, z = 0) => { const o = new THREE.Mesh(bongGeo, bongMat); o.scale.set(w, 1, d); o.position.set(x, 0.006, z); o.renderOrder = -1; cha.add(o); return o; };
    bong(hop, 1.75, 1.75);

    /* ---------- Hai bạn người tuyết ---------- */
    const doTruoc = new THREE.Group(); scene.add(doTruoc);
    const mau = (c, r = 0.8, them) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...them });
    const matTuyet = mau(0xc9d6ee, 0.95), matDen = mau(0x14121a, 0.4), matCaRot = mau(0xe8782a, 0.7), matRuou = mau(0xa3233c, 0.85), matVang = mau(0xe2a444, 0.8), matGo = mau(0x4a3022, 0.95), matMa = new THREE.MeshBasicMaterial({ color: 0xf08f8c, transparent: true, opacity: 0.55 });
    const cauTron = new THREE.SphereGeometry(1, 28, 20);
    const vien = (cha, m, r, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(cauTron, m); o.scale.set(r * sx, r * sy, r * sz); o.position.set(x, y, z); cha.add(o); return o; };
    function nguoiTuyet(to, khan, doiMu, huong) {
      const ngoai = new THREE.Group(), than = new THREE.Group(), dau = new THREE.Group();
      vien(than, matTuyet, 0.25, 0, 0.2, 0, 1, 0.92, 1);
      vien(than, matDen, 0.018, 0, 0.27, 0.243); vien(than, matDen, 0.018, 0, 0.19, 0.25);
      dau.position.y = 0.5;
      vien(dau, matTuyet, 0.178, 0, 0, 0);
      vien(dau, matDen, 0.02, -0.062, 0.035, 0.164, 1, 1.25, 0.6); vien(dau, matDen, 0.02, 0.062, 0.035, 0.164, 1, 1.25, 0.6);
      vien(dau, matMa, 0.03, -0.102, -0.022, 0.142, 1, 0.7, 0.4); vien(dau, matMa, 0.03, 0.102, -0.022, 0.142, 1, 0.7, 0.4);
      const mui = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.11, 10).rotateX(Math.PI / 2), matCaRot); mui.position.set(0, 0, 0.215); dau.add(mui);
      const cuoi = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.0065, 6, 14, Math.PI * 0.8).rotateZ(Math.PI * 1.1), matDen); cuoi.position.set(0, -0.034, 0.168); dau.add(cuoi);
      const vong = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.042, 10, 28).rotateX(Math.PI / 2), khan); vong.position.y = 0.375; vong.scale.y = 0.9; than.add(vong);
      const duoi = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.18, 0.025), khan); duoi.position.set(0.09 * huong, 0.275, 0.225); duoi.rotation.set(-0.25, 0, 0.14 * huong); than.add(duoi);
      if (doiMu) {
        const mu = new THREE.Mesh(new THREE.SphereGeometry(0.172, 24, 12, 0, TAU, 0, Math.PI * 0.46), khan); mu.position.y = 0.045; mu.scale.y = 1.12; dau.add(mu);
        const vanh = new THREE.Mesh(new THREE.TorusGeometry(0.163, 0.031, 10, 28).rotateX(Math.PI / 2), matTuyet); vanh.position.y = 0.078; dau.add(vanh);
        vien(dau, matTuyet, 0.045, 0, 0.255, 0); dau.children.slice(-3).forEach((o) => { o.rotation.z = -0.12; });
      } else {
        const gong = new THREE.Mesh(new THREE.TorusGeometry(0.187, 0.013, 8, 24, Math.PI), matVang); gong.position.y = 0.01; dau.add(gong);
        vien(dau, khan, 0.062, -0.182, 0.005, 0, 0.6, 1, 1); vien(dau, khan, 0.062, 0.182, 0.005, 0, 0.6, 1, 1);
      }
      for (const d of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.013, 0.24, 6), matGo); const trong = d === huong; if (trong) t.scale.y = 0.6; t.position.set(d * (trong ? 0.27 : 0.285), trong ? 0.2 : 0.30, trong ? 0.08 : 0.02); t.rotation.z = -d * (trong ? 1.95 : 0.95); than.add(t); }
      than.add(dau); ngoai.add(than); ngoai.scale.setScalar(to); ngoai.rotation.y = 0.26 * huong;
      doTruoc.add(ngoai);
      return { ngoai, than, dau, huong, to, nhay: null, con: 0 };
    }
    const banTuyet = [nguoiTuyet(1.02, matRuou, true, 1), nguoiTuyet(0.88, matVang, false, -1)];
    banTuyet[0].ngoai.position.set(-1.50, 0, 2.25); banTuyet[1].ngoai.position.set(-0.93, 0, 2.55);
    const bongTuyet = [bong(doTruoc, 1.05, 0.9, -1.50, 2.25), bong(doTruoc, 0.92, 0.8, -0.93, 2.55)];

    /* ---------- Ly trà sữa, chỉ rơi xuống khi người ấy đòi ---------- */
    const TRA = [-1.17, 3.0], tra = new THREE.Group(); let traT = null;
    {
      const them = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); tra.add(o); return o; };
      const matTra = mau(0xc48a5c, 0.35), matKem = mau(0xf3dfc0, 0.8);
      them(new THREE.CylinderGeometry(0.135, 0.104, 0.30, 32), matTra, 0, 0.15, 0);
      for (let i = 0; i < 26; i++) { const a = i * 2.39996, y = 0.022 + (i % 3) * 0.028 + rnd() * 0.01; vien(tra, matDen, 0.019, Math.cos(a) * (0.101 + y * 0.1), y, Math.sin(a) * (0.101 + y * 0.1)); }
      them(new THREE.CylinderGeometry(0.1335, 0.1235, 0.115, 32, 1, true), matKem, 0, 0.205, 0);      // nhãn giấy có mặt cười
      vien(tra, matDen, 0.011, -0.036, 0.222, 0.126, 1, 1.25, 0.6); vien(tra, matDen, 0.011, 0.036, 0.222, 0.126, 1, 1.25, 0.6);
      them(new THREE.TorusGeometry(0.018, 0.0038, 6, 12, Math.PI * 0.8).rotateZ(Math.PI * 1.1), matDen, 0, 0.204, 0.129);
      vien(tra, matMa, 0.014, -0.062, 0.199, 0.113, 1, 0.7, 0.4); vien(tra, matMa, 0.014, 0.062, 0.199, 0.113, 1, 0.7, 0.4);
      them(new THREE.CylinderGeometry(0.129, 0.129, 0.02, 32), matKem, 0, 0.305, 0);
      them(new THREE.TorusGeometry(0.135, 0.012, 8, 32).rotateX(Math.PI / 2), matTuyet, 0, 0.306, 0);
      them(new THREE.CylinderGeometry(0.0155, 0.0155, 0.36, 12), matRuou, 0.035, 0.43, 0).rotation.z = -0.2;
      const nap2 = them(new THREE.SphereGeometry(0.13, 28, 12, 0, TAU, 0, Math.PI / 2), mau(0xe8f0ff, 0.15, { transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.312, 0); nap2.scale.y = 0.62; nap2.renderOrder = 1;
      tra.rotation.y = 0.12; tra.position.set(TRA[0], 0, TRA[1]); tra.visible = false; doTruoc.add(tra);
    }
    const bongTra = bong(doTruoc, 0.62, 0.55, TRA[0], TRA[1]); bongTra.visible = false;
    function capNhatTra(dt) {
      if (traT === null) return;
      traT += dt; const ROI = 0.5, t = traT, k = itChuyenDong ? 1 : kep(t / ROI, 0, 1);
      tra.visible = bongTra.visible = t > 0; if (t <= 0) return;
      // rơi xuống, bẹp nhẹ rồi nảy lại
      const sau = t - ROI, co = itChuyenDong || sau < 0 ? 1 : 1 - 0.30 * Math.exp(-sau * 6) * Math.cos(sau * 19);
      tra.position.y = 3.4 * (1 - k * k); tra.scale.set(1.12 / Math.sqrt(co), 1.12 * co, 1.12 / Math.sqrt(co));
      tra.rotation.z = itChuyenDong ? 0 : (1 - k) * 0.5 + (sau > 0 ? Math.sin(sau * 9) * 0.09 * Math.exp(-sau * 2.2) : 0);
      bongTra.scale.set(0.62 * k + 0.01, 1, 0.55 * k + 0.01);
    }

    /* ---------- Đèn lồng trên tuyết ---------- */
    const matSat = mau(0x2b2430, 0.5, { metalness: 0.4 });
    const denLong = [[1.52, 1.95, 1.05], [-2.75, 1.75, 1.15], [2.95, 1.0, 1.15], [-4.3, 0.6, 1.2], [4.6, 0.1, 1.2]].map(([x, z, to]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(to); g.rotation.y = 0.5 + x;
      const hopCN = (w, h, y, px = 0, pz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), matSat); o.position.set(px, y, pz); g.add(o); };
      hopCN(0.27, 0.04, 0.03); hopCN(0.25, 0.025, 0.37);
      for (const a of [-1, 1]) for (const b of [-1, 1]) hopCN(0.02, 0.33, 0.2, a * 0.108, b * 0.108);
      const mai = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.12, 4).rotateY(Math.PI / 4), matSat); mai.position.y = 0.44; g.add(mai);
      const tuyetMai = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.085, 4).rotateY(Math.PI / 4), matTuyet); tuyetMai.position.y = 0.472; g.add(tuyetMai);
      const quai = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 6, 16), matSat); quai.position.y = 0.55; g.add(quai);
      const nen = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14), new THREE.MeshBasicMaterial({ color: 0xffdca0 })); nen.position.y = 0.115; g.add(nen);
      const q = taoQuang([1, 0.66, 0.28]); q.position.y = 0.23; q.renderOrder = 3; g.add(q);
      bong(g, 0.8, 0.8); doTruoc.add(g);
      return { q, nen };
    });
    let lucDt = 0;
    function capNhatCanh() {
      const s = saoLuc < 0 ? -1 : saoLuc;
      for (let i = 0; i < 3; i++) {
        uBat.value[i] = s < 0 ? 0 : muot((s - 0.35 - i * 0.4) / 0.35);
        quangNha[i].material.uniforms.uA.value = uBat.value[i] * (0.40 + 0.03 * Math.sin(tg * 2.3 + i * 2)) * U.uMo.value;
      }
      // ló lên khỏi tuyết sau khi sao sáng, rồi đung đưa khe khẽ
      banTuyet.forEach((b, i) => {
        const k = s < 0 ? 0 : itChuyenDong ? 1 : naoTo((s - 0.45 - i * 0.22) / 0.65);
        b.ngoai.visible = bongTuyet[i].visible = k > 0.01;
        b.ngoai.position.y = -0.8 * (1 - k);
        if (itChuyenDong) return;
        const vui = hopTT === 'rung' || hopTT === 'mo' ? 1.9 : 1;
        b.than.rotation.z = Math.sin(tg * 1.3 * vui + i * 0.5) * 0.035 * vui - b.huong * 0.045;
        b.dau.rotation.z = -b.huong * (0.10 + 0.06 * Math.sin(tg * 0.9 + i * 1.4));
        b.dau.rotation.y = b.huong * 0.22 * (0.5 + 0.5 * Math.sin(tg * 0.55 + i * 0.6));
        if (hopTT === 'rung' || phaoT >= uPh.uTre.value) b.ngoai.position.y += Math.abs(Math.sin(tg * 5.2 + i * 1.3)) * 0.05;
        // chạm vào thì nhún xuống, nhảy lên xoay một vòng rồi đáp xuống hơi bẹp
        let co = 1; b.ngoai.rotation.y = 0.26 * b.huong;
        if (b.nhay !== null) {
          const t = b.nhay += lucDt;
          if (t > 0) {
            const bay = kep((t - 0.14) / 0.56, 0, 1);
            co = t < 0.14 ? 1 - 0.20 * Math.sin(t / 0.14 * Math.PI / 2) : t < 0.70 ? 1 - 0.20 * Math.exp(-(t - 0.14) * 24) + 0.08 * Math.sin(bay * Math.PI) : 1 - 0.18 * Math.exp(-(t - 0.70) * 7) * Math.cos((t - 0.70) * 17);
            b.ngoai.position.y += Math.sin(bay * Math.PI) * 0.46; b.ngoai.rotation.y += muot(bay) * TAU;
          }
          if (t > 1.5) b.nhay = b.con-- > 0 ? -0.1 : null;
        }
        const to = b.to; b.ngoai.scale.set(to / Math.sqrt(co), to * co, to / Math.sqrt(co));
      });
      capNhatTra(lucDt);
      denLong.forEach(({ q, nen }, i) => {
        const chay = itChuyenDong ? 0.95 : 0.9 + 0.07 * Math.sin(tg * 7 + i * 3) + 0.05 * Math.sin(tg * 11.3 + i), b = muot((U.uSang.value - 0.12 * i) * 2.5);
        q.material.uniforms.uA.value = b * chay * 0.72 * (0.35 + 0.65 * U.uMo.value); q.material.uniforms.uCo.value = 1.25;
        nen.material.color.setRGB(0.10 + 0.9 * b, 0.10 + 0.64 * b, 0.13 + 0.27 * b);
      });
      // nhường chỗ khi đang ngắm quả châu
      const len = (1 - hopAn) * muot(U.uSang.value * 5);
      doTruoc.scale.y = Math.max(0.001, len); doTruoc.visible = len > 0.03;
      trang.position.set(kep(45 * TAN * tl * 0.6, 2.5, 12.5), tl > 0.8 ? 11.2 : tl > 0.5 ? 12.2 : 14, -30); trang.lookAt(camera.position);
    }

    /* ---------- Tuyết ---------- */
    const tuyetP = [], tuyetA = [];
    const SO_TUYET = nho ? 420 : 760;
    for (let i = 0; i < SO_TUYET * 2; i++) {
      const them = i >= SO_TUYET;                 // nửa sau chỉ hiện khi tuyết bị cuốn lên như trong quả cầu tuyết
      if (them) { const a = rnd() * TAU, r = 1.2 + rnd() * 3.4; tuyetP.push(Math.cos(a) * r, rnd() * 10, Math.sin(a) * r); }
      else tuyetP.push(rnd() * 15 - 7.5, rnd() * 10, rnd() * 15 - 5.5);
      tuyetA.push(rnd(), rnd(), rnd(), them ? 1 : 0);
    }
    const tuyet = taoDiem([['position', tuyetP, 3], ['aS', tuyetA, 4]], `
      attribute vec4 aS; uniform float uT, uPx, uTinh, uGio, uNang, uBao; varying float vA;
      void main(){
        float t = uT * mix(1., .25, uTinh);
        vec3 p = position;
        p.y = mod(p.y - t * (.28 + aS.x * .34) + uNang * (.4 + aS.y), 10.) - .2;
        p.x += sin(t * (.3 + aS.y * .4) + aS.z * 6.28) * .35;
        p.z += cos(t * (.25 + aS.x * .3) + aS.y * 6.28) * .25;
        float g = uGio * (.55 + .75 * aS.z) * exp(-dot(p.xz, p.xz) * .018), cg = cos(g), sg = sin(g);
        p.xz = vec2(p.x * cg + p.z * sg, p.z * cg - p.x * sg);
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float px = (.03 + aS.z * .045) * uPx / -mv.z;
        gl_PointSize = clamp(px, 1.5, 26.);
        vA = (.28 + aS.y * .5) * smoothstep(0., .8, p.y) * smoothstep(9.8, 8.6, p.y) * smoothstep(1.2, 3.2, -mv.z) * mix(1., uBao, aS.w);
      }`, `
      varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.86, .91, 1.), smoothstep(1., .15, d) * vA); }`, U);
    tuyet.material.blending = THREE.NormalBlending;
    tuyet.renderOrder = 6;
    scene.add(tuyet);

    /* ---------- Pháo hoa ---------- */
    const uPh = { uTp: { value: -1 }, uPx: U.uPx, uGoc: { value: new THREE.Vector3(0, 0.6, QUA_Z) }, uRong: { value: 1 }, uTre: { value: 0 } };
    const ph = { p: [], v: [], m: [], d: [] };
    let tia = [0, 0, 0];
    const CHUM = [[0, 4.4, 0.35, 1.15], [-1.35, 5.3, 1.0, 0.95], [1.4, 4.9, 1.45, 1.0], [-0.55, 6.4, 2.0, 0.9], [1.05, 6.5, 2.5, 0.85], [-1.45, 3.9, 2.95, 0.8], [0.1, 5.7, 3.5, 1.2]];
    const MAU_PH = [[1, 0.74, 0.34], [1, 0.90, 0.68], [1, 0.27, 0.30], [1, 0.66, 0.26], [1, 0.90, 0.70], [1, 0.32, 0.32], [1, 0.76, 0.38]];
    const DUOI = 6, moiChum = (nho ? 105 : 170) * DUOI;
    CHUM.forEach(([x, y, luc, luc2], i) => {
      for (let k = 0; k < moiChum; k++) {
        // mỗi tia gồm vài hạt nối đuôi nhau
        if (k % DUOI === 0) {
          const u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - u * u), v = (0.78 + rnd() * 0.34) * luc2 * 1.35 * (rnd() < 0.28 ? 0.55 : 1);
          tia = [Math.cos(a) * s * v, u * v, Math.sin(a) * s * v];
        }
        ph.d.push((k % DUOI) / DUOI);
        ph.p.push(x, y, luc); ph.v.push(...tia, k < 26 ? 2 + k / 26 : rnd()); ph.m.push(...MAU_PH[i]);
      }
    });
    // luồng hạt phun lên từ miệng hộp
    for (let k = 0; k < (nho ? 420 : 700); k++) {
      const a = rnd() * TAU, r = Math.pow(rnd(), 0.7) * 0.75;
      ph.d.push(0); ph.p.push(0, -10, rnd() * 1.5); ph.v.push(Math.cos(a) * r, 2.6 + rnd() * 2.3, Math.sin(a) * r, rnd()); ph.m.push(...(rnd() < 0.18 ? MAU_PH[2] : MAU_PH[k % 2]));
    }
    const phao = taoDiem([['position', ph.p, 3], ['aVt', ph.v, 4], ['aMau', ph.m, 3], ['aDuoi', ph.d, 1]], `
      attribute vec4 aVt; attribute vec3 aMau; attribute float aDuoi; uniform float uTp, uPx, uRong, uTre; uniform vec3 uGoc; varying vec3 vMau; varying float vA; varying float vCung;
      void main(){
        float t = uTp - position.z - (position.y < -5. ? 0. : uTre); vec3 p; vA = 0.; vCung = 1.; vMau = aMau; float co = .085;
        if (position.y < -5.) {
          p = uGoc + aVt.xyz * t + vec3(0., -1.55, 0.) * t * t;
          vA = step(0., t) * smoothstep(2.5, .5, t) * smoothstep(0., .1, p.y);
        } else {
          vec3 tam = vec3(position.x * uRong, position.y, 0.);
          if (t < 0.) {                                   // đuôi pháo bay lên
            float k = clamp((t + .8) / .8, 0., 1.) - max(aVt.w - 2., 0.) * .16;
            float e = 1. - pow(1. - max(k, 0.), 2.);
            p = mix(uGoc, tam, e); p.x += sin(e * 3.14) * .18 * sign(position.x + .01);
            vA = step(2., aVt.w) * step(-.8, t) * step(.001, k) * (1. - (aVt.w - 2.)) * .8;
          } else {
            float tt = max(0., t - aDuoi * (.05 + .16 * smoothstep(0., .9, t)));
            float e = (1. - exp(-2.7 * tt)) / 1.35;
            p = tam + aVt.xyz * e * mix(uRong, 1., .5) + vec3(0., -.20, 0.) * tt * tt;
            float nhay = .65 + .35 * sin(t * 26. + aVt.w * 60.);
            vA = smoothstep(2.3, .25, t) * mix(1., nhay, smoothstep(.5, 1.1, t)) * 1.1 * pow(1. - aDuoi, 1.5); co = .088 * (1. - aDuoi * .5);
            vMau = mix(vec3(1., .95, .85), aMau, smoothstep(0., .35, t));
          }
        }
        if (uTp < 0.) vA = 0.;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = vA > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
        gl_PointSize = max(co * uPx / -mv.z, 2.);
      }`, hatFS, uPh);
    phao.renderOrder = 7; phao.visible = false;
    scene.add(phao);

    /* ---------- Tên người ấy ghép bằng hạt sáng ---------- */
    const TEN_VAO = 0.35, TEN_TAN = 4.3;      // giây kể từ lúc hộp mở
    const uTen = { uTn: { value: -1 }, uPx: U.uPx, uT: U.uT, uTinh: U.uTinh, uGoc: uPh.uGoc, uTam: { value: new THREE.Vector3(0, 3.3, 2.0) }, uCo: { value: 1 } };
    let tenSang = null, tenChu = '', tenRong = 1;
    function dungTen(chu) {
      if (tenSang) { scene.remove(tenSang); tenSang.geometry.dispose(); tenSang.material.dispose(); tenSang = null; }
      tenChu = (chu || '').trim(); if (!tenChu) return;
      const dong = tl < 0.8 ? tenChu.split(/\s+/) : [tenChu], co = 150;
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), kieu = `500 ${co}px Mali, "Segoe Print", cursive`;
      g.font = kieu; const rong = Math.max(...dong.map((d) => g.measureText(d).width));
      c.width = Math.ceil(rong + 40); c.height = Math.ceil(dong.length * co * 1.22 + co * 0.5);
      g.font = kieu; g.textAlign = 'center'; g.fillStyle = '#fff';
      dong.forEach((d, i) => g.fillText(d, c.width / 2, co * (1.15 + i * 1.22)));
      const px = g.getImageData(0, 0, c.width, c.height).data, o = [];
      let tren = c.height, duoi = 0;
      for (let y = 1; y < c.height; y += 2) for (let x = 1; x < c.width; x += 2) if (px[(y * c.width + x) * 4 + 3] > 130) { o.push([x, y]); tren = Math.min(tren, y); duoi = Math.max(duoi, y); }
      if (!o.length) return;
      for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
      const N = Math.min(o.length, (nho ? 4200 : 6000)), p = [], a = [], giua = (tren + duoi) / 2;
      for (let i = 0; i < N; i++) { p.push((o[i][0] + rnd() * 2 - 1 - c.width / 2) / rong, -(o[i][1] + rnd() * 2 - 1 - giua) / rong, gauss() * 0.012); a.push(rnd(), rnd(), rnd()); }
      tenRong = tl < 0.8 ? 0.74 : 0.52;
      tenSang = taoDiem([['position', p, 3], ['aS', a, 3]], `
        attribute vec3 aS; uniform float uTn, uPx, uT, uTinh, uCo; uniform vec3 uGoc, uTam; varying vec3 vMau; varying float vA; varying float vCung;
        void main(){
          // chữ hiện dần từ trái sang phải như đang được viết ra
          float tre = (position.x + .5) * 1.05 + aS.x * .35;
          float k = clamp((uTn - ${TEN_VAO.toFixed(2)} - tre) / 1.25, 0., 1.), e = k * k * (3. - 2. * k);
          float r = clamp((uTn - ${TEN_TAN.toFixed(2)} - aS.z * .45) / 1.5, 0., 1.);
          vec3 den = uTam + position * uCo;
          vec3 p = mix(uGoc, den, e);
          float g = (1. - e) * (5. + aS.x * 3.) + aS.y * 6.28, bk = sin(e * 3.14159) * (.25 + .65 * aS.y);
          p += vec3(cos(g) * bk, sin(g * .7) * bk * .35, sin(g) * bk * .6);
          if (uTinh > .5) { p = den; k = clamp(uTn / .8, 0., 1.); e = k; }
          p.xy += vec2(sin(uT * 1.7 + aS.x * 40.), cos(uT * 1.4 + aS.y * 40.)) * .0009 * uCo;
          // lúc tan thì nhẹ nhàng bay lên hoà vào tuyết
          float ro = r * r * (1. - uTinh);
          p += vec3((aS.x - .5) * 1.6 + position.x * .8, .5 + aS.y * 1.5, (aS.z - .5) * 1.2) * ro;
          p.x += sin(r * 5. + aS.y * 6.28) * .16 * ro;
          float nhay = .72 + .28 * sin(uT * (2. + aS.y * 4.) + aS.z * 60.);
          vA = smoothstep(0., .06, k) * (1. - r) * (1. - r) * nhay * mix(.75, .62, e);
          vMau = mix(vec3(1., .72, .34), vec3(1., .85, .58), e * aS.y); vCung = 1.;
          if (uTn < 0.) vA = 0.;
          vec4 mv = viewMatrix * vec4(p, 1.);
          gl_Position = vA > .001 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
          float px = uCo * (.0115 + .008 * aS.z + .016 * (1. - e)) * uPx / -mv.z;
          gl_PointSize = max(px, 2.); vA *= min(1., px * px / 7.);      // màn hình thưa điểm ảnh thì hạt mờ bớt cho khỏi loá
        }`, hatFS, uTen);
      tenSang.renderOrder = 8; tenSang.visible = uTen.uTn.value >= 0;
      scene.add(tenSang);
    }

    /* ---------- Vệt lấp lánh theo đầu ngón tay ---------- */
    const SO_VET = 160, vtP = new Float32Array(SO_VET * 3), vtA = new Float32Array(SO_VET * 3).fill(-99);
    const vetTay = taoDiem([['position', vtP, 3], ['aS', vtA, 3]], `
      attribute vec3 aS; uniform float uT, uPx; varying vec3 vMau; varying float vA; varying float vCung;
      void main(){
        float t = (uT - aS.x) / (.7 + aS.z * .6); vec3 p = position;
        p += vec3((aS.y - .5) * .30, -.22 * t - .10 * aS.z, 0.) * t;
        vA = t >= 0. && t < 1. ? (1. - t) * (1. - t) * (.6 + .4 * sin(uT * 20. + aS.z * 50.)) : 0.;
        vMau = mix(vec3(1., .74, .36), vec3(1., .92, .76), aS.y); vCung = 1.;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = vA > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
        gl_PointSize = max((.030 + aS.z * .040) * uPx / -mv.z, 2.);
      }`, hatFS, U);
    vetTay.material.depthTest = false; vetTay.renderOrder = 9; scene.add(vetTay);
    for (const k of ['position', 'aS']) vetTay.geometry.attributes[k].setUsage(THREE.DynamicDrawUsage);
    let vtI = 0;

    /* ---------- Sao băng ---------- */
    const bang = new THREE.Mesh(quangGeo, new THREE.ShaderMaterial({
      ...congSang, depthTest: false, uniforms: { uA: { value: 0 } },
      vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 v; uniform float uA; void main(){
        float y = abs(v.y - .5) * 2., x = v.x;
        float duoi = pow(x, 2.6) * exp(-y * y * mix(60., 14., x)) * smoothstep(1., .955, x);
        float dau = exp(-(pow((x - .95) * 26., 2.) + y * y * 9.));
        gl_FragColor = vec4((vec3(.80, .88, 1.) * duoi + vec3(1., .96, .86) * dau * 1.8) * uA, 1.); }`,
    }));
    bang.renderOrder = -8.5; bang.frustumCulled = false; bang.visible = false; scene.add(bang);
    let bangT = -1, bangKe = 9; const bangTu = new THREE.Vector3(), bangHuong = new THREE.Vector3();
    function thaSaoBang(x, y) {
      // đổi điểm trên màn hình ra một điểm trên bầu trời ở xa
      bangTu.set(x / W * 2 - 1, 1 - y / H * 2, 0.5).unproject(camera).sub(camera.position);
      bangTu.multiplyScalar((-29.5 - camera.position.z) / bangTu.z).add(camera.position);
      const d = x > W / 2 ? -1 : 1; bangHuong.set(d * 0.86, -0.5, 0);
      bang.rotation.z = Math.atan2(bangHuong.y, bangHuong.x);
      const dai = tl < 0.8 ? 4.2 : 6.5; bang.scale.set(dai, 0.34, 1); bangTu.addScaledVector(bangHuong, -dai * 0.6); bangT = 0;
    }

    /* ---------- Cỗ xe tuần lộc bay ngang mặt trăng ---------- */
    // Vẽ sẵn hai dáng chạy. Nền đen là bóng, đỏ là chiếc mũi, vàng là đèn treo trên xe
    const tranhXe = veTranh(1024, 512, (g) => {
      g.lineCap = g.lineJoin = 'round';
      const net = (day, ...d) => { g.lineWidth = day; g.beginPath(); g.moveTo(d[0], d[1]); for (let i = 2; i < d.length; i += 2) g.lineTo(d[i], d[i + 1]); g.stroke(); };
      const tron = (x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
      for (let f = 0; f < 2; f++) {
        g.save(); g.beginPath(); g.rect(0, f * 256, 1024, 256); g.clip(); g.translate(0, f * 256); g.fillStyle = g.strokeStyle = '#000';
        const loc = [0, 1, 2].map((i) => ({ x: 425 + i * 205, y: 140 - i * 5 + ((i + f) % 2 ? 5 : -5), duoi: (i + f) % 2 }));
        net(3, 236, 138, ...loc.flatMap((o) => [o.x - 24, o.y - 14, o.x + 34, o.y - 14]));
        for (const { x, y, duoi } of loc) {
          tron(x, y, 43, 18, -0.06); net(17, x + 30, y - 6, x + 53, y - 38); tron(x + 65, y - 45, 19, 9, 0.28); net(6, x + 50, y - 50, x + 41, y - 58); net(9, x - 40, y - 6, x - 51, y - 14);
          for (const [dx, day] of [[0, 5], [9, 4]]) { net(day, x + 54 + dx, y - 52, x + 44 + dx, y - 74, x + 50 + dx, y - 100); net(day, x + 45 + dx, y - 76, x + 30 + dx, y - 94); net(day, x + 47 + dx, y - 86, x + 62 + dx, y - 98); }
          if (duoi) { net(8, x + 30, y + 8, x + 60, y + 22, x + 84, y + 13); net(8, x + 24, y + 10, x + 48, y + 32, x + 71, y + 33); net(8, x - 32, y + 6, x - 56, y + 25, x - 82, y + 27); net(8, x - 26, y + 9, x - 44, y + 34, x - 66, y + 43); }
          else { net(8, x + 30, y + 8, x + 45, y + 30, x + 25, y + 45); net(8, x + 24, y + 9, x + 31, y + 36, x + 10, y + 46); net(8, x - 32, y + 6, x - 27, y + 31, x - 6, y + 43); net(8, x - 24, y + 9, x - 12, y + 32, x + 6, y + 36); }
        }
        // xe, bao quà và ông già Noel
        tron(92, 98, 40, 43, -0.2); net(9, 84, 58, 98, 48);
        tron(166, 106, 30, 37); tron(174, 64, 16); g.beginPath(); g.moveTo(157, 60); g.lineTo(190, 55); g.quadraticCurveTo(172, 28, 142, 36); g.fill(); tron(140, 38, 7);
        net(13, 176, 98, 212, 112); net(3, 212, 112, 330, 126, 402, 128);
        g.beginPath(); g.moveTo(40, 92); g.quadraticCurveTo(44, 178, 92, 180); g.lineTo(205, 180); g.quadraticCurveTo(258, 176, 254, 112); g.quadraticCurveTo(232, 142, 196, 134); g.lineTo(100, 130); g.quadraticCurveTo(62, 128, 40, 92); g.fill();
        g.lineWidth = 7; g.beginPath(); g.moveTo(38, 210); g.lineTo(228, 210); g.quadraticCurveTo(290, 208, 280, 164); g.stroke(); net(6, 92, 178, 84, 210); net(6, 196, 178, 206, 210);
        g.fillStyle = '#ff0'; tron(256, 108, 8); tron(44, 90, 6); g.fillStyle = '#f00'; tron(loc[2].x + 83, loc[2].y - 40, 7);
        g.restore();
      }
    });
    const uXe = { uAnh: { value: tranhXe }, uS: { value: 0 }, uF: { value: 0 }, uA: { value: 0 }, uTr: { value: new THREE.Vector4() }, uT: U.uT, uPx: U.uPx };
    const xe = new THREE.Mesh(quangGeo, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: uXe,
      vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 v; uniform sampler2D uAnh; uniform float uF, uA; void main(){
          vec4 a = texture2D(uAnh, vec2(v.x, v.y * .5 + (uF < .5 ? .5 : 0.)));
          vec3 c = mix(vec3(.50,.36,.27), vec3(.25,.24,.31), smoothstep(.15, .8, v.y));
          c += mix(vec3(2.6,.25,.18), vec3(2.4,1.35,.55), a.g / max(a.r, .01)) * a.r;
          gl_FragColor = vec4(c, a.a * uA); }`,
    }));
    xe.renderOrder = -7.9; xe.frustumCulled = false; xe.visible = false; scene.add(xe);
    const XE_CONG = 0.012, XE_LUI = 2.2;       // độ cong đường bay, bụi vàng bắt đầu ngay sau đuôi xe
    const buiA = []; for (let i = 0; i < (nho ? 260 : 380); i++) buiA.push(rnd(), rnd(), rnd());
    const buiXe = taoDiem([['position', new Float32Array(buiA.length), 3], ['aS', buiA, 3]], `
      attribute vec3 aS; uniform vec4 uTr; uniform float uS, uA, uT, uPx; varying vec3 vMau; varying float vA; varying float vCung;
      void main(){
        float dau = mix(uTr.x, uTr.y, uS), x = dau - ${XE_LUI.toFixed(1)} - aS.x * 6.5, d = x - uTr.z;
        float y = uTr.w - d * d * ${XE_CONG} - .28 + (aS.y - .5) * (.16 + aS.x * 1.1) - aS.x * aS.x * 1.0;
        vA = pow(1. - aS.x, 1.7) * (.45 + .55 * sin(uT * (5. + aS.z * 9.) + aS.y * 60.)) * step(uTr.x, x) * uA * 1.35; vA = max(vA, 0.);
        vMau = mix(vec3(1., .72, .32), vec3(1., .92, .74), aS.z); vCung = 1.;
        gl_Position = projectionMatrix * viewMatrix * vec4(x, y, -29.8, 1.);
        gl_PointSize = max((.15 + aS.z * .17) * uPx / 45., 2.4);
      }`, hatFS, uXe);
    buiXe.material.depthTest = false; buiXe.renderOrder = -7.85; buiXe.visible = false; scene.add(buiXe);
    let xeT = -1, xeLau = 1;
    function thaXe() {
      if (xeT >= 0 || itChuyenDong) return 0;
      const nua = 45 * TAN * tl, x = trang.position.x;
      uXe.uTr.value.set(Math.max(-nua - 3, x - 17), Math.min(nua + 9, x + 21), x, trang.position.y);
      xeLau = (uXe.uTr.value.y - uXe.uTr.value.x) / (tl < 0.8 ? 3 : 4.2); xeT = 0;
      return xeLau;
    }
    function capNhatXe(dt) {
      if (xeT < 0) return;
      xeT += dt; const s = xeT / xeLau, o = uXe.uTr.value;
      xe.visible = buiXe.visible = s < 1; if (s >= 1) { xeT = -1; return; }
      const x = o.x + (o.y - o.x) * s, d = x - o.z;
      uXe.uS.value = s; uXe.uF.value = Math.floor(xeT * 5.5) % 2; uXe.uA.value = muot(s * 9) * muot((1 - s) * 9);
      xe.position.set(x, o.w - d * d * XE_CONG + Math.sin(xeT * 2.6) * 0.07, -29.8); xe.scale.set(5.6, 1.4, 1);
      xe.rotation.z = Math.atan(-2 * XE_CONG * d) + Math.sin(xeT * 2.6 + 0.8) * 0.02;
    }

    /* =================== Máy quay =================== */
    // Lò xo tắt dần tới hạn: êm lúc bắt đầu lẫn lúc dừng
    const cam = { x: 0, y: 1, d: 8, lx: 0, ly: 1 }, camV = { x: 0, y: 0, d: 0, lx: 0, ly: 0 }, dich = { ...cam };
    let camThoiGian = 0.55;
    function loXo(o, v, k, muc, tg, dt) {
      const w = 2 / tg, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = o[k] - muc, tam = (v[k] + w * c) * dt;
      v[k] = (v[k] - w * tam) * e; o[k] = muc + (c + tam) * e;
    }
    const TAN = Math.tan(35 * Math.PI / 360);
    let W = 1, H = 1, tl = 1;
    const khoangVua = (cao, rong) => Math.max(cao / 2 / TAN, rong / 2 / (TAN * tl));

    // màn hình ngắn hoặc ngang cần chừa chỗ cho dòng gợi ý bên dưới hộp quà
    const caoKhung = () => (tl > 0.5 ? 8.9 : 7.7), tamKhung = () => (tl > 0.5 ? 2.4 : 2.95);

    let canh = 'cho', yaw = 0, yawV = 0, yawDich = null, nghieng = 0, chon = -1, keo = false;
    const yawV0 = { y: 0 }, yawO = { y: 0 };

    function gocMay() {
      if (canh === 'cho') {
        const d = khoangVua(3.6, 2.6); Object.assign(dich, { x: 0, y: 0.95, d, lx: 0, ly: 0.62 + 0.12 * d * TAN * 2 });
      } else if (canh === 'chau' && chon >= 0) {
        const c = chaus[chon], r = Math.hypot(c.g.position.x, c.g.position.z), y = c.g.position.y, ngang = tl > 1.1;
        const k = ngang ? 3.4 : 3.9, cao = 2 * k * TAN;
        const lx = ngang ? cao * tl * 0.22 : 0, ly = y - (ngang ? 0 : cao * 0.25);
        Object.assign(dich, { x: lx * 0.8, y: ly + 0.15, d: r + k, lx, ly });
      } else if (canh === 'qua') {
        // màn hình dọc: lấy trọn hai bạn người tuyết, hộp quà và cả ngôi sao trên ngọn
        if (tl < 0.8) Object.assign(dich, { x: -0.3, y: 2.3, d: QUA_Z + khoangVua(4.2, 3.2), lx: -0.33, ly: 2.5 });
        else Object.assign(dich, { x: 0.25, y: 2.0, d: QUA_Z + khoangVua(4.2, 3.5), lx: 0, ly: 1.15 });
      } else if (canh === 'ket') {
        const d = khoangVua(8.4, 4.4); Object.assign(dich, { x: 0, y: 2.5, d, lx: 0, ly: 3.25 });
      } else {
        const d = khoangVua(caoKhung(), 4.45); Object.assign(dich, { x: 0, y: 2.5 + nghieng, d, lx: 0, ly: tamKhung() });
      }
    }

    function datMay() {
      camera.position.set(cam.x, cam.y, cam.d);
      camera.lookAt(cam.lx, cam.ly, 0);
      camera.updateMatrixWorld();
    }

    function doiCo() {
      W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; tl = W / H;
      renderer.setPixelRatio(tiLe);
      renderer.setSize(W, H, false);
      if (phatQuang) phatQuang.datCo(W * tiLe, H * tiLe);
      camera.aspect = tl; camera.updateProjectionMatrix();
      U.uPx.value = H * tiLe / (2 * TAN);
      nen.material.uniforms.uTl.value = tl;
      uPh.uRong.value = kep(tl * 1.9, 0.8, 1.9);
      gocMay();
    }

    const tam = new THREE.Vector3();
    function chieu(v) { tam.copy(v).project(camera); return { x: (tam.x * 0.5 + 0.5) * W, y: (0.5 - tam.y * 0.5) * H }; }

    /* =================== Thắp cây =================== */
    let bd = null;   // { t, xong }
    function xoanJS(p, o) {
      const a = p * VONG * TAU, q = kep(p, 0, 1), r = banKinh(q) * 1.06;
      return o.set(Math.cos(a) * r, DAY + q * CAO, Math.sin(a) * r);
    }
    const CHO_DOM = new THREE.Vector3(0, 0.62, 1.9);
    const diem = new THREE.Vector3();
    let saoLuc = -1;

    function capNhatThap(dt) {
      bd.t += dt;
      const t = bd.t;
      if (itChuyenDong) {
        const k = muot(t / 2.2);
        U.uP.value = k * 1.3; U.uSang.value = k;
        if (saoLuc < 0 && t > 1.4) saoLuc = 0;
        if (t > 2.6) ketThucThap();
        return;
      }
      // đốm sáng rời chỗ chờ, lượn vào chân cây rồi xoắn lên, càng lên càng nhanh dần
      const VAO = 0.55;
      let p;
      if (t < VAO) p = 0;
      else { const k = kep((t - VAO) / (T_XOAN - VAO), 0, 1); p = k * 0.72 + 0.28 * k * k * (3 - 2 * k); }
      if (t < T_XOAN) U.uP.value = t < VAO ? -0.3 + 0.3 * muot(t / VAO) : p;
      else U.uP.value = 1 + (t - T_XOAN) * 0.35;

      if (t < T_XOAN) {
        xoanJS(p, diem);
        if (t < VAO + 0.35) { const k = muot(t / (VAO + 0.35)); dom.position.lerpVectors(CHO_DOM, diem, k); }
        else dom.position.copy(diem);
      } else {
        // khẽ nhấc lên đỉnh rồi hoá thành ngôi sao
        const k = muot((t - T_XOAN) / 0.42);
        xoanJS(1, diem); dom.position.set(diem.x * (1 - k), diem.y + (DINH - diem.y) * k + Math.sin(k * Math.PI) * 0.22, diem.z * (1 - k));
      }
      U.uSang.value = 0.06 + 0.78 * muot((t - 0.3) / T_XOAN) + 0.16 * muot((t - 4.8) / 0.5);

      // máy quay bám theo đốm sáng rồi lùi ra để lộ cả cây
      const vua = khoangVua(caoKhung(), 4.45), gan = Math.min(vua, khoangVua(3.9, 3.7));
      const lui = muot((t - 2.3) / 2.5);
      dich.d = gan + (vua - gan) * lui;
      dich.ly = (1.15 + p * 2.6) * (1 - lui) + tamKhung() * lui; dich.y = (0.9 + p * 2.2) * (1 - lui) + 2.5 * lui; dich.x = 0; dich.lx = 0;

      if (saoLuc < 0 && t >= T_XOAN + 0.42) { saoLuc = 0; U.uLoe.value = 1; U.uSong.value = 0; }
      if (t >= T_TONG) ketThucThap();
    }
    function ketThucThap() { const x = bd.xong; bd = null; U.uP.value = 1.3; U.uSang.value = 1; dom.visible = false; canh = 'cay'; gocMay(); x(); }

    /* =================== Vòng lặp =================== */
    let hopTT = 'an', hopT = 0, hopAn = 0, phaoT = -1, moMuc = 1, chay = true;
    let truoc = performance.now(), tg = 0, dem = 0, tong = 0;
    let khiVe = null, bot = false, gioV = 0, chauMo = 1;
    const naoTo = (x) => { const c = 1.70158; x = kep(x, 0, 1) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

    let tenXong = true, khiRung = null, nhipRung = -1;
    function veCanh(dt) {
      // tâm quầng sáng và đường chân trời của nền
      diem.set(0, 2.9, 0).project(camera); nen.material.uniforms.uTam.value.set(diem.x * 0.5 + 0.5, diem.y * 0.5 + 0.5);
      diem.set(0, 0, -15).project(camera); nen.material.uniforms.uChan.value = diem.y * 0.5 + 0.5;
      if (phatQuang) phatQuang.ve(scene, camera, dt); else renderer.render(scene, camera);
    }

    function khungHinh(now) {
      if (!chay) return;
      requestAnimationFrame(khungHinh);
      const that = (now - truoc) / 1000; truoc = now;
      const dt = kep(that, 0.0001, 0.1);
      tg += dt; U.uT.value = tg;

      // máy yếu thì tự giảm độ phân giải, giữ cho hình mượt
      if (that < 2 && tg > 0.6) { dem++; tong += Math.min(that, 0.3); }      // một lần khựng lúc tải không tính là máy yếu
      if (tong > 1.5 && dem > 4) { const tb = tong / dem; if (tb > 1 / 14) { tiLe = 1; if (phatQuang) phatQuang.tat(true); doiCo(); if (!bot) { bot = true; la.geometry.setDrawRange(0, Math.round(dsHat.loai.length * 0.6)); } } else if (tb > 1 / 42) { if (tiLe > 1.4) { tiLe = Math.max(1.4, tiLe - 0.35); doiCo(); } else if (phatQuang && phatQuang.dangBat) phatQuang.tat(); else if (tiLe > 1) { tiLe = 1; doiCo(); } else if (!bot && tb > 1 / 34) { bot = true; la.geometry.setDrawRange(0, Math.round(dsHat.loai.length * 0.6)); } } dem = 0; tong = 0; }

      if (bd) capNhatThap(dt);

      // xoay cây
      if (yawDich !== null) {
        yawO.y = yaw; loXo(yawO, yawV0, 'y', yawDich, itChuyenDong ? 0.05 : 0.6, dt); yaw = yawO.y; yawV = 0;
      } else if (!keo) {
        const nenXoay = itChuyenDong ? 0 : (canh === 'cho' ? 0 : canh === 'thap' ? -0.35 : 0.14);
        yawV += (nenXoay - yawV) * (1 - Math.exp(-dt * (canh === 'thap' ? 1.5 : 2.2)));
        yaw += yawV * dt;
      }
      if (!itChuyenDong) {
        const nhanh = canh === 'cay' && Math.abs(yawV) > 0.9 ? kep(yawV, -4.5, 4.5) : 0;
        gioV += (nhanh * 0.8 - gioV) * (1 - Math.exp(-dt * (nhanh ? 3 : 0.75)));
        U.uGio.value += gioV * dt; U.uNang.value += Math.abs(gioV) * dt * 0.55;
        U.uBao.value += (muot(Math.abs(gioV) / 1.8) - U.uBao.value) * (1 - Math.exp(-dt * 4));
      }
      if (!keo) nghieng *= Math.exp(-dt * 0.8);
      cay.rotation.y = yaw;

      if (!bd) gocMay();
      const tgMay = itChuyenDong ? 0.02 : (bd ? 0.42 : camThoiGian);
      for (const k in cam) loXo(cam, camV, k, dich[k], tgMay, dt);
      datMay();

      U.uLoe.value *= Math.exp(-dt * 2.4);
      if (U.uSong.value >= 0) { U.uSong.value += dt * 1.1; if (U.uSong.value > 1.6) U.uSong.value = -1; }
      U.uMo.value += (moMuc - U.uMo.value) * (1 - Math.exp(-dt * 1.8));

      // đốm sáng lúc chờ
      if (canh === 'cho') { dom.position.copy(CHO_DOM); dom.position.y += Math.sin(tg * 1.5) * 0.045 * (itChuyenDong ? 0 : 1); dom.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw); }
      const tho = 1 + Math.sin(tg * 2.2) * 0.12;
      domQuang.material.uniforms.uCo.value = 1.35 * tho; domLoi.material.uniforms.uCo.value = 0.36 * tho;
      dom.getWorldPosition(U.uDom.value); U.uDomSang.value = dom.visible ? 1 : 0;

      // ngôi sao
      if (saoLuc >= 0) saoLuc += dt;
      const sk = saoLuc < 0 ? 0 : itChuyenDong ? kep(saoLuc, 0, 1) : naoTo(saoLuc / 0.6);
      sao.visible = saoQuang.visible = saoLuc >= 0;
      sao.scale.setScalar(Math.max(0.001, sk)); sao.rotation.y = itChuyenDong ? 0 : Math.sin(tg * 0.6) * 0.45;
      const no = saoLuc < 0 ? 0 : Math.exp(-saoLuc * 2.1) * (itChuyenDong ? 0 : 1);
      saoQuang.material.uniforms.uCo.value = (2.5 + no * 6.5) * Math.min(1, saoLuc * 6 + 0.1);
      saoQuang.material.uniforms.uA.value = (0.78 + no * 1.0 + Math.sin(tg * 1.9) * 0.06) * (0.45 + 0.55 * U.uMo.value);

      // quả châu, mờ bớt khi có chữ nằm đè lên
      chauMo += ((canh === 'ket' && moMuc === 0.4 ? 0.22 : 1) - chauMo) * (1 - Math.exp(-dt * 2));
      for (let i = 0; i < chaus.length; i++) {
        const c = chaus[i];
        const k = kep((U.uP.value - c.luc - 0.06) / 0.14, 0, 1);
        c.g.scale.setScalar(Math.max(0.001, itChuyenDong ? k : naoTo(k)));
        c.mat.uniforms.uHien.value = Math.min(1, k * 3);
        c.truoc = Math.sin(c.a - yaw);   // 1 là quay thẳng ra trước, -1 là ở sau cây
        const mat = muot((c.truoc + 0.45) / 0.8);
        c.soi += ((chon === i ? 1 : 0) - c.soi) * (1 - Math.exp(-dt * 4));
        c.sang += ((c.daMo ? 0.36 : 1) - c.sang) * (1 - Math.exp(-dt * 2));
        c.mat.uniforms.uSoi.value = c.soi;
        c.g.visible = k > 0;
        c.hien = c.mat.uniforms.uHien.value * (0.12 + 0.88 * mat); c.mat.uniforms.uHien.value = c.hien * chauMo;
        c.mocMat.opacity = c.mat.uniforms.uHien.value * (0.45 + 0.55 * U.uMo.value);
        const nhip = 0.5 + 0.5 * Math.sin(tg * 1.8 - i * 1.25);
        c.quang.material.uniforms.uCo.value = 1.15 + nhip * 0.28 * c.sang;
        c.quang.material.uniforms.uA.value = k * (0.10 + 0.90 * mat) * c.sang * (0.62 + nhip * 0.35) * (1 - c.soi * 0.45) * U.uMo.value * chauMo;
      }

      // hộp quà
      if (hopTT !== 'an') {
        hopT += dt;
        const u = hopQuang.material.uniforms;
        hopAn += ((canh === 'chau' ? 1 : 0) - hopAn) * (1 - Math.exp(-dt * (itChuyenDong ? 60 : 7)));
        if (hopTT === 'hien') { hop.scale.setScalar(Math.max(0.001, (itChuyenDong ? 1 : naoTo(hopT / 0.7)) * (1 - hopAn))); u.uA.value += (0.10 - u.uA.value) * dt * 2; }
        if (hopTT === 'rung') {
          hop.scale.setScalar(1);
          const lan = Math.floor(hopT / 1.7); if (lan !== nhipRung) { nhipRung = lan; if (khiRung) khiRung(); }
          const nhip = hopT % 1.7, dung = itChuyenDong ? 0 : Math.max(0, Math.sin(kep(nhip / 0.75, 0, 1) * Math.PI));
          hop.rotation.z = Math.sin(hopT * 34) * 0.05 * dung; hop.position.y = Math.abs(Math.sin(hopT * 17)) * 0.05 * dung;
          nap.position.y = 0.52 + dung * 0.05 * Math.abs(Math.sin(hopT * 25));
          u.uA.value += (0.62 + 0.25 * Math.sin(hopT * 3.7) - u.uA.value) * dt * 4;
          hopTrong.material.uniforms.uA.value = dung * 0.25;
        }
        if (hopTT === 'mo') {
          hop.rotation.z *= Math.exp(-dt * 12); hop.position.y *= Math.exp(-dt * 12);
          const k = itChuyenDong ? 1 : kep(hopT / 0.95, 0, 1), e = 1 - Math.pow(1 - k, 2.2);
          nap.position.set(0.86 * e, 0.52 + Math.sin(k * Math.PI) * 1.05 - 0.41 * k * k, 0.12 * e); nap.rotation.z = -e * 1.95;
          hopTrong.material.uniforms.uA.value = Math.min(1, hopT * 6) * (0.55 + 0.6 * Math.exp(-hopT * 1.2)) * (0.6 + 0.4 * U.uMo.value);
          u.uA.value += (0.4 - u.uA.value) * dt * 2;
        }
      }
      lucDt = dt; capNhatCanh(); capNhatXe(dt);
      denAm.intensity = 15 * U.uSang.value * (0.6 + 0.4 * U.uMo.value) + (hopTT === 'rung' ? 5 : 0);

      if (phaoT >= 0) { phaoT += dt; uPh.uTp.value = phaoT; phao.visible = true; if (phaoT > 7 + uPh.uTre.value) { phaoT = -1; phao.visible = false; } }

      if (uTen.uTn.value >= 0 && tenSang) {
        const t = uTen.uTn.value += dt; tenSang.visible = true;
        uTen.uCo.value = 2 * TAN * tl * Math.max(4, cam.d - uTen.uTam.value.z) * tenRong;
        // cây lùi vào tối để tên nổi lên, tên tan thì sáng lại cho pháo hoa
        if (!tenXong && t > TEN_TAN) { tenXong = true; moMuc = 1; }
        if (t > TEN_TAN + 2.2) { uTen.uTn.value = -1; tenSang.visible = false; }
      }
      if (!itChuyenDong) {
        if (canh === 'cay' && bangT < 0 && xeT < 0 && (bangKe -= dt) < 0) { bangKe = 13 + Math.random() * 9; thaSaoBang(W * (0.15 + Math.random() * 0.3), H * (0.08 + Math.random() * 0.1)); }
        if (bangT >= 0) {
          bangT += dt; const k = bangT / 1.05;
          bang.visible = true; bang.position.copy(bangTu).addScaledVector(bangHuong, k * bang.scale.x * 1.7);
          bang.material.uniforms.uA.value = Math.sin(kep(k, 0, 1) * Math.PI) * 1.5;
          if (k >= 1) { bangT = -1; bang.visible = false; }
        }
      }

      veCanh(dt);
      if (khiVe) khiVe();
    }

    doiCo();
    Object.assign(cam, dich);
    addEventListener('resize', doiCo);
    document.addEventListener('visibilitychange', () => {
      chay = !document.hidden;
      if (chay) { truoc = performance.now(); requestAnimationFrame(khungHinh); }
    });
    // vật liệu có sẵn của three phải tự đổi sang sRGB, vì cảnh được vẽ ra ảnh trung gian trước
    scene.traverse((o) => {
      const m = o.material; if (!m || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) return;
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = mix(pow(max(gl_FragColor.rgb, vec3(0.)), vec3(.41666)) * 1.055 - .055, gl_FragColor.rgb * 12.92, vec3(lessThanEqual(gl_FragColor.rgb, vec3(.0031308))));'); };
    });
    renderer.compile(scene, camera);
    requestAnimationFrame(khungHinh);

    const v3 = new THREE.Vector3(); let tenDoc = tl < 0.8;
    return {
      set khiVe(f) { khiVe = f; },
      set khiRung(f) { khiRung = f; },
      lucPhao: CHUM.map((c) => c[2]),
      datTen(chu) { dungTen(chu); if (tenSang) renderer.compile(scene, camera); },
      vetTay(x, y) {
        if (itChuyenDong) return;
        for (let k = 0; k < 2; k++) {
          v3.set((x + (Math.random() - 0.5) * 14) / W * 2 - 1, 1 - (y + (Math.random() - 0.5) * 14) / H * 2, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(5).add(camera.position);
          vtP.set([v3.x, v3.y, v3.z], vtI * 3); vtA.set([tg, Math.random(), Math.random()], vtI * 3); vtI = (vtI + 1) % SO_VET;
        }
        vetTay.geometry.attributes.position.array.set(vtP); vetTay.geometry.attributes.aS.array.set(vtA);
        vetTay.geometry.attributes.position.needsUpdate = vetTay.geometry.attributes.aS.needsUpdate = true;
      },
      // chạm vào chỗ không phải quả châu: trả về tên thứ vừa chạm trúng
      cham(x, y) {
        for (let i = 0; i < 2; i++) {
          const b = banTuyet[i], o = b.ngoai.position; if (!b.ngoai.visible || itChuyenDong) continue;
          v3.set(o.x, 0.36 * b.to, o.z); const p = chieu(v3), r = Math.max(24, 0.36 * b.to * U.uPx.value / tiLe / camera.position.distanceTo(v3));
          if (Math.hypot(x - p.x, y - p.y) > r) continue;
          if (b.nhay === null) { b.nhay = 0; if (banTuyet[1 - i].nhay === null) banTuyet[1 - i].nhay = -0.32; }
          return 'tuyet' + i;
        }
        if (!itChuyenDong) {
          const p = chieu(trang.position), r = Math.max(30, 1.1 * U.uPx.value / tiLe / 45);
          if (Math.hypot(x - p.x, y - p.y) < r) return thaXe() ? 'xe' : '';
        }
        if (!itChuyenDong && bangT < 0 && y < H * 0.5) { thaSaoBang(x, y); return 'sao'; }
        return '';
      },
      // chụp riêng một tấm hình cây thông để in lên vé
      chup(w, h) {
        const mo = U.uMo.value, cu = tl, anh = document.createElement('canvas'); anh.width = w; anh.height = h;
        renderer.setPixelRatio(1); renderer.setSize(w, h, false); if (phatQuang) phatQuang.datCo(w, h);
        tl = w / h; camera.aspect = tl; camera.updateProjectionMatrix(); U.uPx.value = h / (2 * TAN); U.uMo.value = 1; nen.material.uniforms.uTl.value = tl;
        const an = [phao, vetTay, xe, buiXe, hop].map((o) => [o, o.visible]); an.forEach(([o]) => { o.visible = o === hop; });
        chaus.forEach((c) => { c.mat.uniforms.uHien.value = c.mocMat.opacity = c.hien; });
        camera.position.set(0, 2.4, khoangVua(8.1, 4.6)); camera.lookAt(0, 2.72, 0); camera.updateMatrixWorld();
        capNhatCanh(); veCanh(0); anh.getContext('2d').drawImage(canvas, 0, 0);
        an.forEach(([o, v]) => { o.visible = v; });
        chaus.forEach((c) => { c.mat.uniforms.uHien.value = c.mocMat.opacity = c.hien * chauMo; });
        tl = cu; U.uMo.value = mo; doiCo(); datMay(); capNhatCanh(); veCanh(0);
        return anh;
      },
      viTriDom() { return chieu(CHO_DOM); },
      viTriChau(i) { chaus[i].g.getWorldPosition(v3); return { ...chieu(v3), truoc: chaus[i].truoc }; },
      viTriHop() { v3.set(0, 0.42, QUA_Z); return chieu(v3); },
      thapSang() {
        canh = 'thap'; yawV = 0;
        dom.position.copy(CHO_DOM);
        return new Promise((xong) => { bd = { t: 0, xong }; });
      },
      hienHop() { hopTT = 'hien'; hopT = 0; },
      keoBatDau() { keo = true; yawV = 0; },
      keoDi(dx, dy, dt) {
        yaw += dx * 0.0085; nghieng = kep(nghieng + dy * 0.008, -0.9, 1.6);
        yawV = yawV * 0.6 + (dx * 0.0085 / Math.max(dt, 0.008)) * 0.4;
      },
      keoXong(dungYen) { keo = false; yawV = dungYen ? 0 : kep(yawV, -5, 5); },
      toiChau(i) {
        const p = chaus[i].g.position, muc = Math.atan2(-p.x, p.z);
        yawDich = yaw + Math.atan2(Math.sin(muc - yaw), Math.cos(muc - yaw)); yawV0.y = yawV;
        chon = i; canh = 'chau'; camThoiGian = 0.62;
      },
      roiChau() { if (chon >= 0) chaus[chon].daMo = true; chon = -1; yawDich = null; canh = 'cay'; camThoiGian = 0.62; },
      goiHop() { canh = 'qua'; hopTT = 'rung'; hopT = 0; camThoiGian = 0.8; },
      moHop() { hopTT = 'mo'; hopT = 0; canh = 'ket'; camThoiGian = 0.95;
        if ((tl < 0.8) !== tenDoc) { tenDoc = tl < 0.8; dungTen(tenChu); }      // máy vừa xoay ngang/dọc
        const tre = tenSang ? (itChuyenDong ? 2.6 : TEN_TAN - 0.1) : 0;
        if (tenSang) { uTen.uTn.value = 0; tenXong = false; moMuc = 0.26; }
        uPh.uTre.value = tre; if (!itChuyenDong) phaoT = 0;
        return tre;                                                             // số giây chờ trước khi pháo nổ
      },
      lamDiu(bat) { tenXong = true; moMuc = bat ? 0.4 : 1; },
      xeTuanLoc: thaXe,           // trả về số giây bay, 0 nếu đang bay dở
      // hai bạn người tuyết nhảy mừng, có trà sữa thì ly trà sữa rơi xuống trước
      vuiMung(coTra) {
        if (coTra) traT = -0.35;
        if (!itChuyenDong) banTuyet.forEach((b, i) => { b.nhay = -(coTra ? 0.8 : 0.1) - i * 0.3; b.con = 1; });
      },
      banPhao() { uPh.uTre.value = 0; if (!itChuyenDong) phaoT = 0; },
      datLai() {
        canh = 'cho'; bd = null; saoLuc = -1; phaoT = -1; phao.visible = false; moMuc = 1; hopTT = 'an'; chon = -1; yawDich = null; yaw = 0; yawV = 0; nghieng = 0; nhipRung = -1; bangT = -1; bang.visible = false; bangKe = 9;
        uTen.uTn.value = -1; tenXong = true; if (tenSang) tenSang.visible = false; banTuyet.forEach((b) => { b.nhay = null; b.con = 0; });
        traT = null; tra.visible = bongTra.visible = false; xeT = -1; xe.visible = buiXe.visible = false; gioV = 0; U.uBao.value = 0; chauMo = 1;
        U.uP.value = -0.3; U.uSang.value = 0; U.uSong.value = -1; U.uLoe.value = 0; U.uMo.value = 1; dom.visible = true;
        hop.scale.setScalar(0.001); hop.rotation.z = 0; hop.position.y = 0; nap.position.set(0, 0.52, 0); nap.rotation.z = 0;
        hopQuang.material.uniforms.uA.value = 0; hopTrong.material.uniforms.uA.value = 0;
        chaus.forEach((c) => { c.daMo = false; c.sang = 1; c.soi = 0; });
        gocMay(); Object.assign(cam, dich); for (const k in camV) camV[k] = 0;
      },
    };
  };
})();
