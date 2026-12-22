import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SpotLight,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three';
import { Cloth, type Ellipsoid, type Pose, type Vec } from './cloth';
import type { CloakColor, MaskColor } from './looks';
import { createMaskMaterial, createVelvet } from './materials';

const GROUND = '#0b0a0a';
const AMBER = '#ff8a2a';
const NECK_Y = 1.5;

const body: Ellipsoid[] = [
  { center: [0, 1.37, -0.01], radius: [0.225, 0.115, 0.13] },
  { center: [0, 1.12, 0], radius: [0.24, 0.36, 0.165] },
  { center: [0, 0.7, 0], radius: [0.23, 0.62, 0.21] },
  // Ширше донизу, щоб плащ розходився, а не висів стовпом.
  { center: [0, 0.1, 0], radius: [0.36, 0.7, 0.3] },
];
const head: Ellipsoid[] = [{ center: [0, 1.705, -0.02], radius: [0.128, 0.19, 0.15] }];

/** Точка на лінії шиї. Кут 0 дивиться на глядача. */
const neck = (angle: number, grow = 1): Vec => [Math.sin(angle) * 0.125 * grow, NECK_Y, Math.cos(angle) * 0.105 * grow];

function createCloak() {
  const columns = 118;
  const rows = 46;
  const inner = 0.17;
  const length = 1.36;
  const fan = 4.7;
  const gap = 0.24;
  return new Cloth({
    columns,
    rows,
    body,
    bendStiffness: 0.3,
    puff: (u, v) => 0.17 * Math.min(1, v * 5) * (0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 15 + Math.sin(u * 17) * 1.4)),
    // Викрійка плаща це частина кільця, тому донизу тканини стає більше й вона лягає складками.
    pattern: (u, v) => {
      const radius = inner + v * length;
      return [Math.cos(u * fan) * radius, Math.sin(u * fan) * radius];
    },
    start: (u, v) => {
      const angle = gap + u * (Math.PI * 2 - gap * 2);
      const [x, y, z] = neck(angle);
      const spread = 1 + v * 3.4 + Math.sin(u * 47) * 0.12 * v;
      return [x * spread, y - v * length * 0.86, z * spread];
    },
    isPinned: (_, row) => row === 0,
  });
}

/** Край каптура навколо обличчя тримає форму, решта тканини вільно спадає назад. */
function hoodRim(u: number): Vec {
  const angle = (160 - u * 320) * (Math.PI / 180);
  const top = (1 + Math.cos(angle)) / 2;
  return [Math.sin(angle) * 0.142, 1.7 + Math.cos(angle) * 0.225, 0.1 + top * 0.05 + Math.sin(u * 40) * 0.003];
}

function createHood() {
  const columns = 50;
  const rows = 20;
  const seams: [number, number][] = [];
  for (let column = 0; column < columns / 2; column += 1) {
    seams.push([(rows - 1) * columns + column, (rows - 1) * columns + columns - 1 - column]);
  }
  return new Cloth({
    columns,
    rows,
    seams,
    body: [...head, ...body],
    bendStiffness: 0.5,
    // Ззаду викрійка вужча, інакше на потилиці збирається зайва тканина.
    pattern: (u, v) => [(u - 0.5) * (1.06 - 0.34 * v * v), v * 0.36],
    start: (u, v) => {
      const rim = hoodRim(u);
      if (v === 0) return rim;
      const side = u < 0.5 ? 1 : -1;
      const [x, y, z] = neck(0.42 + v * (Math.PI - 0.42));
      const free = Math.sin(u * Math.PI) ** 0.4;
      return [
        side * x * (1 - free) + rim[0] * (1 - v * 0.3) * free,
        y * (1 - free) + (rim[1] + 0.02) * free,
        z * (1 - free) + (rim[2] - v * 0.36) * free,
      ];
    },
    isPinned: (column, row) => row === 0 || column === 0 || column === columns - 1,
  });
}

/** Пласку сітку вигинаємо за формою обличчя: чоло, перенісся, ніс. */
function createMaskGeometry() {
  const geometry = new PlaneGeometry(2, 2, 72, 48);
  const position = geometry.attributes.position!;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const curve = Math.sqrt(1 - (x * 0.86) ** 2) * 0.092;
    const nose = Math.exp(-((x / 0.15) ** 2)) * Math.exp(-(((y + 0.62) / 0.55) ** 2)) * 0.034;
    const brow = Math.exp(-(((Math.abs(x) - 0.42) / 0.3) ** 2)) * Math.exp(-(((y - 0.5) / 0.3) ** 2)) * 0.008;
    const cheek = Math.exp(-(((Math.abs(x) - 0.5) / 0.25) ** 2)) * Math.exp(-(((y + 0.45) / 0.3) ** 2)) * 0.008;
    position.setXYZ(index, x * 0.112, y * 0.07, curve + nose + brow + cheek);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function gradientTexture(draw: (context: CanvasRenderingContext2D) => void) {
  const element = document.createElement('canvas');
  element.width = 128;
  element.height = 128;
  draw(element.getContext('2d')!);
  return new CanvasTexture(element);
}

/** Темна зала з тонкими лініями світла. */
function createRoom() {
  const room = new Group();
  const glow = gradientTexture((context) => {
    // Світло згасає і вбік від лінії, і на її кінцях.
    const image = context.createImageData(128, 128);
    for (let y = 0; y < 128; y += 1) {
      for (let x = 0; x < 128; x += 1) {
        const across = 1 - Math.abs(y - 63.5) / 63.5;
        const along = Math.min(1, (63.5 - Math.abs(x - 63.5)) / 22);
        const shade = 255 * across ** 2.6 * along;
        image.data.set([shade, shade, shade, 255], (y * 128 + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
  });
  const strip = (from: Vec, to: Vec, color: string, power: number, halo = 0.5) => {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const length = a.distanceTo(b);
    const line = new Group();
    line.position.copy(a).lerp(b, 0.5);
    line.lookAt(b);
    line.add(
      new Mesh(new BoxGeometry(0.022, 0.022, length), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) })),
    );
    for (const turn of [0, Math.PI / 2]) {
      const plane = new Mesh(
        new PlaneGeometry(length, halo),
        new MeshBasicMaterial({
          color,
          map: glow,
          transparent: true,
          opacity: 0.3 * power,
          blending: AdditiveBlending,
          depthWrite: false,
          side: DoubleSide,
        }),
      );
      plane.rotation.set(turn, Math.PI / 2, 0, 'YXZ');
      line.add(plane);
    }
    room.add(line);
  };
  const white = '#fff1e0';
  for (const side of [-1, 1]) {
    strip([side * 2.1, 3.3, 1], [side * 2.1, 3.3, -8], white, 1.1);
    strip([side * 3.9, 2.7, 0], [side * 3.9, 2.7, -8], white, 0.6);
    strip([side * 3.9, 0.02, 0], [side * 3.9, 0.02, -8], AMBER, 1, 0.9);
    strip([side * 3.2, 0.02, -8], [side * 3.2, 3.4, -8], AMBER, 1.1, 0.8);
  }
  for (const [y, z] of [
    [3.05, -3],
    [2.75, -5.5],
  ] as const) {
    strip([-1.5, y, z], [1.5, y, z], white, 0.8);
  }
  strip([-3.2, 0.02, -8], [3.2, 0.02, -8], AMBER, 1.1, 1);
  strip([-3.9, 1.35, -1.5], [-3.9, 1.35, -6], AMBER, 1.2, 1);
  strip([-3.9, 0.75, -2], [-3.9, 0.75, -6], AMBER, 0.8, 0.8);
  return room;
}

/** Промінь прожектора: конус, прозоріший до країв і донизу. */
function createBeam() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormal2; varying vec3 vView;
      void main() {
        vUv = uv; vNormal2 = normalize(normalMatrix * normal);
        vec4 p = modelViewMatrix * vec4(position, 1.0); vView = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vNormal2; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(vNormal2, vView)), 2.4);
        float fade = pow(vUv.y, 1.7) * smoothstep(1.0, 0.9, vUv.y);
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.78) * edge * fade * 0.17, 1.0);
      }`,
  });
  const beam = new Mesh(new CylinderGeometry(0.14, 1.05, 3.9, 64, 1, true), material);
  beam.position.y = 1.95;
  return beam;
}

export type Showroom = {
  setLook: (cloak: CloakColor, mask: MaskColor) => void;
  /** 0 на початку сторінки, 1 після прокручування сцени. */
  setProgress: (progress: number) => void;
  dispose: () => void;
};

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (value: number) => value * value * (3 - 2 * value);

export function createShowroom(canvas: HTMLCanvasElement, isStill: boolean): Showroom {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  scene.background = new Color(GROUND);
  scene.fog = new Fog(GROUND, 6, 14);
  const camera = new PerspectiveCamera(30, 1, 0.1, 30);

  const room = createRoom();
  scene.add(room);
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(scene, 0.01, 0.1, 30, { position: new Vector3(0, 1.4, 1.5) });
  scene.environment = environment.texture;
  pmrem.dispose();

  const key = new SpotLight('#fff0dc', 95, 9, 0.36, 0.7, 1.7);
  key.position.set(0.7, 4.3, 2.3);
  key.target.position.set(0, 0.7, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 5;
  key.shadow.camera.near = 1;
  const amberRim = new SpotLight(AMBER, 90, 9, 0.6, 0.8, 1.6);
  amberRim.position.set(-2.6, 1.9, -1.6);
  amberRim.target.position.set(0, 1, 0);
  const coldRim = new SpotLight('#ffe9d2', 46, 9, 0.6, 0.8, 1.6);
  coldRim.position.set(2.5, 2.8, -1.8);
  coldRim.target.position.set(0, 1.1, 0);
  const front = new DirectionalLight('#ffd9b8', 0.35);
  front.position.set(-1.5, 1.4, 4);
  scene.add(key, key.target, amberRim, amberRim.target, coldRim, coldRim.target, front, new HemisphereLight('#3a2c24', '#0b0a0a', 1));

  const floor = new Mesh(
    new CircleGeometry(12, 64),
    new MeshStandardMaterial({ color: '#171412', roughness: 0.55, metalness: 0.1, transparent: true, opacity: 0.9, envMapIntensity: 0.3 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Плащ і каптур у світових координатах: коли тіло повертається, тканина відстає за інерцією.
  const cloak = createCloak();
  const hood = createHood();
  const cloakVelvet = createVelvet(true);
  const hoodVelvet = createVelvet(false);
  const garment = new Group();
  for (const [cloth, velvet] of [
    [cloak, cloakVelvet],
    [hood, hoodVelvet],
  ] as const) {
    for (const material of [velvet.outside, velvet.lining]) {
      const mesh = new Mesh(cloth.geometry, material);
      mesh.frustumCulled = false;
      mesh.castShadow = material === velvet.outside;
      mesh.receiveShadow = true;
      garment.add(mesh);
    }
  }

  const wearer = new Group();
  const mask = createMaskMaterial();
  const maskMesh = new Mesh(createMaskGeometry(), mask.material);
  maskMesh.scale.setScalar(1.05);
  maskMesh.position.set(0, 1.7, 0.044);
  maskMesh.rotation.x = -0.04;
  maskMesh.castShadow = true;
  const shade = new Mesh(new SphereGeometry(1, 32, 24), new MeshBasicMaterial({ color: '#050404' }));
  shade.scale.set(0.105, 0.17, 0.11);
  shade.position.set(0, 1.69, -0.02);
  const gold = new MeshStandardMaterial({ color: '#d8942c', metalness: 1, roughness: 0.3 });
  const braidPath = Array.from({ length: 40 }, (_, index) => new Vector3(...neck(0.1 + (index / 39) * (Math.PI * 2 - 0.2), 1.04)));
  // Комір закриває шов між плащем і каптуром.
  const collarPath = braidPath.map((point) => point.clone().multiply(new Vector3(1.01, 1, 1.01)));
  const collar = new Mesh(new TubeGeometry(new CatmullRomCurve3(collarPath), 120, 0.027, 14), hoodVelvet.outside);
  const braid = new Mesh(new TubeGeometry(new CatmullRomCurve3(braidPath), 120, 0.012, 10), gold);
  braid.scale.set(1.26, 1, 1.28);
  const clasp = new Mesh(new SphereGeometry(0.024, 24, 16), gold);
  clasp.scale.z = 0.55;
  clasp.position.set(0, NECK_Y - 0.004, 0.14);
  const gem = new Mesh(new SphereGeometry(0.013, 20, 14), new MeshStandardMaterial({ color: '#7a0f20', roughness: 0.08, metalness: 0.2 }));
  gem.position.set(0, NECK_Y - 0.004, 0.152);
  wearer.add(maskMesh, shade, collar, braid, clasp, gem);
  garment.add(wearer);
  scene.add(garment);

  // Відбиття в підлозі: ті самі речі догори дриґом під напівпрозорою підлогою.
  const reflection = garment.clone();
  reflection.scale.y = -1;
  reflection.traverse((item) => {
    item.castShadow = false;
    item.receiveShadow = false;
  });
  const roomReflection = room.clone();
  roomReflection.scale.y = -1;
  scene.add(reflection, roomReflection);
  const reflectedWearer = reflection.children.at(-1)!;

  scene.add(createBeam());
  const dustPositions = new Float32Array(260 * 3).map((_, index) =>
    index % 3 === 1 ? Math.random() * 3.6 : (Math.random() - 0.5) * 3.4,
  );
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute('position', new BufferAttribute(dustPositions, 3));
  const dot = gradientTexture((context) => {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(1, '#000');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  });
  const dust = new Points(
    dustGeometry,
    new PointsMaterial({ color: '#ffd9ae', map: dot, size: 0.016, transparent: true, opacity: 0.5, depthWrite: false, blending: AdditiveBlending }),
  );
  scene.add(dust);

  // Рух
  const pose: Pose = { angle: -0.35, lift: 0 };
  const pointer = { x: 0, y: 0, worldX: 0, worldY: 1, pushX: 0, pushY: 0 };
  let progress = 0;
  let shown = 0;
  let drag = 0;
  let spin = 0;
  let time = 0;

  let backX = 0;
  let backZ = 0;
  const wind = (x: number, y: number, z: number, out: Vec) => {
    const hang = Math.max(0, NECK_Y - y);
    const gust = Math.sin(time * 0.9 + y * 2.2 + x * 1.6) + 0.6 * Math.sin(time * 1.7 - z * 3 + y);
    // Постійний протяг відкриває поли плаща, а пориви не дають тканині завмерти.
    out[0] = (backX * 1.6 + gust * 0.8) * hang;
    out[1] = 0;
    out[2] = (Math.cos(time * 0.7 + x * 2.4) * 0.6 + backZ * 1.6) * hang;
    // Курсор це порив вітру: штовхає тканину поруч із собою в бік свого руху.
    const dx = x - pointer.worldX;
    const dy = y - pointer.worldY;
    const near = Math.exp(-(dx * dx + dy * dy) / 0.09) * (z > -0.1 ? 1 : 0.3);
    out[0] += pointer.pushX * near;
    out[1] += pointer.pushY * near;
    out[2] -= Math.hypot(pointer.pushX, pointer.pushY) * near * 0.45;
  };

  const simulate = () => {
    time += 1 / 60;
    shown += (progress - shown) * 0.07;
    drag += spin;
    spin *= 0.94;
    const target = -0.35 + shown * (Math.PI * 2 + 0.7) + pointer.x * 0.3 + Math.sin(time * 0.35) * 0.12 + drag;
    pose.angle += (target - pose.angle) * 0.045;
    pose.lift = 0.05 + Math.sin(time * 0.8) * 0.018;
    backX = -Math.sin(pose.angle - 0.35);
    backZ = -Math.cos(pose.angle - 0.35);
    cloak.step(pose, wind);
    hood.step(pose, wind);
    pointer.pushX *= 0.9;
    pointer.pushY *= 0.9;
    for (let index = 1; index < dustPositions.length; index += 3) {
      dustPositions[index] = (dustPositions[index]! + 0.0007 + (index % 7) * 0.00012) % 3.6;
    }
  };

  let width = 0;
  let height = 0;
  const draw = () => {
    cloak.updateGeometry();
    hood.updateGeometry();
    for (const group of [wearer, reflectedWearer]) {
      group.rotation.y = pose.angle;
      group.position.y = pose.lift;
    }
    dustGeometry.attributes.position!.needsUpdate = true;

    const amount = smooth(shown);
    // Така сама умова, як у варіанта wide у styles.css.
    const isWide = width >= 640 && width >= height;
    const distance = isWide ? mix(4.35, 3.7, amount) : mix(6.3, 5.7, amount);
    camera.position.set(pointer.x * 0.14, 1.28 + pointer.y * 0.06, distance);
    camera.lookAt(0, 0.98, 0);
    // Зсуваємо кадр, щоб костюм стояв поруч із текстом, а не під ним.
    const shiftX = isWide ? mix(-0.2, 0.2, amount) : 0;
    const shiftY = isWide ? 0 : mix(0.13, 0.17, amount);
    camera.setViewOffset(width, height, width * shiftX, height * shiftY, width, height);
    renderer.render(scene, camera);
  };

  let ratio = Math.min(window.devicePixelRatio, 1.75);
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (isStill) draw();
  };

  const onPointerMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / box.height) * 2;
    const point = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position);
    point.multiplyScalar((0.2 - camera.position.z) / point.z).add(camera.position);
    const limit = (value: number) => Math.max(-45, Math.min(45, value));
    pointer.pushX = limit(pointer.pushX + (point.x - pointer.worldX) * 130);
    pointer.pushY = limit(pointer.pushY + (point.y - pointer.worldY) * 90);
    pointer.worldX = point.x;
    pointer.worldY = point.y;
    pointer.x = x;
    pointer.y = y;
    if (event.buttons === 1 && event.pointerType === 'mouse') spin += event.movementX * 0.0009;
  };

  // Тканина спершу має лягти складками, тому перші секунди рахуємо до показу.
  for (let index = 0; index < 170; index += 1) simulate();

  let frame = 0;
  let last = 0;
  let debt = 0;
  let slow = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const elapsed = Math.min(now - last, 100);
    last = now;
    debt = Math.min(debt + elapsed, 34);
    let steps = 0;
    while (debt >= 16 && steps < 2) {
      simulate();
      debt -= 1000 / 60;
      steps += 1;
    }
    if (steps === 0) return;
    draw();
    // Слабка відеокарта: зменшуємо роздільність, а не плавність.
    slow = elapsed > 26 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio * 0.8);
      slow = 0;
      resize();
    }
  };
  const start = () => {
    if (frame || isStill) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const sizeWatcher = new ResizeObserver(resize);
  sizeWatcher.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()));
  visibility.observe(canvas);
  if (!isStill) window.addEventListener('pointermove', onPointerMove, { passive: true });
  resize();

  return {
    setLook: (cloakColor, maskColor) => {
      cloakVelvet.paint(cloakColor);
      hoodVelvet.paint(cloakColor);
      mask.paint(maskColor);
      // Зміна кольору це теж рух: плащ злегка обертається.
      if (frame) spin += 0.035;
      if (isStill) draw();
    },
    setProgress: (value) => {
      progress = value;
      if (isStill) {
        shown = value;
        pose.angle = -0.35;
        draw();
      }
    },
    dispose: () => {
      stop();
      sizeWatcher.disconnect();
      visibility.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      scene.traverse((item) => {
        if (!(item instanceof Mesh || item instanceof Points)) return;
        (item.geometry as BufferGeometry).dispose();
        const material = item.material as Material & Record<string, unknown>;
        for (const value of Object.values(material)) {
          if (value && typeof value === 'object' && 'isTexture' in value) (value as Texture).dispose();
        }
        material.dispose();
      });
      environment.dispose();
      renderer.dispose();
    },
  };
}
