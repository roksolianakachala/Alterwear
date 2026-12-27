import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import type { Audience } from '@alterwear/shared';
import type { Theme } from '@/shared/lib/theme';
import { CHILD_HEIGHT, shapeAsChild } from './child-figure';
import type { Pose, Vec } from './cloth';
import type { Outfit } from './outfit';
import { createBeam, createScenery, gradientTexture, SCENERY } from './scenery';

const NECK_Y = 1.5;
const SETTLE_STEPS = 130;
const MAX_TURN = 0.055;

export type Stage<Look> = {
  /** Перевдягає манекен. Старий костюм видно, доки тканина нового вляжеться. */
  wear: (outfit: Outfit<Look>, figure?: Audience) => void;
  setLook: (look: Look) => void;
  /** Темна тема це вечірня сцена, світла це денна гримерка. */
  setTheme: (theme: Theme) => void;
  /** 0 на початку сторінки, 1 після прокручування сцени. */
  setProgress: (progress: number) => void;
  /** Повертає костюм на кут у радіанах. */
  turn: (angle: number) => void;
  /** 0 показує весь костюм, 1 підводить камеру впритул до тканини. */
  setZoom: (zoom: number) => void;
  dispose: () => void;
};

/** Розвішує костюм: тканину, речі на тілі та відбиття в підлозі. */
function hang<Look>(outfit: Outfit<Look>, figure: Audience) {
  const garment = new Group();
  for (const { cloth, materials } of outfit.fabrics) {
    for (const material of materials) {
      const mesh = new Mesh(cloth.geometry, material);
      mesh.frustumCulled = false;
      mesh.castShadow = material.side !== BackSide;
      mesh.receiveShadow = true;
      garment.add(mesh);
    }
  }
  garment.add(outfit.wearer);
  // Відбиття в підлозі: ті самі речі догори дриґом під напівпрозорою підлогою.
  const reflection = garment.clone();
  reflection.scale.y = -1;
  reflection.traverse((item) => {
    item.castShadow = false;
    item.receiveShadow = false;
  });
  if (figure === 'child') shapeAsChild(garment, reflection);
  return { outfit, figure, garment, reflection, wearers: [outfit.wearer, reflection.children.at(-1)!] };
}

function release(root: Object3D) {
  root.traverse((item) => {
    if (!(item instanceof Mesh || item instanceof Points)) return;
    (item.geometry as BufferGeometry).dispose();
    const material = item.material as Material & Record<string, unknown>;
    for (const value of Object.values(material)) {
      if (value && typeof value === 'object' && 'isTexture' in value) (value as Texture).dispose();
    }
    material.dispose();
  });
}

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (value: number) => value * value * (3 - 2 * value);

type StageOptions = {
  isStill: boolean;
  theme: Theme;
  /** page: сцена за текстом, костюм повертає прокручування. viewer: костюм посередині, його крутять рукою. */
  view: 'page' | 'viewer';
  /** Чия фігура на сцені. */
  figure?: Audience;
  /** Як костюм стоїть до глядача, у радіанах. */
  angle?: number;
  /** Перший кадр намальовано, можна прибрати знімок. */
  onReady?: () => void;
};

export function createStage<Look>(
  canvas: HTMLCanvasElement,
  first: Outfit<Look>,
  { isStill, view, figure = 'adult', theme: firstTheme, angle = -0.35, onReady = () => {} }: StageOptions,
): Stage<Look> {
  const isViewer = view === 'viewer';
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Перевірка помилок шейдерів зупиняє сторінку, поки відеокарта їх збирає.
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 30);

  const key = new SpotLight('#fff', 1, 9, 0.36, 0.7, 1.7);
  key.position.set(0.7, 4.3, 2.3);
  key.target.position.set(0, 0.7, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 5;
  key.shadow.camera.near = 1;
  const leftRim = new SpotLight('#fff', 1, 9, 0.6, 0.8, 1.6);
  leftRim.position.set(-2.6, 1.9, -1.6);
  leftRim.target.position.set(0, 1, 0);
  const rightRim = new SpotLight('#fff', 1, 9, 0.6, 0.8, 1.6);
  rightRim.position.set(2.5, 2.8, -1.8);
  rightRim.target.position.set(0, 1.1, 0);
  const front = new DirectionalLight('#fff', 1);
  front.position.set(-1.5, 1.4, 4);
  const sky = new HemisphereLight('#fff', '#fff', 1);
  scene.add(key, key.target, leftRim, leftRim.target, rightRim, rightRim.target, front, sky);

  const floorMaterial = new MeshStandardMaterial({ roughness: 0.55, metalness: 0.1, transparent: true, envMapIntensity: 0.3 });
  const floor = new Mesh(new CircleGeometry(12, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Камера стоїть ближче й нижче, коли на сцені дитина.
  const scaleOf = (who: Audience) => (who === 'child' ? CHILD_HEIGHT : 1);
  let tall = scaleOf(figure);
  let worn = hang(first, figure);
  scene.add(worn.garment, worn.reflection);
  const beam = createBeam();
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
    new PointsMaterial({
      color: '#ffd9ae',
      map: dot,
      size: 0.016,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  scene.add(beam, dust);

  // Обидві обстановки однаково влаштовані, тож тему можна змінити на ходу. Другу будуємо, лише коли вона знадобиться.
  const built = new Map<Theme, { set: Group; environment: WebGLRenderTarget }>();
  const build = (name: Theme) => {
    const { room, surroundings } = createScenery(name, !isViewer);
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(surroundings, 0.01, 0.1, 30, { position: new Vector3(0, 1.4, 1.5) });
    pmrem.dispose();
    const mirrored = room.clone();
    mirrored.scale.y = -1;
    const set = new Group();
    set.add(room, mirrored);
    scene.add(set);
    const made = { set, environment };
    built.set(name, made);
    return made;
  };
  let theme: Theme | undefined;
  const light = (name: Theme) => {
    theme = name;
    const { ground, fog, exposure, shine, floor: ofFloor, sky: ofSky, ...lamps } = SCENERY[name];
    const { environment } = built.get(name) ?? build(name);
    for (const [key, { set }] of built) set.visible = key === name;
    beam.visible = name === 'dark';
    dust.visible = name === 'dark';
    scene.background = new Color(ground);
    scene.fog = new Fog(ground, ...fog);
    scene.environment = environment.texture;
    scene.environmentIntensity = shine;
    renderer.toneMappingExposure = exposure;
    floorMaterial.color.set(ofFloor.color);
    floorMaterial.opacity = ofFloor.opacity;
    sky.color.set(ofSky.color);
    sky.groundColor.set(ofSky.ground);
    sky.intensity = ofSky.power;
    for (const [lamp, { color, power }] of [
      [key, lamps.key],
      [leftRim, lamps.leftRim],
      [rightRim, lamps.rightRim],
      [front, lamps.front],
    ] as const) {
      lamp.color.set(color);
      lamp.intensity = power;
    }
  };
  light(firstTheme);

  // Рух
  const pose: Pose = { angle, lift: 0 };
  const pointer = { x: 0, y: 0, worldX: 0, worldY: 1, pushX: 0, pushY: 0 };
  let progress = 0;
  let shown = 0;
  let zoom = 0;
  let shownZoom = 0;
  let drag = 0;
  let spin = 0;
  let time = 0;

  let backX = 0;
  let backZ = 0;
  let windPower = 1;
  const blow = (x: number, y: number, z: number, out: Vec) => {
    const hang = Math.max(0, NECK_Y - y) * windPower;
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

  const sway = ({ fabrics }: Outfit<Look>) => {
    for (const { cloth, wind } of fabrics) {
      windPower = wind;
      cloth.step(pose, blow);
    }
  };

  const simulate = () => {
    time += 1 / 60;
    shown += (progress - shown) * 0.07;
    shownZoom += (zoom - shownZoom) * 0.09;
    drag += spin;
    spin *= 0.94;
    const target = angle + shown * (Math.PI * 2 + 0.7) + pointer.x * 0.3 + Math.sin(time * 0.35) * 0.12 + drag;
    // Надто різкий поворот заплутав би тканину.
    pose.angle += Math.max(-MAX_TURN, Math.min(MAX_TURN, (target - pose.angle) * 0.045));
    pose.lift = 0.05 + Math.sin(time * 0.8) * 0.018;
    backX = -Math.sin(pose.angle + angle);
    backZ = -Math.cos(pose.angle + angle);
    sway(worn.outfit);
    pointer.pushX *= 0.9;
    pointer.pushY *= 0.9;
    for (let index = 1; index < dustPositions.length; index += 3) {
      dustPositions[index] = (dustPositions[index]! + 0.0007 + (index % 7) * 0.00012) % 3.6;
    }
  };

  let width = 0;
  let height = 0;
  const draw = () => {
    for (const { cloth } of worn.outfit.fabrics) cloth.updateGeometry();
    for (const group of worn.wearers) {
      group.rotation.y = pose.angle;
      group.position.y = pose.lift;
    }
    dustGeometry.attributes.position!.needsUpdate = true;

    const amount = smooth(shown);
    // Така сама умова, як у варіанта wide у styles.css.
    const isWide = width >= 640 && width >= height;
    // У картці костюм має вміститися і за висотою, і за шириною.
    const distance = isViewer
      ? Math.max(4.35, 3.05 / Math.min(1, width / height))
      : isWide
        ? mix(5, 3.9, amount)
        : mix(7.2, 6, amount);
    // Наближаємося до грудей, там найбільше деталей. Курсор трохи зсуває погляд.
    const eye = mix(1.28, 1.36, shownZoom) + pointer.y * mix(0.06, 0.02, shownZoom);
    const target = mix(0.98, 1.2 + pointer.y * 0.34, shownZoom);
    camera.position.set(pointer.x * 0.14, eye * tall, distance * mix(1, tall, 0.8) * mix(1, 0.36, shownZoom));
    camera.lookAt(0, target * tall, 0);
    // Зсуваємо кадр, щоб костюм стояв поруч із текстом, а не під ним.
    const shiftX = isViewer ? 0 : isWide ? mix(-0.2, 0.2, amount) : 0;
    // Згори лишаємо місце для шапки, щоб арка й каптур не ховалися під нею.
    const shiftY = isViewer ? 0 : isWide ? mix(-0.06, 0, amount) : mix(0.075, 0.17, amount);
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
    if (isStill && isReady) draw();
  };

  const onPointerMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / box.height) * 2;
    const point = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position);
    point.multiplyScalar((0.2 - camera.position.z) / point.z).add(camera.position);
    point.y /= tall;
    const limit = (value: number) => Math.max(-45, Math.min(45, value));
    pointer.pushX = limit(pointer.pushX + (point.x - pointer.worldX) * 130);
    pointer.pushY = limit(pointer.pushY + (point.y - pointer.worldY) * 90);
    pointer.worldX = point.x;
    pointer.worldY = point.y;
    pointer.x = x;
    pointer.y = y;
    if (event.buttons === 1 && (isViewer ? event.target === canvas : event.pointerType === 'mouse')) {
      spin += event.movementX * (isViewer ? 0.0016 : 0.0009);
    }
  };

  // Тканина спершу має лягти складками. Рахуємо це частинами, щоб сторінка не завмирала.
  let isReady = false;
  let isDisposed = false;
  const settle = async ({ fabrics }: Outfit<Look>, step: () => void, isStale: () => boolean) => {
    const pause = () => new Promise((resolve) => setTimeout(resolve));
    let started = performance.now();
    for (const { cloth } of fabrics) cloth.place(pose);
    for (let index = 0; index < SETTLE_STEPS; index += 1) {
      step();
      if (performance.now() - started < 12) continue;
      await pause();
      if (isStale()) return;
      started = performance.now();
    }
  };
  const open = async () => {
    await settle(first, simulate, () => isDisposed);
    if (isDisposed) return;
    await renderer.compileAsync(scene, camera);
    if (isDisposed) return;
    isReady = true;
    resize();
    draw();
    onReady();
    if (isVisible) start();
    if (next) void change(next);
  };

  let next: ReturnType<typeof hang<Look>> | undefined;
  const drop = ({ garment, reflection }: ReturnType<typeof hang<Look>>) => {
    scene.remove(garment, reflection);
    release(garment);
  };
  const change = async (chosen: ReturnType<typeof hang<Look>>) => {
    const isStale = () => isDisposed || next !== chosen;
    await settle(chosen.outfit, () => sway(chosen.outfit), isStale);
    if (isStale()) return;
    for (const { cloth } of chosen.outfit.fabrics) cloth.updateGeometry();
    await renderer.compileAsync(chosen.garment, camera, scene);
    if (isStale()) return;
    drop(worn);
    worn = chosen;
    next = undefined;
    tall = scaleOf(worn.figure);
    scene.add(worn.garment, worn.reflection);
    draw();
  };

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
    if (frame || isStill || !isReady) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const sizeWatcher = new ResizeObserver(resize);
  sizeWatcher.observe(canvas);
  let isVisible = false;
  const visibility = new IntersectionObserver(([entry]) => {
    isVisible = entry?.isIntersecting ?? false;
    if (isVisible) start();
    else stop();
  });
  visibility.observe(canvas);
  if (!isStill) window.addEventListener('pointermove', onPointerMove, { passive: true });
  resize();
  void open();

  return {
    wear: (outfit, nextFigure = figure) => {
      if (next) release(next.garment);
      next = hang(outfit, nextFigure);
      if (isReady) void change(next);
    },
    setLook: (look) => {
      (next ?? worn).outfit.paint(look);
      // Зміна кольору це теж рух: костюм злегка обертається.
      if (frame) spin += 0.035;
      if (isStill && isReady) draw();
    },
    setTheme: (name) => {
      if (name === theme) return;
      light(name);
      if (isReady) draw();
    },
    setProgress: (value) => {
      progress = value;
      if (isStill) {
        shown = value;
        if (isReady) draw();
      }
    },
    turn: (value) => {
      drag += value;
    },
    setZoom: (value) => {
      zoom = value;
      if (!isStill) return;
      shownZoom = value;
      if (isReady) draw();
    },
    dispose: () => {
      isDisposed = true;
      stop();
      sizeWatcher.disconnect();
      visibility.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      if (next) release(next.garment);
      release(scene);
      for (const { environment } of built.values()) environment.dispose();
      renderer.dispose();
    },
  };
}
