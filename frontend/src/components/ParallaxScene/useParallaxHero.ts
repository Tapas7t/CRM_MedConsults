import { useState, useEffect, useRef, useCallback } from 'react';

export interface ParallaxTransforms {
  photoTransform: string;
  glowTransform: string;
  bubble1Transform: string;
  bubble2Transform: string;
  bubble3Transform: string;
  bubble4Transform: string;
  passTransform: string;
  crossTransform: string;
}

const NEUTRAL_TRANSFORMS: ParallaxTransforms = {
  photoTransform: 'translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg)',
  glowTransform: 'translate3d(0px, 0px, 0px)',
  bubble1Transform: 'translate3d(0px, 0px, 45px) rotateX(0deg) rotateY(0deg)',
  bubble2Transform: 'translate3d(0px, 0px, 25px) rotateX(0deg) rotateY(0deg)',
  bubble3Transform: 'translate3d(0px, 0px, 55px)',
  bubble4Transform: 'translate3d(0px, 0px, 20px)',
  passTransform: 'translate3d(0px, 0px, 20px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)',
  crossTransform: 'translate3d(0px, 0px, 10px)',
};

export function useParallaxHero(heroRef: React.RefObject<HTMLElement | null>) {
  const [transforms, setTransforms] = useState<ParallaxTransforms>(NEUTRAL_TRANSFORMS);

  // Motion coordinates
  const targetX = useRef(0);
  const targetY = useRef(0);
  const currentX = useRef(0);
  const currentY = useRef(0);
  const hasInteracted = useRef(false);
  const rafId = useRef<number | null>(null);

  // State flags
  const isReducedMotion = useRef(false);
  const isTouchDevice = useRef(false);
  const isVisible = useRef(true);
  const isIntersecting = useRef(true);

  const updateTransforms = useCallback((x: number, y: number) => {
    // Doctors photo 3D tilt: prominent rotateY (left/right head & shoulder 3D parallax),
    // with very gentle rotateX (max ~2deg) so bottom waistline never lifts up into the air
    const photoTransform = `translate3d(${(x * 12).toFixed(2)}px, ${(y * 6).toFixed(2)}px, 0px) rotateX(${(-y * 2).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;

    // Soft glow counter-motion
    const glowTransform = `translate3d(${(-x * 8).toFixed(2)}px, ${(-y * 6).toFixed(2)}px, -20px)`;

    // Bubble 1 (Upper right - high foreground 3D glass orb)
    const bubble1Transform = `translate3d(${(x * 22).toFixed(2)}px, ${(y * 18).toFixed(2)}px, 45px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;

    // Bubble 2 (Mid-left - midground 3D glass orb with counter-parallax)
    const bubble2Transform = `translate3d(${(-x * 16).toFixed(2)}px, ${(-y * 12).toFixed(2)}px, 25px) rotateX(${(y * 8).toFixed(2)}deg) rotateY(${(-x * 8).toFixed(2)}deg)`;

    // Bubble 3 (Top-left - floating specular glass sphere)
    const bubble3Transform = `translate3d(${(x * 18).toFixed(2)}px, ${(y * 14).toFixed(2)}px, 55px)`;

    // Bubble 4 (Lower-right - accent glass orb)
    const bubble4Transform = `translate3d(${(-x * 12).toFixed(2)}px, ${(-y * 10).toFixed(2)}px, 20px)`;

    // Backward-compatible properties
    const passTransform = `translate3d(${(x * 14).toFixed(2)}px, ${(y * 14).toFixed(2)}px, 20px) rotateX(${(y * 2).toFixed(2)}deg) rotateY(${(-x * 2).toFixed(2)}deg) rotateZ(${(-x * 2).toFixed(2)}deg)`;
    const crossTransform = bubble1Transform;

    setTransforms({
      photoTransform,
      glowTransform,
      bubble1Transform,
      bubble2Transform,
      bubble3Transform,
      bubble4Transform,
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

      const lerpFactor = 0.08;
      currentX.current += (targetX.current - currentX.current) * lerpFactor;
      currentY.current += (targetY.current - currentY.current) * lerpFactor;

      if (!hasInteracted.current && isTouchDevice.current) {
        // Slow gentle idle float when touch or idle before interaction
        const elapsed = (timestamp - startTime) * 0.001;
        const floatX = Math.sin(elapsed * 0.8) * 0.3;
        const floatY = Math.cos(elapsed * 0.6) * 0.35;
        updateTransforms(floatX, floatY);
      } else {
        // Smoothly interpolate to target coordinates with zero sudden jumps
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
      const isInside = (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      );

      if (isInside && rect.width > 0 && rect.height > 0) {
        hasInteracted.current = true;
        const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        targetX.current = Math.max(-1, Math.min(1, normX));
        targetY.current = Math.max(-1, Math.min(1, normY));
      } else {
        // When cursor moves above, below, or outside hero, smoothly return to 0 (never get stuck!)
        targetX.current = 0;
        targetY.current = 0;
      }
    };

    const handlePointerLeave = () => {
      targetX.current = 0;
      targetY.current = 0;
    };

    const handleScroll = () => {
      // Ease back to neutral on page scroll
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
      if (typeof window !== 'undefined') {
        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        window.addEventListener('scroll', handleScroll, { passive: true });
      }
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
        if (typeof window !== 'undefined') {
          window.removeEventListener('pointermove', handlePointerMove);
          window.removeEventListener('scroll', handleScroll);
        }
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
