import { useState, useEffect, useRef, useCallback } from 'react';

export interface ParallaxTransforms {
  glowTransform: string;
  photoTransform: string;
  passTransform: string;
  crossTransform: string;
}

const NEUTRAL_TRANSFORMS: ParallaxTransforms = {
  glowTransform: 'translate3d(0px, 0px, 0px)',
  photoTransform: 'translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg)',
  passTransform: 'translate3d(0px, 0px, 20px) rotateX(0deg) rotateY(0deg) rotateZ(-2deg)',
  crossTransform: 'translate3d(0px, 0px, 10px)',
};

export function useParallaxHero(heroRef: React.RefObject<HTMLElement | null>) {
  const [transforms, setTransforms] = useState<ParallaxTransforms>(NEUTRAL_TRANSFORMS);

  // Motion coordinates
  const targetX = useRef(0);
  const targetY = useRef(0);
  const currentX = useRef(0);
  const currentY = useRef(0);
  const rafId = useRef<number | null>(null);

  // State flags
  const isReducedMotion = useRef(false);
  const isTouchDevice = useRef(false);
  const isVisible = useRef(true);
  const isIntersecting = useRef(true);

  const updateTransforms = useCallback((x: number, y: number) => {
    // Photo tilts <= 6 deg on each axis, moves up to 8px
    const photoTransform = `translate3d(${(x * 8).toFixed(2)}px, ${(y * 8).toFixed(2)}px, 0px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;

    // Glow shifts ~10px the opposite way
    const glowTransform = `translate3d(${(-x * 10).toFixed(2)}px, ${(-y * 10).toFixed(2)}px, 0px)`;

    // Pass card moves ~18px with slight counter-rotation and sits in front
    const passTransform = `translate3d(${(x * 18).toFixed(2)}px, ${(y * 18).toFixed(2)}px, 25px) rotateX(${(y * 4).toFixed(2)}deg) rotateY(${(-x * 4).toFixed(2)}deg) rotateZ(-2deg)`;

    // Subtle decorative accents
    const crossTransform = `translate3d(${(x * 12).toFixed(2)}px, ${(y * 12).toFixed(2)}px, 15px)`;

    setTransforms({
      photoTransform,
      glowTransform,
      passTransform,
      crossTransform,
    });
  }, []);

  useEffect(() => {
    // Check user preferences and device capabilities
    const motionQuery = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    isReducedMotion.current = Boolean(motionQuery?.matches);

    const touchQuery = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(hover: none), (pointer: coarse)')
      : null;
    isTouchDevice.current = Boolean(touchQuery?.matches);

    // If reduced motion is requested, stop immediately with neutral transforms
    if (isReducedMotion.current) {
      setTransforms(NEUTRAL_TRANSFORMS);
      return;
    }

    let isRunning = false;
    let startTime = performance.now();

    const loop = (timestamp: number) => {
      if (!isRunning) return;

      if (isTouchDevice.current) {
        // Slow gentle idle float on touch devices (no pointer tracking)
        const elapsed = (timestamp - startTime) * 0.001;
        const floatX = Math.sin(elapsed * 0.8) * 0.3;
        const floatY = Math.cos(elapsed * 0.6) * 0.4;
        updateTransforms(floatX, floatY);
      } else {
        // Pointer tracking with LERP smoothing
        const lerpFactor = 0.08;
        currentX.current += (targetX.current - currentX.current) * lerpFactor;
        currentY.current += (targetY.current - currentY.current) * lerpFactor;

        updateTransforms(currentX.current, currentY.current);
      }

      rafId.current = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!isRunning && isVisible.current && isIntersecting.current && !isReducedMotion.current) {
        isRunning = true;
        startTime = performance.now();
        rafId.current = requestAnimationFrame(loop);
      }
    };

    const stopLoop = () => {
      isRunning = false;
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
    };

    // Pointer events over hero container
    const handlePointerMove = (e: PointerEvent) => {
      if (isTouchDevice.current || isReducedMotion.current) return;
      const hero = heroRef.current;
      if (!hero) return;

      const rect = hero.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        targetX.current = Math.max(-1, Math.min(1, normX));
        targetY.current = Math.max(-1, Math.min(1, normY));
      }
    };

    const handlePointerLeave = () => {
      targetX.current = 0;
      targetY.current = 0;
    };

    // Visibility change handler (pauses loop when tab is hidden)
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined') {
        isVisible.current = document.visibilityState === 'visible';
        if (isVisible.current) {
          startLoop();
        } else {
          stopLoop();
        }
      }
    };

    // Intersection Observer (pauses loop when hero is off-screen)
    let observer: IntersectionObserver | null = null;
    const heroEl = heroRef.current;

    if (typeof window !== 'undefined' && 'IntersectionObserver' in window && heroEl) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isIntersecting.current = entry.isIntersecting;
            if (entry.isIntersecting) {
              startLoop();
            } else {
              stopLoop();
            }
          });
        },
        { threshold: 0.1 }
      );
      observer.observe(heroEl);
    }

    if (heroEl && !isTouchDevice.current) {
      heroEl.addEventListener('pointermove', handlePointerMove);
      heroEl.addEventListener('pointerleave', handlePointerLeave);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    // Start initial loop
    startLoop();

    return () => {
      stopLoop();
      if (heroEl && !isTouchDevice.current) {
        heroEl.removeEventListener('pointermove', handlePointerMove);
        heroEl.removeEventListener('pointerleave', handlePointerLeave);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (observer && heroEl) {
        observer.unobserve(heroEl);
        observer.disconnect();
      }
    };
  }, [heroRef, updateTransforms]);

  return transforms;
}
