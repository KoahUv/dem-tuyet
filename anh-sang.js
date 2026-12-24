/* Ánh sáng phát quang: vẽ cảnh ra ảnh HDR, lấy phần sáng nhất làm nhoè nhiều tầng rồi cộng lại.
   Không cần sửa file này, nội dung nằm ở config.js. */
(function () {
  'use strict';

  window.taoAnhSang = function (THREE, renderer) {
    const gl = renderer.getContext();
    if (!renderer.capabilities.isWebGL2) return null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    const mau = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    const khuRangCua = mau && mau.length && mau[0] >= 4 ? 4 : 0;

    const TANG = 5;
    const kieu = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const goc = new THREE.WebGLRenderTarget(4, 4, { ...kieu, samples: khuRangCua });
    const tang = Array.from({ length: TANG }, () => new THREE.WebGLRenderTarget(4, 4, { ...kieu, depthBuffer: false }));

    const canh = new THREE.Scene(), may = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    tam.frustumCulled = false; canh.add(tam);

    const VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
    const tao = (uniforms, fragmentShader, them) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...them });

    const thuNho = tao({ uAnh: { value: null }, uO: { value: new THREE.Vector2() }, uLoc: { value: 0 } }, `
      varying vec2 v; uniform sampler2D uAnh; uniform vec2 uO; uniform float uLoc;
      vec3 l(vec2 d){
        vec3 c = min(texture2D(uAnh, v + d * uO).rgb, vec3(6.));
        float m = max(c.r, max(c.g, c.b));
        return uLoc > .5 ? c * smoothstep(.62, 1.25, m) : c;      // chỉ giữ phần thật sự sáng
      }
      void main(){ gl_FragColor = vec4((l(vec2(0.)) * 4. + l(vec2(-1.)) + l(vec2(1.)) + l(vec2(1., -1.)) + l(vec2(-1., 1.))) / 8., 1.); }`);
    const phongTo = tao({ uAnh: { value: null }, uO: { value: new THREE.Vector2() }, uGop: { value: 1 } }, `
      varying vec2 v; uniform sampler2D uAnh; uniform vec2 uO; uniform float uGop;
      vec3 l(float x, float y){ return texture2D(uAnh, v + vec2(x, y) * uO).rgb; }
      void main(){
        vec3 c = l(-2., 0.) + l(2., 0.) + l(0., 2.) + l(0., -2.) + (l(-1., 1.) + l(1., 1.) + l(1., -1.) + l(-1., -1.)) * 2.;
        gl_FragColor = vec4(c / 12. * uGop, 1.);
      }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    const ghep = tao({ uAnh: { value: goc.texture }, uNhoe: { value: tang[0].texture }, uManh: { value: 1 } }, `
      varying vec2 v; uniform sampler2D uAnh, uNhoe; uniform float uManh;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(uAnh, v).rgb + texture2D(uNhoe, v).rgb * uManh;
        vec2 q = v - .5; c *= 1. - .34 * smoothstep(.12, .62, dot(q, q) * 1.35);       // góc ảnh tối nhẹ
        // vùng quá sáng được nén êm rồi ngả dần về trắng thay vì cháy bệt
        float m = max(max(c.r, max(c.g, c.b)), .0001), n = m < .78 ? m : .78 + .22 * (1. - exp(-(m - .78) / .30));
        c = mix(c * n / m, vec3(n), clamp((m - 1.) * .30, 0., .72));
        gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) / 200., 1.);
      }`);

    function chay(vatLieu, dich) { tam.material = vatLieu; renderer.setRenderTarget(dich); renderer.render(canh, may); }

    const DO_MANH = 0.30;
    let bat = true, manh = DO_MANH;
    return {
      get dangBat() { return bat; },
      tat(ngay) { bat = false; if (ngay) manh = 0; },
      datCo(w, h) {
        w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
        goc.setSize(w, h);
        // tầng đầu cố định theo chiều cao nên quầng sáng to như nhau trên mọi màn hình
        const tl = w / h; let c = Math.min(Math.round(h / 2), 640);
        for (const t of tang) { t.setSize(Math.max(2, Math.round(c * tl)), Math.max(2, c)); c = c >> 1; }
      },
      ve(scene, camera, dt) {
        if (!bat) manh = Math.max(0, manh - (dt || 0) * 0.5);
        if (manh <= 0) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
        const tuXoa = renderer.autoClear;
        renderer.setRenderTarget(goc); renderer.render(scene, camera);
        for (let i = 0; i < TANG; i++) {
          const tu = i ? tang[i - 1] : goc;
          thuNho.uniforms.uAnh.value = tu.texture; thuNho.uniforms.uO.value.set(0.5 / tang[i].width, 0.5 / tang[i].height); thuNho.uniforms.uLoc.value = i ? 0 : 1;
          chay(thuNho, tang[i]);
        }
        renderer.autoClear = false;
        for (let i = TANG - 1; i > 0; i--) {
          phongTo.uniforms.uAnh.value = tang[i].texture; phongTo.uniforms.uO.value.set(0.5 / tang[i].width, 0.5 / tang[i].height); phongTo.uniforms.uGop.value = 0.92;
          chay(phongTo, tang[i - 1]);
        }
        renderer.autoClear = tuXoa;
        ghep.uniforms.uManh.value = manh;
        chay(ghep, null);
      },
    };
  };
})();
