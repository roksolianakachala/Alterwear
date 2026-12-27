/** Місце, де полотнище перехоплює шнур: частка висоти екрана. Те саме число в стилях drape. */
const TIE = 46;
const STRIPS = 96;
const LEVELS = 14;

/**
 * Освітленість тканини поперек полотнища, від 0 до 1. Складки різної ширини, з вузькими темними западинами.
 * phase зсуває їх: між двома малюнками плавно переходимо, і здається, що складки ворушаться.
 */
function lightAt(u: number, phase: number) {
  const across = 8.5 * u + 0.35 * Math.sin(9 * u + phase) + phase * 0.16;
  const fold = Math.abs(Math.sin(Math.PI * across)) ** 0.75;
  const ripple = 0.5 + 0.5 * Math.sin(2 * Math.PI * (across * 2.3 + 0.2));
  return Math.min(1, Math.max(0, fold * 0.82 + ripple * 0.22 - 0.06));
}

/** Лінія складки від карниза до шнура. u: 0 зовнішній край, 1 внутрішній. */
const upper = (u: number) => [100 * u, 0, 90 * u, 19, 66 * u, 35, 45 * u, TIE + 1] as const;
/** Лінія складки від шнура до підлоги. */
const lower = (u: number) => [45 * u, TIE, 47 * u, 60, 55 * u, 76, 66 * u, 100] as const;

/** Внутрішні складки коротші, тому край тканини йде сходинками. */
const HEM = `polygon(-10% 0, 110% 0, ${[5, 4, 3, 2, 1, 0]
  .flatMap((step) => [
    `${step === 5 ? 110 : (step + 1) * 11}% ${99.3 - step * 1.8}%`,
    `${step === 0 ? -10 : step * 11}% ${100 - step * 1.8}%`,
  ])
  .join(', ')})`;

/** Полотнище з тонких смужок. Смужки одного відтінку складаємо в один контур, щоб сторінка лишалася легкою. */
function weave(line: (u: number) => readonly number[], phase: number) {
  const paths = Array.from({ length: LEVELS }, () => '');
  for (let i = 0; i < STRIPS; i++) {
    const level = Math.round(lightAt((i + 0.5) / STRIPS, phase) * (LEVELS - 1));
    const [ax, ay, bx, by, cx, cy, dx, dy] = line(i / STRIPS).map((value) => value.toFixed(2));
    // Невеликий напуск ховає шви між сусідніми смужками.
    const [ex, ey, fx, fy, gx, gy, hx] = line(Math.min(1, (i + 1.5) / STRIPS)).map((value) => value.toFixed(2));
    paths[level] += `M${ax} ${ay}C${bx} ${by} ${cx} ${cy} ${dx} ${dy}L${hx} ${dy}C${gx} ${gy} ${fx} ${fy} ${ex} ${ey}Z`;
  }
  return paths.map((d, level) => {
    const light = level / (LEVELS - 1);
    const fill =
      light < 0.55
        ? `color-mix(in oklab, var(--cloth) ${Math.round((light / 0.55) * 100)}%, var(--deep))`
        : `color-mix(in oklab, var(--sheen) ${Math.round(((light - 0.55) / 0.45) * 100)}%, var(--cloth))`;
    return d && <path key={level} d={d} style={{ fill }} />;
  });
}

/** Тінь там, де тканину стягнуто, і під карнизом. Лежить точно по контуру полотнища. */
const Shade = ({ line, id }: { line: (u: number) => readonly number[]; id: 'upper' | 'lower' }) => {
  const [ax, ay, bx, by, cx, cy, dx, dy] = line(1);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      <linearGradient id={`drape-${id}`} x2="0" y2="1">
        <stop offset="0" stopOpacity={id === 'upper' ? 0.45 : 0.55} />
        <stop offset="0.25" stopOpacity="0" />
        <stop offset="0.7" stopOpacity="0" />
        <stop offset="1" stopOpacity={id === 'upper' ? 0.5 : 0.35} />
      </linearGradient>
      <path d={`M0 ${ay}H${ax}C${bx} ${by} ${cx} ${cy} ${dx} ${dy}H0Z`} fill={`url(#drape-${id})`} />
    </svg>
  );
};

const Cloth = ({ layers }: { layers: ReturnType<typeof weave>[] }) =>
  layers.map((paths, index) => (
    <svg key={index} viewBox="0 0 100 100" preserveAspectRatio="none" className={index > 0 ? 'drape-ripple' : undefined}>
      {paths}
    </svg>
  ));

const UPPER = [weave(upper, 0), weave(upper, 1.6)];
const LOWER = [weave(lower, 0), weave(lower, 1.6)];

const Rope = ({ d }: { d: string }) => (
  <>
    <path d={d} stroke="#5f3a0c" strokeWidth="11" />
    <path d={d} stroke="#d9a344" strokeWidth="8.5" />
    <path d={d} stroke="#fbe3a0" strokeWidth="8.5" strokeDasharray="2 5" strokeLinecap="butt" opacity="0.75" />
  </>
);

/** Кінець шнура з китицею. */
const Tassel = ({ length }: { length: number }) => (
  <svg viewBox={`0 0 40 ${length + 74}`} fill="none" strokeLinecap="round">
    <Rope d={`M20 4C16 ${length * 0.4} 24 ${length * 0.7} 20 ${length}`} />
    <path
      d={`M13 ${length + 14}C10 ${length + 34} 6 ${length + 52} 5 ${length + 70}Q20 ${length + 77} 35 ${length + 70}C34 ${length + 52} 30 ${length + 34} 27 ${length + 14}Z`}
      fill="#b87a22"
    />
    {[-12, -8, -4, 0, 4, 8, 12].map((x) => (
      <path
        key={x}
        d={`M${20 + x * 0.45} ${length + 16}Q${20 + x * 0.8} ${length + 42} ${20 + x} ${length + 71}`}
        stroke={x % 8 === 0 ? '#f7d88a' : '#7c4c12'}
        strokeWidth="1.6"
      />
    ))}
    <circle cx="20" cy={length + 6} r="9.5" fill="#d9a344" stroke="#5f3a0c" />
    <ellipse cx="17" cy={length + 3} rx="3.5" ry="2.5" fill="#fdeebb" />
    <path d={`M12 ${length + 16}H28`} stroke="#fbe3a0" strokeWidth="4" />
  </svg>
);

const Drapes = () =>
  (['left', 'right'] as const).map((side) => (
    <div key={side} data-side={side} className="drape">
      <div className="drape-cloth">
        <div className="drape-skirt" style={{ clipPath: HEM }}>
          <Cloth layers={LOWER} />
          <Shade line={lower} id="lower" />
        </div>
        <Cloth layers={UPPER} />
        <Shade line={upper} id="upper" />
        <div className="drape-cord">
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" fill="none" className="drape-rope">
            {['M-4 6C30 24 70 30 101 20', 'M-4 12C30 32 72 38 101 26'].map((d) => (
              <g key={d}>
                <path d={d} stroke="#5f3a0c" className="drape-strand-edge" vectorEffect="non-scaling-stroke" />
                <path d={d} stroke="#d9a344" vectorEffect="non-scaling-stroke" />
                <path d={d} stroke="#fbe3a0" strokeDasharray="2 5" opacity="0.75" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          <div className="drape-tassel">
            <Tassel length={70} />
          </div>
          <div className="drape-tassel">
            <Tassel length={44} />
          </div>
          <span className="drape-knot" />
        </div>
      </div>
    </div>
  ));

/** Театральні штори в порожніх полях обабіч сторінки, підв'язані шнуром із китицями. Лише на широкому екрані. */
export const SideCurtains = () => (
  <div aria-hidden="true" className="max-[86rem]:hidden print:hidden">
    <Drapes />
    <div className="drape-valance fixed inset-x-0 top-0 z-21" />
  </div>
);

/**
 * Телефон, планшет і малий ноутбук: полів немає, тому штори маленькі, висять під шапкою і їдуть разом зі сторінкою.
 * На головній вони лежать поверх сцени й місця не займають.
 */
export const StageCurtains = ({ isHome }: { isHome: boolean }) => (
  <div aria-hidden="true" className={`stage-curtains print:hidden ${isHome ? 'z-10 h-0' : ''}`}>
    <div className="drape-valance absolute inset-x-0 top-0" />
    <Drapes />
    {!isHome && (
      <p className="font-display text-2xl leading-none text-balance text-muted sm:text-3xl">Одяг для вашого другого «я»</p>
    )}
  </div>
);
