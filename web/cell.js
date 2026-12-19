// Célula animada con un shader de OpenGL ES (WebGL). Es una ilustración, no una simulación.
// createCell(canvas) -> { set({death, growth, energy}, "#color") }, o null si no hay WebGL.
function createCell(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
  const FRAG = `precision highp float;
  uniform vec2 res; uniform float t, death, growth, energy, dark; uniform vec3 tint;
  float smin(float a, float b, float k){ float h = clamp(.5 + .5*(b-a)/k, 0., 1.); return mix(b, a, h) - k*h*(1.-h); }
  float wob(vec3 p, float f){ return sin(p.x*f + t)*sin(p.y*f*1.1 + t*1.3)*sin(p.z*f*.9 - t*.8); }
  vec3 dir(float i){ float y = 1. - 2.*(i+.5)/7., a = i*2.4 + .15*t; float r = sqrt(max(1.-y*y, 0.)); return vec3(r*cos(a), y, r*sin(a)); }
  float sep(){ return growth*.5*(.82 + .18*sin(t*.7)); }
  float map(vec3 p){
    float r = 1. - .3*death - .16*growth, s = sep();
    float d = smin(length(p - vec3(s,0,0)) - r, length(p + vec3(s,0,0)) - r, .28);
    d += wob(p, 3.)*.035 + wob(p + 3., 7.)*.075*death;
    for (int i = 0; i < 7; i++){ float f = float(i);
      vec3 c = dir(f)*(.45 + death*(.62 + .16*sin(t*.5 + f*1.7)));
      d = smin(d, length(p - c) - .25*death*(.75 + .25*sin(f*2.3)), .12); }
    return d;
  }
  vec3 nrm(vec3 p){ vec2 e = vec2(.004, 0.); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx))); }
  float ball(vec3 o, vec3 d, vec3 c, float r){ vec3 q = o - c; float b = dot(q,d), h = b*b - dot(q,q) + r*r; return h < 0. ? -1. : -b - sqrt(h); }
  void main(){
    vec2 uv = (2.*gl_FragCoord.xy - res)/min(res.x, res.y);
    vec3 o = vec3(0., 0., 4.6), d = normalize(vec3(uv, -2.75));
    float a = .25*t, c = cos(a), s = sin(a); mat3 m = mat3(c,0,s, 0,1,0, -s,0,c);
    m = growth > .4 ? mat3(1) : m; o = m*o; d = m*d;
    float z = 2.6, near = 9.; bool hit = false;
    for (int i = 0; i < 64; i++){ float h = map(o + d*z); near = min(near, h); if (h < .004){ hit = true; break; } z += h*.8; if (z > 7.) break; }
    vec3 ill = mix(tint, vec3(.66,.36,.30), death*.75);
    // Sobre fondo blanco: halo suave del color de la célula
    vec3 col = ill; float al = exp(-near*4.)*.22*(.4 + energy)*(1. - smoothstep(.6, .98, length(uv)));
    if (hit){
      vec3 p = o + d*z, n = nrm(p); float fr = pow(clamp(1. - dot(n, -d), 0., 1.), 2.2);
      vec3 l = normalize(m*vec3(.5,.8,.7)); float spec = pow(max(dot(reflect(d, n), l), 0.), 36.);
      col = mix(mix(vec3(.975), vec3(.07,.10,.13), dark), ill, .14 + .8*fr)*(.84 + .18*max(dot(n,l),0.)); al = .94;
      float sp = sep()*smoothstep(.2, .6, growth);
      for (int k = 0; k < 2; k++){
        float sg = k == 0 ? 1. : -1.; float q = ball(o, d, vec3(sg*sp, .02, 0.) + .22*death*dir(float(k)*3.), .4 - .16*death - .07*growth);
        if (q > 0.){ vec3 nn = normalize(o + d*q - vec3(sg*sp, .02, 0.)); vec3 core = ill*.8*(.65 + .55*max(dot(nn,l),0.)); col = mix(col, core, (.82 - .35*death)*(1. - fr)*mix(.6, 1., smoothstep(.2, .6, growth))); }
      }
      for (int i = 0; i < 7; i++){ float f = float(i); vec3 g = dir(f + .5)*.62; g.x *= 1. + sp;
        vec3 v = g - o; float q = length(cross(v, d)); col = mix(col, vec3(.82,.60,.16), energy*smoothstep(.1, .05, q)*(.8 + .2*sin(t*3. + f*2.))); }
      col += spec*.5;
    }
    gl_FragColor = vec4(col, 1.)*clamp(al, 0., 1.);
  }`;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  try { gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG)); }
  catch (e) { console.error("Célula:", e.message); return null; }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
  const U = {}; ["res", "t", "death", "growth", "energy", "tint", "dark"].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const now = [0, 0, .5, .4, .8, 1]; let goal = [...now], visible = true, raf = 0, last = 0, clock = 0;
  function draw() {
    const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.res, w, h); gl.uniform1f(U.t, clock);
    gl.uniform1f(U.death, now[0]); gl.uniform1f(U.growth, now[1]); gl.uniform1f(U.energy, now[2]); gl.uniform1f(U.dark, isDark() ? 1 : 0); gl.uniform3f(U.tint, now[3], now[4], now[5]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(ms) {
    const dt = Math.min((ms - last) / 1000, .05); last = ms; clock += dt;
    const k = 1 - Math.exp(-dt * 2.2);
    for (let i = 0; i < now.length; i++) now[i] += (goal[i] - now[i]) * k;
    draw();
    raf = visible ? requestAnimationFrame(loop) : 0;
  }
  new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting && !reduce;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }).observe(canvas);
  if (reduce) new ResizeObserver(draw).observe(canvas);
  return { set(f, hex) {
    goal = [f.death, f.growth, f.energy, ...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)];
    if (reduce) { goal.forEach((v, i) => { now[i] = v; }); clock = 2; draw(); }
  } };
}
