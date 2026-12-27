import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Fog,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { Theme } from '@/shared/lib/theme';
import type { Vec } from './cloth';

const AMBER = '#ff8a2a';

type Light = { color: string; power: number };
type Scenery = {
  ground: string;
  fog: [near: number, far: number];
  exposure: number;
  /** Наскільки сильно кімната відбивається в тканині. */
  shine: number;
  floor: { color: string; opacity: number };
  key: Light;
  leftRim: Light;
  rightRim: Light;
  front: Light;
  sky: Light & { ground: string };
};

/** Увечері костюм стоїть під софітами в темній залі, удень у світлій гримерці. */
export const SCENERY: Record<Theme, Scenery> = {
  dark: {
    ground: '#0b0a0a',
    fog: [6, 14],
    exposure: 1.1,
    shine: 1,
    floor: { color: '#171412', opacity: 0.9 },
    key: { color: '#fff0dc', power: 95 },
    leftRim: { color: AMBER, power: 90 },
    rightRim: { color: '#ffe9d2', power: 46 },
    front: { color: '#ffd9b8', power: 0.35 },
    sky: { color: '#3a2c24', ground: '#0b0a0a', power: 1 },
  },
  light: {
    ground: '#f4e4e0',
    fog: [6.8, 11],
    exposure: 1,
    shine: 0.55,
    floor: { color: '#e9d0ca', opacity: 0.93 },
    key: { color: '#fff4ea', power: 72 },
    leftRim: { color: '#fff1e6', power: 26 },
    rightRim: { color: '#ffffff', power: 20 },
    front: { color: '#fff3ea', power: 0.7 },
    sky: { color: '#fff6f1', ground: '#dcb7ae', power: 1.5 },
  },
};

export function gradientTexture(draw: (context: CanvasRenderingContext2D) => void) {
  const element = document.createElement('canvas');
  element.width = 128;
  element.height = 128;
  draw(element.getContext('2d')!);
  return new CanvasTexture(element);
}

/** Темна зала з тонкими лініями світла. */
function createEveningRoom(isPage: boolean) {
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
  // На головній ближня лампа світила б просто за словами меню.
  if (!isPage) strip([-1.5, 3.05, -3], [1.5, 3.05, -3], white, 0.8);
  strip([-1.5, 2.75, -5.5], [1.5, 2.75, -5.5], white, 0.8);
  strip([-3.2, 0.02, -8], [3.2, 0.02, -8], AMBER, 1.1, 1);
  strip([-3.9, 1.35, -1.5], [-3.9, 1.35, -6], AMBER, 1.2, 1);
  strip([-3.9, 0.75, -2], [-3.9, 0.75, -6], AMBER, 0.8, 0.8);
  return room;
}

/** Промінь прожектора: конус, прозоріший до країв і донизу. */
export function createBeam() {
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

/** Світла гримерка: арка з тонким золотим обідком і сонце з вікна на стіні. */
function createDayRoom(rise: number) {
  const room = new Group();
  const half = 1.02;
  const arch = new Shape();
  arch.moveTo(-half, 0);
  arch.lineTo(half, 0);
  arch.lineTo(half, rise);
  arch.absarc(0, rise, half, 0, Math.PI, false);
  arch.closePath();
  const wall = new Mesh(new ShapeGeometry(arch, 48), new MeshBasicMaterial({ color: '#e3bfb8', fog: false }));
  wall.position.z = -1.8;
  const line = [new Vector3(-half, 0, 0)];
  for (let step = 0; step <= 40; step += 1) {
    const angle = Math.PI * (1 - step / 40);
    line.push(new Vector3(Math.cos(angle) * half, rise + Math.sin(angle) * half, 0));
  }
  line.push(new Vector3(half, 0, 0));
  const trim = new Mesh(
    new TubeGeometry(new CatmullRomCurve3(line, false, 'catmullrom', 0.1), 160, 0.012, 8),
    new MeshStandardMaterial({ color: '#c98f3a', roughness: 0.35, metalness: 0.6 }),
  );
  trim.position.z = -1.79;
  const sun = gradientTexture((context) => {
    context.filter = 'blur(2px)';
    context.fillStyle = '#fff';
    context.transform(1, 0.34, 0, 1, 0, -8);
    for (const x of [14, 50, 86]) for (const y of [8, 48]) context.fillRect(x, y, 30, 34);
  });
  const patch = new Mesh(
    new PlaneGeometry(3, 2.2),
    new MeshBasicMaterial({ map: sun, transparent: true, opacity: 0.42, depthWrite: false, fog: false }),
  );
  patch.position.set(-0.62, 1.75, -1.77);
  room.add(wall, trim, patch);
  return room;
}

/** Вікно й біла стеля поза кадром: від них на атласі м'які відблиски. */
function createWindows() {
  const windows = new Group();
  const bright = new MeshBasicMaterial({ color: new Color('#fffaf4').multiplyScalar(3.2) });
  const left = new Mesh(new BoxGeometry(0.1, 2.6, 2.4), bright);
  left.position.set(-3.4, 1.9, 1.2);
  const top = new Mesh(new BoxGeometry(2.6, 0.1, 1.6), bright);
  top.position.set(0.6, 4, 0.8);
  windows.add(left, top);
  return windows;
}

/** room видно в кадрі, а surroundings це те, що відбивається в тканині. */
export function createScenery(theme: Theme, isPage = false) {
  const { ground, fog } = SCENERY[theme];
  const surroundings = new Scene();
  surroundings.background = new Color(ground);
  surroundings.fog = new Fog(ground, ...fog);
  const room = theme === 'dark' ? createEveningRoom(isPage) : createDayRoom(isPage ? 1.45 : 1.72);
  surroundings.add(theme === 'dark' ? room.clone() : createWindows());
  return { room, surroundings };
}
