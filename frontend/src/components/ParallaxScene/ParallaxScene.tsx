import type { RefObject } from 'react';
import { useParallaxHero } from './useParallaxHero';
import heroWebp1200 from '../../assets/images/doctors-hero-1200.webp';
import heroWebp640 from '../../assets/images/doctors-hero-640.webp';

export interface ParallaxSceneProps {
  heroRef: RefObject<HTMLElement | null>;
  className?: string;
}

export function ParallaxScene({ heroRef, className = '' }: ParallaxSceneProps) {
  const {
    glowTransform,
    photoTransform,
    bubble1Transform,
    bubble2Transform,
    bubble3Transform,
    bubble4Transform,
  } = useParallaxHero(heroRef);

  return (
    <div
      className={`relative w-full flex items-center justify-center select-none overflow-visible py-2 ${className}`}
      style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
      aria-label="Interactive 3D clinic scene"
    >
      {/* Soft Ambient Mint Radial Aura Behind Visual (Positioned high behind heads/shoulders so nothing bleeds green below) */}
      <div
        aria-hidden="true"
        className="absolute top-2 left-1/2 -translate-x-1/2 w-[85%] h-[65%] bg-gradient-to-b from-secondary-container/55 via-surface-container/30 to-transparent rounded-full blur-[80px] pointer-events-none -z-10 will-change-transform"
        style={{
          transform: glowTransform,
        }}
      />

      {/* Green Glass Bubble 1: Upper Right (Frosted mint glass sphere with specular highlight) */}
      <div
        aria-hidden="true"
        className="absolute top-2 right-4 sm:right-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-white/80 via-secondary-container/40 to-secondary/25 backdrop-blur-md border border-white/90 shadow-[0_10px_35px_rgba(63,163,150,0.22)] flex items-center justify-center z-20 pointer-events-none will-change-transform"
        style={{
          transform: bubble1Transform,
          transformStyle: 'preserve-3d',
        }}
      >
        <div className="absolute top-2.5 left-3.5 w-6 h-3 rounded-full bg-white/85 -rotate-25 blur-[0.5px]" />
        <div className="w-8 h-8 rounded-full bg-teal-200/35 blur-xs" />
      </div>

      {/* Green Glass Bubble 2: Mid-Left (Floating beside scrub doctor's arm) */}
      <div
        aria-hidden="true"
        className="absolute top-1/2 -left-3 sm:-left-6 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-secondary/20 via-secondary-container/50 to-white/75 backdrop-blur-md border border-teal-200/70 shadow-[0_8px_25px_rgba(13,59,62,0.14)] flex items-center justify-center z-20 pointer-events-none will-change-transform"
        style={{
          transform: bubble2Transform,
          transformStyle: 'preserve-3d',
        }}
      >
        <div className="absolute top-1.5 left-2.5 w-4 h-2 rounded-full bg-white/80 -rotate-20 blur-[0.5px]" />
        <div className="w-5 h-5 rounded-full bg-emerald-300/25 blur-xs" />
      </div>

      {/* Green Glass Bubble 3: Top-Left (Smaller high-depth glass orb) */}
      <div
        aria-hidden="true"
        className="absolute top-8 left-6 sm:left-12 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-white/85 via-emerald-100/40 to-teal-300/25 backdrop-blur-sm border border-emerald-200/70 shadow-[0_6px_20px_rgba(63,163,150,0.18)] z-20 pointer-events-none will-change-transform"
        style={{
          transform: bubble3Transform,
          transformStyle: 'preserve-3d',
        }}
      >
        <div className="absolute top-1 left-1.5 w-2.5 h-1.5 rounded-full bg-white/90 -rotate-20" />
      </div>

      {/* Green Glass Bubble 4: Lower-Right (Accent floating orb) */}
      <div
        aria-hidden="true"
        className="absolute bottom-16 -right-2 sm:right-2 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-gradient-to-b from-white/75 via-teal-50/60 to-emerald-200/35 backdrop-blur-sm border border-teal-100/80 shadow-[0_6px_20px_rgba(63,163,150,0.15)] z-20 pointer-events-none will-change-transform"
        style={{
          transform: bubble4Transform,
          transformStyle: 'preserve-3d',
        }}
      >
        <div className="absolute top-1.5 left-2 w-3 h-1.5 rounded-full bg-white/80 -rotate-25" />
      </div>

      {/* Main Doctors Cutout Image Centered in Showcase */}
      <div
        className="relative flex items-center justify-center will-change-transform max-w-full z-10"
        style={{
          width: 'min(var(--hero-photo-w, 920px), 100%)',
          maxHeight: 'var(--hero-photo-max-h, 740px)',
          transform: photoTransform,
          transformOrigin: 'center center',
          transformStyle: 'preserve-3d',
        }}
      >
        <picture className="w-full flex items-center justify-center">
          <source
            type="image/webp"
            srcSet={`${heroWebp640} 640w, ${heroWebp1200} 1200w`}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 720px, 920px"
          />
          <img
            src={heroWebp1200}
            alt="Three MedConsults doctors in clinical attire standing together smiling"
            width={1024}
            height={682}
            decoding="async"
            fetchPriority="high"
            style={{
              maskImage: 'linear-gradient(to bottom, black 80%, transparent 98%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black 80%, transparent 98%)',
            }}
            className="w-full max-h-[var(--hero-photo-max-h,740px)] object-contain object-center drop-shadow-[0_15px_30px_rgba(13,59,62,0.08)]"
          />
        </picture>
      </div>
    </div>
  );
}
