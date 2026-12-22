import { useEffect, useState } from 'react';

/** Лише показує час. Чи діє резерв, вирішує сервер. */
export function HoldCountdown({ secondsLeft, onExpire }: { secondsLeft: number; onExpire: () => void }) {
  const [deadline] = useState(() => Date.now() + secondsLeft * 1000);
  const [left, setLeft] = useState(secondsLeft);

  useEffect(() => {
    // Рахуємо від дедлайну: у неактивній вкладці таймер спрацьовує рідше.
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const isOver = left === 0;
  useEffect(() => {
    if (isOver) onExpire();
  }, [isOver, onExpire]);

  return (
    <span className="font-display text-3xl font-semibold tabular-nums" role="timer">
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </span>
  );
}
