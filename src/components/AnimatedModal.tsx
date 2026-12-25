import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';

export type ModalMotionPhase = 'entering' | 'open' | 'exiting';

const ModalMotionContext = createContext<ModalMotionPhase>('open');

export function useModalMotionClass(): string {
  const phase = useContext(ModalMotionContext);
  if (phase === 'entering') return 'is-entering';
  if (phase === 'exiting') return 'is-exiting';
  return 'is-open';
}

export function useAnimatedPresence(isOpen: boolean, exitMs = 170): {
  shouldRender: boolean;
  phase: ModalMotionPhase;
} {
  const [shouldRender, setShouldRender] = useState<boolean>(isOpen);
  const [phase, setPhase] = useState<ModalMotionPhase>(isOpen ? 'open' : 'entering');
  const exitTimerRef = useRef<number | null>(null);
  const rafRefA = useRef<number | null>(null);
  const rafRefB = useRef<number | null>(null);

  const clearPending = () => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (rafRefA.current !== null) {
      window.cancelAnimationFrame(rafRefA.current);
      rafRefA.current = null;
    }
    if (rafRefB.current !== null) {
      window.cancelAnimationFrame(rafRefB.current);
      rafRefB.current = null;
    }
  };

  useEffect(() => {
    clearPending();
    if (isOpen) {
      setShouldRender(true);
      setPhase('entering');
      rafRefA.current = window.requestAnimationFrame(() => {
        rafRefB.current = window.requestAnimationFrame(() => {
          setPhase('open');
        });
      });
    } else if (shouldRender) {
      setPhase('exiting');
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        setShouldRender(false);
      }, exitMs);
    }
    return clearPending;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, exitMs]);

  return { shouldRender, phase };
}

interface AnimatedPresenceProps {
  isOpen: boolean;
  exitMs?: number;
  children: ReactNode;
}

export function AnimatedPresence({ isOpen, exitMs = 170, children }: AnimatedPresenceProps) {
  const { shouldRender, phase } = useAnimatedPresence(isOpen, exitMs);
  if (!shouldRender) return null;
  return <ModalMotionContext.Provider value={phase}>{children}</ModalMotionContext.Provider>;
}
