/* Puts the finished pictures on screen. It uses the phone's graphics chip directly (WebGL): every
   picture is handed to the chip once at load, and each frame is one short list of rectangles.
   Where WebGL is missing it falls back to ordinary canvas drawing. */
window.Painter = function (canvas) {
  'use strict';
  const opts = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !/[?&]gl/.test(location.search) };   // no graphics chip: canvas drawing is quicker
  // After losing the chip twice in a minute, stop asking for it
  let lost = 0; try { lost = +sessionStorage.getItem('ink-lost') || 0; } catch (e) {}
  const tired = lost < 0 && Date.now() + lost < 60000;
  const gl = tired || /[?&]2d/.test(location.search) ? null : canvas.getContext('webgl', opts);
  let S = 1, X = 0, Y = 0;

  if (!gl) {
    const c = canvas.getContext('2d', { alpha: false });
    return {
      kind: '2d', smooth: false,
      texture: src => ({ src, w: src.width, h: src.height }), slowTexture: async src => ({ src, w: src.width, h: src.height, own: true }),
      free(o) { if (o.own && o.src.close) o.src.close(); }, begin() {}, end() {},
      view(s, x, y) { S = s; c.setTransform(s, 0, 0, s, x, y); },
      draw(t, sx, sy, sw, sh, x, y, w, h, alpha, flip, glow) {
        if (glow) return;
        if (alpha !== undefined) c.globalAlpha = alpha;
        if (flip) { c.save(); c.translate(2 * x + w, 0); c.scale(-1, 1); }
        c.drawImage(t.src, sx, sy, sw, sh, x, y, w, h);
        if (flip) c.restore();
        c.globalAlpha = 1;
      }
    };
  }

  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 p;attribute vec3 t;uniform vec2 r;varying vec3 v;void main(){v=t;gl_Position=vec4(p.x*r.x-1.,1.-p.y*r.y,0.,1.);}'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, 'precision highp float;uniform sampler2D s;varying vec3 v;void main(){vec4 c=texture2D(s,v.xy);gl_FragColor=v.z>1.5?vec4(.49,.918,.949,1.)*c.a:c*v.z;}'));
  gl.linkProgram(prog); gl.useProgram(prog);
  const MAX = 400, data = new Float32Array(MAX * 20), index = new Uint16Array(MAX * 6), runs = [];
  for (let i = 0; i < MAX; i++) index.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p'), t = gl.getAttribLocation(prog, 't'), r = gl.getUniformLocation(prog, 'r');
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(t); gl.vertexAttribPointer(t, 3, gl.FLOAT, false, 20, 8);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // If the phone takes the graphics chip away while the page sleeps, start afresh
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault();
    try { sessionStorage.setItem('ink-lost', Date.now() - lost < 60000 ? -Date.now() : Date.now()); } catch (x) {}
    setTimeout(() => location.reload(), 50); });

  let n = 0, run = null;
  return {
    kind: 'webgl', smooth: true,
    texture(src) {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      return { tex, w: src.width, h: src.height };
    },
    /* Hand over a big picture a slice at a time, one slice to a frame, so a level can load during play */
    async slowTexture(src, rest) {
      if (!window.createImageBitmap || !src.close) return this.texture(src);
      const w = src.width, h = src.height, tex = gl.createTexture(), ROWS = 256; gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (let y = 0; y < h; y += ROWS) {
        const part = await createImageBitmap(src, 0, y, w, Math.min(ROWS, h - y));
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, part); part.close();
        await rest();
      }
      src.close(); return { tex, w, h };
    },
    free(o) { gl.deleteTexture(o.tex); },
    begin() { n = 0; runs.length = 0; run = null; },
    view(s, x, y) { S = s; X = x; Y = y; },
    draw(o, sx, sy, sw, sh, x, y, w, h, alpha, flip, glow) {     // glow: the picture's shape in the rim colour
      if (n === MAX) return;
      const a = glow ? 2 : alpha === undefined ? 1 : alpha, x0 = x * S + X, y0 = y * S + Y, x1 = x0 + w * S, y1 = y0 + h * S;
      if (x1 < 0 || y1 < 0 || x0 > canvas.width || y0 > canvas.height) return;
      let u0 = sx / o.w, u1 = (sx + sw) / o.w; const v0 = sy / o.h, v1 = (sy + sh) / o.h;
      if (flip) { const u = u0; u0 = u1; u1 = u; }
      const i = n * 20;
      data[i] = x0; data[i + 1] = y0; data[i + 2] = u0; data[i + 3] = v0; data[i + 4] = a;
      data[i + 5] = x1; data[i + 6] = y0; data[i + 7] = u1; data[i + 8] = v0; data[i + 9] = a;
      data[i + 10] = x0; data[i + 11] = y1; data[i + 12] = u0; data[i + 13] = v1; data[i + 14] = a;
      data[i + 15] = x1; data[i + 16] = y1; data[i + 17] = u1; data[i + 18] = v1; data[i + 19] = a;
      if (!run || run.tex !== o.tex) runs.push(run = { tex: o.tex, from: n, count: 0 });
      run.count++; n++;
    },
    end() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(r, 2 / canvas.width, 2 / canvas.height);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 20));
      for (const q of runs) { gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.drawElements(gl.TRIANGLES, q.count * 6, gl.UNSIGNED_SHORT, q.from * 12); }
    }
  };
};
