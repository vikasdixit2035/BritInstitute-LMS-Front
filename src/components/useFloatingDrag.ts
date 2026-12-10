import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';

type Point = { x: number; y: number };

type Drag = {
  id: number;
  start: Point;
  origin: Point;
  moved: boolean;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

export function useFloatingDrag<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const offset = useRef<Point>({ x: 0, y: 0 });
  const [position, setPosition] = useState<Point>({ x: 0, y: 0 });

  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const moveTo = (next: Point) => {
    const element = ref.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();

    const baseX = rect.left - offset.current.x;
    const baseY = rect.top - offset.current.y;

    const x = clamp(
      next.x,
      -baseX,
      window.innerWidth - baseX - rect.width
    );

    const y = clamp(
      next.y,
      -baseY,
      window.innerHeight - baseY - rect.height
    );

    if (x !== offset.current.x || y !== offset.current.y) {
      setPosition({ x, y });
    }
  };

  useLayoutEffect(() => {
    offset.current = position;
    moveTo(position);
  });

  useEffect(() => {
    const resize = () => moveTo(offset.current);

    window.addEventListener('resize', resize);

    return () => {
      window.removeEventListener('resize', resize);
    };
  }, []);

  const onPointerDown = (event: PointerEvent<T>) => {
    if (!event.isPrimary || event.button !== 0) return;

    suppressClick.current = false;

    drag.current = {
      id: event.pointerId,
      start: {
        x: event.clientX,
        y: event.clientY,
      },
      origin: { ...offset.current },
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<T>) => {
    const active = drag.current;

    if (!active || event.pointerId !== active.id) return;

    if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
      drag.current = null;
      return;
    }

    const dx = event.clientX - active.start.x;
    const dy = event.clientY - active.start.y;

    if (!active.moved && Math.hypot(dx, dy) < 6) return;

    if (!active.moved) {
      active.moved = true;
      suppressClick.current = true;

      event.currentTarget.setPointerCapture(event.pointerId);
    }

    event.preventDefault();

    moveTo({
      x: active.origin.x + dx,
      y: active.origin.y + dy,
    });
  };

  const finish = (event: PointerEvent<T>) => {
    if (drag.current?.id !== event.pointerId) return;

    drag.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onClickCapture = (event: MouseEvent<T>) => {
    if (suppressClick.current && event.detail !== 0) {
      suppressClick.current = false;

      event.preventDefault();
      event.stopPropagation();
    }
  };

  const style = {
    ...(position.x || position.y
      ? { translate: `${position.x}px ${position.y}px` }
      : {}),
    touchAction: 'none',
  } as CSSProperties;

  return {
    ref,
    style,
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
    onClickCapture,
  };
}
