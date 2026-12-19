// Hélice de la portada (Three.js): cada tramo es un exón real; los que la isoforma no usa salen hacia un lado.
import * as THREE from "./vendor/three.module.min.js";

export function createHelix(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0xffffff, 0);
  canvas.style.touchAction = "pan-y";

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.z = 40;
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x999999);
  const plane = new THREE.PlaneGeometry(1, 1);
  function panel(x, y, z, w, h, power) {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power) });
    const light = new THREE.Mesh(plane, material);
    light.position.set(x, y, z);
    light.scale.set(w, h, 1);
    light.lookAt(0, 0, 0);
    studio.add(light);
  }
  panel(-4, 3, 3, 3, 8, 5);
  panel(4, 1, -2, 2, 9, 7);
  panel(1, 5, 2, 5, 2, 3);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.04).texture;
  pmrem.dispose();
  plane.dispose();
  studio.children.forEach(p => p.material.dispose());
  const key = new THREE.DirectionalLight(0xfff9ed, 1.65);
  key.position.set(-4, 6, 5);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xe1efe9, 0.65));

  const axis = new THREE.Group();
  axis.rotation.z = -Math.PI / 9;
  scene.add(axis);
  const count = 110, pitch = 0.18, radius = 1.35, twist = Math.PI / 14;
  const steps = 5;
  const bead = new THREE.SphereGeometry(0.125, 12, 10);
  const rod = new THREE.CylinderGeometry(0.036, 0.036, radius * 2, 12);
  const green = new THREE.Color(0x0b5d43), mint = new THREE.Color(0x43b97f);
  const gold = new THREE.Color(0xc9962e), pale = new THREE.Color(0xdde9e2);
  const matrix = new THREE.Matrix4();
  function batch(geometry, capacity, opacity) {
    const material = new THREE.MeshPhysicalMaterial({
      roughness: 0.28, metalness: 0.16, clearcoat: 0.75, clearcoatRoughness: 0.2,
      transparent: opacity < 1, opacity, depthWrite: opacity === 1
    });
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    axis.add(mesh);
    return mesh;
  }

  let parts = [], iso = 0, elapsed = 1.2;
  let width = 1, height = 1, visible = false, frame = 0, last = 0;
  let angle = 0, velocity = 0, pointer = null, previousX = 0, previousTime = 0;
  let leanX = 0, leanY = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function request() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function setGene(segments, colors) {
    if (colors) { green.set(colors.a); mint.set(colors.b); gold.set(colors.diff); }
    for (const p of parts) {
      for (const mesh of [p.strands, p.rungs]) {
        axis.remove(mesh);
        mesh.material.dispose();
        mesh.dispose();
      }
    }
    // Reparto proporcional con un mínimo de dos y ajuste por restos mayores.
    const weights = segments.map(s => Math.sqrt(s.bp));
    let lo = 0, hi = count / (Math.max(...weights) || 1);
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2;
      if (weights.reduce((sum, w) => sum + Math.max(2, w * mid), 0) > count) hi = mid;
      else lo = mid;
    }
    const quotas = weights.map(w => Math.max(2, w * lo));
    const sizes = quotas.map(Math.floor);
    let left = count - sizes.reduce((a, b) => a + b, 0);
    while (left-- > 0) {
      const rest = quotas.map((q, i) => q - sizes[i]);
      sizes[rest.indexOf(Math.max(...rest))]++;
    }
    parts = segments.map(({ a, b }, i) => ({
      a, b, n: sizes[i], offset: 0, away: 0,
      strands: batch(bead, sizes[i] * steps * 2, 0.35),
      rungs: batch(rod, sizes[i], 0.35)
    }));
    layout(true);
  }

  function layout(instant) {
    let used = 0;
    for (const p of parts) {
      p.included = iso ? p.b : p.a;
      if (p.included) used += p.n;
    }
    let main = -used / 2, side = -(count - used) / 2;
    for (const p of parts) {
      p.start = p.offset;
      p.from = p.away;
      p.target = p.included ? main : side;
      if (p.included) main += p.n;
      else side += p.n;
    }
    elapsed = instant || motion.matches ? 1.2 : 0;
    request();
  }

  function updatePart(p, t) {
    p.offset = p.start + (p.target - p.start) * t;
    p.away = p.from + ((p.included ? 0 : 1) - p.from) * t;
    const scale = 1 - 0.38 * p.away;
    const shift = -3.35 * p.away;
    const { strands, rungs } = p;
    const variable = p.a !== p.b;
    strands.count = rungs.count = 0;
    for (let i = 0; i < p.n * steps; i++) {
      const u = p.offset + (i + 0.5) / steps;
      const theta = angle + twist * u;
      const x = Math.cos(theta) * radius * scale;
      const z = Math.sin(theta) * radius * scale;
      const y = u * pitch * scale;
      matrix.makeScale(scale, scale, scale);
      matrix.setPosition(shift + x, y, z);
      strands.setColorAt(strands.count, variable ? gold : green);
      strands.setMatrixAt(strands.count++, matrix);
      matrix.setPosition(shift - x, y, -z);
      strands.setColorAt(strands.count, variable ? gold : mint);
      strands.setMatrixAt(strands.count++, matrix);
      if (i % steps === 2) {
        matrix.makeRotationY(-theta);
        matrix.multiply(turn);
        matrix.scale(size.setScalar(scale));
        matrix.setPosition(shift, y, 0);
        rungs.setMatrixAt(rungs.count++, matrix);
      }
    }
    strands.instanceColor.needsUpdate = true;
    finish(strands, p.away);
    finish(rungs, p.away);
  }
  const turn = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  const size = new THREE.Vector3();
  function finish(mesh, away) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.material.opacity = 1 - 0.65 * away;
    mesh.material.transparent = away > 0;
    mesh.material.depthWrite = away === 0;
    if (mesh.geometry === rod) mesh.material.color.copy(pale);
  }

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!motion.matches) {
      if (pointer === null) angle += (0.19 + velocity) * dt;
      velocity *= Math.exp(-3.4 * dt);
      const k = 1 - Math.exp(-6 * dt);
      axis.rotation.x += (leanY - axis.rotation.x) * k;
      axis.rotation.y += (leanX - axis.rotation.y) * k;
      request();
    } else {
      axis.rotation.x = axis.rotation.y = velocity = 0;
    }
    elapsed = motion.matches ? 1.2 : Math.min(1.2, elapsed + dt);
    const f = elapsed / 1.2;
    const t = f * f * (3 - 2 * f);
    let extent = 0, left = 0, right = 0;
    for (const p of parts) {
      updatePart(p, t);
      const end = Math.max(Math.abs(p.offset), Math.abs(p.offset + p.n));
      extent = Math.max(extent, end * pitch * (1 - 0.38 * p.away));
      const scale = 1 - 0.38 * p.away;
      const center = -3.15 * p.away;
      left = Math.min(left, center + scale * (p.offset * pitch * 0.342 - 1.48));
      right = Math.max(right, center + scale * ((p.offset + p.n) * pitch * 0.342 + 1.48));
    }
    const half = Math.max((extent * 0.94 + 0.65) / 0.9, (right - left) * 0.52 * height / width, 6);
    camera.position.x = (left + right) / 2;
    camera.zoom = 1 / half;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width || 1;
    height = entry.contentRect.height || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(width, height, false);
    camera.left = -(camera.right = width / height);
    request();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    request();
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => { last = 0; request(); });
  motion.addEventListener("change", request);
  canvas.addEventListener("pointerdown", e => {
    if (motion.matches || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    previousX = e.clientX;
    previousTime = e.timeStamp;
    velocity = 0;
  });
  canvas.addEventListener("pointermove", e => {
    if (motion.matches) return;
    leanX = (e.offsetX / width - 0.5) * 0.24;
    leanY = (e.offsetY / height - 0.5) * 0.18;
    if (pointer !== e.pointerId) return;
    const delta = (e.clientX - previousX) * 0.012;
    angle += delta;
    velocity = THREE.MathUtils.clamp(delta * 1000 / Math.max(8, e.timeStamp - previousTime), -8, 8);
    previousX = e.clientX;
    previousTime = e.timeStamp;
  });
  canvas.addEventListener("lostpointercapture", () => { pointer = null; });
  canvas.addEventListener("pointerleave", () => { leanX = leanY = 0; });
  return { setGene, setIso(i) { if (iso !== i) { iso = i; layout(false); } } };
}

