import type { RefObject } from 'react';
import { useParallaxHero } from './useParallaxHero';
import heroWebp1200 from '../../assets/images/doctors-hero-1200.webp';
import heroWebp640 from '../../assets/images/doctors-hero-640.webp';

export interface ParallaxSceneProps {
  heroRef: RefObject<HTMLElement | null>;
  className?: string;
}

export function ParallaxScene({ heroRef, className = '' }: ParallaxSceneProps) {
  const { glowTransform, photoTransform } = useParallaxHero(heroRef);

  return (
    <div
      className={`relative w-full flex items-end justify-center select-none overflow-visible pt-2 pb-0 ${className}`}
      style={{ perspective: '1000px', transformStyle: 'preserve-3d' }}
      aria-label="Interactive 3D clinic scene"
    >
      {/* Soft Ambient Mint Radial Glow Behind Cutout */}
      <div
        aria-hidden="true"
        className="absolute inset-2 sm:inset-4 bg-gradient-to-tr from-[#D5F3EC]/85 via-[#B5EAE0]/50 to-[#E6F8F3]/30 rounded-full blur-[80px] pointer-events-none will-change-transform"
        style={{
          transform: glowTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      {/* Main Doctors Cutout Image Standing Cleanly on Glow */}
      <div
        className="relative flex items-end justify-center will-change-transform max-w-full"
        style={{
          width: 'min(var(--hero-photo-w, 780px), 100%)',
          maxHeight: 'var(--hero-photo-max-h, 620px)',
          transform: photoTransform,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <picture className="w-full flex items-end justify-center">
          <source
            type="image/webp"
            srcSet={`${heroWebp640} 640w, ${heroWebp1200} 1200w`}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 600px, 780px"
          />
          <img
            src={heroWebp1200}
            alt="Three MedConsults doctors in clinical attire standing together smiling"
            width={1024}
            height={682}
            decoding="async"
            fetchPriority="high"
            style={{
              maskImage: 'linear-gradient(to bottom, black 80%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black 80%, transparent 100%)',
            }}
            className="w-full max-h-[var(--hero-photo-max-h,620px)] object-contain drop-shadow-2xl"
          />
        </picture>
      </div>
    </div>
  );
}
