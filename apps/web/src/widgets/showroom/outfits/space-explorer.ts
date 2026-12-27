import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  SRGBColorSpace,
} from 'three';
import type { Vec } from '../cloth';
import { button } from '../garments';
import { createMannequin, givenPose, sleeve } from '../mannequin';
import { canvas } from '../materials';
import { tagged, type Outfit } from '../outfit';
import { cord, ring, solid, surface } from '../shapes';
import { jacketArm, shell } from '../tailoring';

const TURN = Math.PI * 2;

/** Скафандр надутий, тому обхвати більші за тіло. */
const suit = shell([
  [0.83, 0.05, 0.05, 0],
  [0.86, 0.15, 0.13, 0],
  [0.92, 0.214, 0.178, 0],
  [1.02, 0.205, 0.17, 0],
  [1.1, 0.196, 0.162, 0],
  [1.22, 0.216, 0.174, 0],
  [1.33, 0.226, 0.168, -0.004],
  [1.41, 0.196, 0.146, -0.006],
  [1.46, 0.138, 0.126, -0.004],
  [1.49, 0.118, 0.118, 0],
]);
const HEAD: Vec = [0, 1.672, 0.012];
const HEAD_RADIUS = 0.168;

/** Нашивка з кольоровим тлом. */
function patch(draw: (context: CanvasRenderingContext2D) => void, width = 256, height = 256) {
  const context = canvas(width, height);
  draw(context);
  const map = new CanvasTexture(context.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.8, envMapIntensity: 0.6, alphaTest: 0.5, transparent: false });
}
const flag = () =>
  patch(
    (context) => {
      context.fillStyle = '#0057b7';
      context.fillRect(0, 0, 256, 80);
      context.fillStyle = '#ffd700';
      context.fillRect(0, 80, 256, 80);
    },
    256,
    160,
  );
const mission = () =>
  patch((context) => {
    context.fillStyle = '#111a3a';
    context.beginPath();
    context.arc(128, 128, 126, 0, TURN);
    context.fill();
    context.strokeStyle = '#ff9440';
    context.lineWidth = 12;
    context.beginPath();
    context.arc(128, 128, 116, 0, TURN);
    context.stroke();
    context.fillStyle = '#f5efe6';
    for (let index = 0; index < 16; index += 1) {
      context.beginPath();
      context.arc(40 + ((index * 71) % 176), 40 + ((index * 47) % 176), 2 + (index % 3), 0, TURN);
      context.fill();
    }
    context.fillStyle = '#ff9440';
    context.beginPath();
    context.arc(128, 150, 44, 0, TURN);
    context.fill();
    context.strokeStyle = '#f5efe6';
    context.lineWidth = 9;
    context.beginPath();
    context.ellipse(128, 150, 82, 20, -0.35, 0, TURN);
    context.stroke();
  });

function createHelmet(white: MeshPhysicalMaterial, metal: MeshStandardMaterial) {
  const helmet = new Group();
  /** Точка на кулі: кут навколо осі та кут від маківки. */
  const ball = (angle: number, tilt: number, radius = HEAD_RADIUS): Vec => [
    HEAD[0] + Math.sin(angle) * Math.sin(tilt) * radius,
    HEAD[1] + Math.cos(tilt) * radius,
    HEAD[2] + Math.cos(angle) * Math.sin(tilt) * radius,
  ];
  // Виріз для скла це овал на передньому боці кулі.
  const hole = canvas(1024, 512);
  hole.fillStyle = '#fff';
  hole.fillRect(0, 0, 1024, 512);
  hole.fillStyle = '#000';
  hole.beginPath();
  hole.ellipse(512, 290, 184, 128, 0, 0, TURN);
  hole.fill();
  const outer = white.clone();
  outer.alphaMap = new CanvasTexture(hole.canvas);
  outer.alphaTest = 0.5;
  outer.side = DoubleSide;
  outer.roughness = 0.28;
  outer.clearcoat = 0.7;
  const LOW = 2.55;
  helmet.add(
    solid(
      surface(120, 80, (u, v) => ball(u * TURN - Math.PI, v * LOW)),
      outer,
    ),
  );
  const rim = ring(90, (turn): Vec =>
    ball(((184 * Math.sin(turn)) / 1024) * TURN, ((290 - 128 * Math.cos(turn)) / 512) * LOW, HEAD_RADIUS + 0.001),
  );
  helmet.add(cord(rim, 0.0075, metal, true));
  const glass = new MeshPhysicalMaterial({
    color: '#ffb765',
    metalness: 0.4,
    roughness: 0.04,
    transparent: true,
    opacity: 0.2,
    clearcoat: 1,
    envMapIntensity: 3,
    depthWrite: false,
  });
  const pane = solid(
    surface(60, 40, (u, v) => ball((u - 0.5) * 2.3, (0.62 + v * 1.62) * 1, HEAD_RADIUS - 0.006)),
    glass,
  );
  pane.castShadow = false;
  helmet.add(pane);
  // Відкинутий угору золотий світлофільтр.
  const filter = new MeshPhysicalMaterial({
    color: '#e08a24',
    metalness: 0.55,
    roughness: 0.22,
    envMapIntensity: 2.6,
    side: DoubleSide,
  });
  helmet.add(
    solid(
      surface(70, 24, (u, v) => ball((u - 0.5) * 2.5, 0.5 + v * 0.52, HEAD_RADIUS + 0.011)),
      filter,
    ),
  );
  for (const side of [1, -1]) {
    const pod = solid(new CylinderGeometry(0.036, 0.042, 0.026, 40), white);
    pod.position.set(side * (HEAD_RADIUS + 0.004), HEAD[1] - 0.004, HEAD[2]);
    pod.rotation.z = -side * (Math.PI / 2);
    const cap = solid(new CylinderGeometry(0.018, 0.018, 0.012, 32), metal);
    cap.position.set(side * (HEAD_RADIUS + 0.021), HEAD[1] - 0.004, HEAD[2]);
    cap.rotation.z = Math.PI / 2;
    helmet.add(pod, cap);
  }
  const lamp = solid(
    new SphereGeometry(0.014, 24, 16),
    new MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffd9a0', emissiveIntensity: 1.6 }),
  );
  lamp.position.set(...ball(0.9, 0.72, HEAD_RADIUS + 0.012));
  helmet.add(lamp);
  return helmet;
}

export function createSpaceExplorer(): Outfit<Record<string, string>> {
  const wearer = createMannequin();
  const white = new MeshPhysicalMaterial({
    color: '#cfcac0',
    roughness: 0.62,
    sheen: 0.3,
    clearcoat: 0.08,
    envMapIntensity: 0.7,
    side: DoubleSide,
  });
  const grey = new MeshPhysicalMaterial({ color: '#4a4b50', roughness: 0.7, envMapIntensity: 0.7, side: DoubleSide });
  const orange = new MeshPhysicalMaterial({ color: '#c4500f', roughness: 0.55, envMapIntensity: 0.8, side: DoubleSide });
  const metal = new MeshStandardMaterial({ color: '#b9bdc4', metalness: 1, roughness: 0.28, envMapIntensity: 1.5 });
  const rubber = new MeshPhysicalMaterial({ color: '#17171a', roughness: 0.6, clearcoat: 0.2, envMapIntensity: 0.7 });
  /** Поперечні валики на згинах. */
  const ribs = (at: number, middle: number, wide: number, size: number) =>
    size * Math.abs(Math.sin((at - middle) * 95)) * Math.exp(-(((at - middle) / wide) ** 2));

  wearer.add(
    solid(
      surface(150, 120, (u, v) => {
        const angle = u * TURN;
        const y = 1.49 - v * 0.65;
        const crumple = 0.0028 * Math.sin(angle * 5 + y * 30) + 0.0022 * Math.sin(angle * 9 - y * 44);
        return suit(angle, y, crumple + ribs(y, 1.08, 0.045, 0.011));
      }),
      white,
    ),
  );
  // Блискавка та шви.
  wearer.add(
    cord(
      Array.from({ length: 12 }, (_, index) => suit(0, 1.42 - index * 0.045, 0.005)),
      0.0035,
      grey,
    ),
  );
  for (const [y, size, material] of [
    [1.492, 0.0145, metal],
    [1.508, 0.0085, orange],
    [0.985, 0.0085, metal],
  ] as const) {
    wearer.add(
      cord(
        ring(72, (angle) => (y > 1.4 ? [Math.sin(angle) * 0.124, y, Math.cos(angle) * 0.124 + 0.004] : suit(angle, y, 0.004))),
        size,
        material,
        true,
      ),
    );
  }

  for (const side of [1, -1]) {
    const arm = jacketArm(side);
    const tube = (v: number) => 0.078 * Math.min(1, 0.66 + v * 2.6) ** 0.7 - 0.021 * v;
    wearer.add(
      solid(
        sleeve(
          side,
          0,
          0.98,
          (angle, v) => tube(v) + ribs(v, 0.55, 0.11, 0.011) + 0.002 * Math.sin(angle * 4 + v * 30),
          arm,
          110,
        ),
        white,
      ),
      solid(
        sleeve(side, 0.27, 0.32, (_, v) => tube(0.32) + 0.0055 + 0.002 * Math.sin(v * Math.PI), arm),
        orange,
      ),
      solid(
        sleeve(side, 0.95, 1, (_, v) => 0.056 + 0.007 * Math.sin(v * Math.PI), arm),
        metal,
      ),
    );
    // Рукавиця з товстими пальцями.
    const glove = new Group();
    const palm = solid(new SphereGeometry(1, 28, 20), white);
    palm.scale.set(0.03, 0.056, 0.046);
    glove.add(palm);
    for (let finger = 0; finger < 4; finger += 1) {
      const z = 0.03 - finger * 0.02;
      glove.add(
        cord(
          [
            [0, -0.03, z],
            [-side * 0.006, -0.07, z * 1.04],
            [-side * 0.02, -0.098 + Math.abs(finger - 1.4) * 0.006, z],
          ],
          0.0125,
          finger % 2 ? white : white,
        ),
      );
      glove.add(button([-side * 0.02, -0.099 + Math.abs(finger - 1.4) * 0.006, z], 0.0128, grey, 1));
    }
    glove.add(
      cord(
        [
          [0, 0.0, 0.036],
          [-side * 0.008, -0.03, 0.058],
          [-side * 0.016, -0.056, 0.058],
        ],
        0.0125,
        white,
      ),
      button([-side * 0.017, -0.058, 0.058], 0.0128, grey, 1),
    );
    glove.position.set(side * 0.29, 0.885, 0.078);
    glove.rotation.set(-0.3, 0, side * 0.08);
    if (givenPose()?.isRaised && side < 0) {
      glove.position.set(-0.418, 1.15, 0.225);
      glove.rotation.set(-1.2, 0, 0);
    }
    wearer.add(glove);

    wearer.add(
      solid(
        surface(80, 110, (u, v) => {
          const angle = u * TURN;
          const y = 0.95 - v * 0.77;
          const wide = 0.084 + 0.03 * (1 - v) ** 1.3 + ribs(y, 0.52, 0.06, 0.011) + ribs(y, 0.24, 0.03, 0.008);
          const crumple = 0.0025 * Math.sin(angle * 4 + y * 26);
          return [side * (0.098 + 0.02 * v) + Math.sin(angle) * (wide + crumple), y, Math.cos(angle) * (wide * 1.08 + crumple)];
        }),
        white,
      ),
      solid(
        surface(80, 8, (u, v) => {
          const angle = u * TURN;
          const reach = 0.108 + 0.002 * Math.sin(v * Math.PI);
          return [side * 0.105 + Math.sin(angle) * reach, 0.72 - v * 0.035, Math.cos(angle) * reach * 1.08];
        }),
        orange,
      ),
    );
    // Черевик із товстою підошвою.
    const boot = new Group();
    const shape = (u: number, v: number, wide: number, height: number, floor: number): Vec => {
      const angle = u * TURN;
      const along = Math.cos(v * Math.PI);
      const cap = Math.max(0, 1 - Math.abs(along) ** 4) ** 0.5;
      const up = Math.cos(angle);
      return [Math.sin(angle) * wide * cap, floor + (up > 0 ? up * height * cap : 0.012 * up * cap), 0.045 - along * 0.165];
    };
    boot.add(
      solid(
        surface(56, 60, (u, v) => {
          const instep = 0.055 + 0.06 / (1 + Math.exp((-Math.cos(v * Math.PI) + 0.02) * -6));
          return shape(u, v, 0.066, 0.17 - instep, 0.042);
        }),
        white,
      ),
      solid(
        surface(56, 60, (u, v) => {
          const [x, , z] = shape(u, v, 0.072, 0, 0);
          return [x, 0.026 + 0.02 * Math.cos(u * TURN), z * 1.02];
        }),
        grey,
      ),
      solid(
        surface(64, 24, (u, v) => {
          const angle = u * TURN;
          const reach = 0.088 + 0.006 * Math.sin(v * Math.PI * 3);
          return [Math.sin(angle) * reach, 0.225 - v * 0.14, Math.cos(angle) * reach * 1.05];
        }),
        white,
      ),
      cord(
        ring(48, (angle): Vec => [Math.sin(angle) * 0.0915, 0.222, Math.cos(angle) * 0.096]),
        0.0068,
        metal,
        true,
      ),
    );
    boot.position.set(side * 0.118, 0, 0.0);
    boot.rotation.y = side * 0.12;
    wearer.add(boot);
  }

  // Нагрудний блок керування.
  const [, , front] = suit(0, 1.24, 0.03);
  const panel = new Group();
  const box = solid(new BoxGeometry(0.2, 0.135, 0.056), white);
  const face = solid(new BoxGeometry(0.182, 0.117, 0.006), grey);
  face.position.z = 0.029;
  panel.add(box, face);
  const screen = solid(
    new BoxGeometry(0.07, 0.04, 0.004),
    new MeshStandardMaterial({ color: '#10231f', emissive: '#2fd6a0', emissiveIntensity: 0.22, roughness: 0.3 }),
  );
  screen.position.set(-0.044, 0.028, 0.034);
  panel.add(screen);
  for (const [x, y, size, material] of [
    [0.03, 0.03, 0.0125, metal],
    [0.066, 0.03, 0.0125, metal],
    [-0.07, -0.026, 0.0085, orange],
    [-0.044, -0.026, 0.0085, white],
    [-0.018, -0.026, 0.0085, white],
  ] as const) {
    const knob = solid(new CylinderGeometry(size, size * 1.12, 0.014, 28), material);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(x, y, 0.037);
    panel.add(knob);
  }
  for (const x of [0.026, 0.066]) {
    const socket = solid(new CylinderGeometry(0.0155, 0.0155, 0.02, 32), x > 0.05 ? orange : metal);
    socket.rotation.x = Math.PI / 2;
    socket.position.set(x, -0.028, 0.04);
    panel.add(socket);
  }
  panel.position.set(0, 1.235, front);
  panel.rotation.x = -0.04;
  wearer.add(panel);
  // Шланги від блока до ранця.
  for (const [x, side, low] of [
    [0.026, -1, 1.13],
    [0.066, 1, 1.15],
  ] as const) {
    wearer.add(
      cord(
        [
          [x, 1.206, front + 0.045],
          [x + side * 0.05, low, front + 0.055],
          [side * 0.19, low - 0.01, 0.13],
          [side * 0.245, low + 0.03, 0.0],
          [side * 0.19, low + 0.08, -0.16],
        ],
        0.0125,
        rubber,
      ),
    );
  }
  const pack = new Group();
  for (const [width, height, depth, y, z] of [
    [0.34, 0.42, 0.12, 1.25, -0.235],
    [0.29, 0.34, 0.03, 1.25, -0.305],
    [0.2, 0.05, 0.1, 1.475, -0.225],
  ] as const) {
    const part = solid(new BoxGeometry(width, height, depth, 1, 1, 1), white);
    part.position.set(0, y, z);
    pack.add(part);
  }
  for (const x of [-0.08, 0.08]) {
    const tank = solid(new CylinderGeometry(0.047, 0.047, 0.3, 40), metal);
    tank.position.set(x, 1.25, -0.335);
    pack.add(tank);
    for (const y of [1.4, 1.1]) {
      const end = solid(new SphereGeometry(0.047, 32, 20), metal);
      end.position.set(x, y, -0.335);
      end.scale.y = 0.55;
      pack.add(end);
    }
  }
  wearer.add(pack);
  for (const side of [1, -1]) {
    wearer.add(
      cord(
        [
          suit(side * 0.75, 1.13, 0.01),
          suit(side * 0.7, 1.28, 0.012),
          suit(side * 0.85, 1.42, 0.012),
          [side * 0.13, 1.465, -0.1],
          [side * 0.13, 1.44, -0.19],
        ],
        0.0105,
        grey,
      ),
    );
  }

  // Нашивки: прапор на грудях і емблема місії.
  wearer.add(
    solid(
      surface(16, 10, (u, v) => suit(0.4 + u * 0.3, 1.39 - v * 0.036, 0.0075)),
      flag(),
    ),
  );
  wearer.add(
    solid(
      surface(20, 20, (u, v) => suit(-0.62 + u * 0.33, 1.4 - v * 0.066, 0.0075)),
      mission(),
    ),
  );

  wearer.add(tagged('head', createHelmet(white, metal)));
  return { fabrics: [], wearer, paint: () => {} };
}
