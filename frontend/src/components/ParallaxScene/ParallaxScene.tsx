import type { RefObject } from 'react';
import { useParallaxHero } from './useParallaxHero';
import heroWebp1200 from '../../assets/images/doctors-hero-1200.webp';
import heroWebp640 from '../../assets/images/doctors-hero-640.webp';

export interface ParallaxSceneProps {
  heroRef: RefObject<HTMLElement | null>;
  className?: string;
}

export function ParallaxScene({ heroRef, className = '' }: ParallaxSceneProps) {
  const { glowTransform, photoTransform, crossTransform } = useParallaxHero(heroRef);

  return (
    <div
      className={`relative w-full flex items-end justify-center select-none overflow-visible pt-4 pb-0 ${className}`}
      style={{ perspective: '1000px', transformStyle: 'preserve-3d' }}
      aria-label="Interactive 3D clinic scene"
    >
      {/* Layer 1: Soft Mint Glow Behind */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-tr from-[#D5F3EC]/90 via-[#B5EAE0]/60 to-[#E6F8F3]/40 rounded-full blur-3xl pointer-events-none will-change-transform"
        style={{
          transform: glowTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      {/* Layer 2: Decorative Subtle Floating Glass Bubbles (Removed plus cross symbol) */}
      <div
        aria-hidden="true"
        className="absolute -top-4 right-2 sm:right-8 w-12 h-12 rounded-full bg-white/75 backdrop-blur-md border border-teal-200/60 shadow-md flex items-center justify-center z-0 pointer-events-none will-change-transform"
        style={{
          transform: crossTransform,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <div className="w-5 h-5 rounded-full bg-teal-100/70 border border-teal-200/60" />
      </div>

      <div
        aria-hidden="true"
        className="absolute bottom-24 -right-3 sm:right-2 w-8 h-8 rounded-full border-2 border-teal-200/60 bg-white/40 backdrop-blur-xs pointer-events-none z-0 will-change-transform"
        style={{
          transform: glowTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      <div
        aria-hidden="true"
        className="absolute top-1/3 -left-3 w-5 h-5 rounded-full bg-teal-200/40 border border-teal-200/60 pointer-events-none z-0 will-change-transform"
        style={{
          transform: crossTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      {/* Relative container wrapping the main visual (photo) with soft rounded bubble / square frame */}
      <div
        className="relative flex items-end justify-center will-change-transform max-w-full"
        style={{
          width: 'min(var(--hero-photo-w, 780px), 100%)',
          maxHeight: 'var(--hero-photo-max-h, 620px)',
        }}
      >
        {/* Soft rounded bubble / squircle frame around the image */}
        <div
          aria-hidden="true"
          className="absolute -inset-3 sm:-inset-5 bottom-0 rounded-[2.5rem] bg-gradient-to-b from-white/75 via-teal-50/50 to-teal-100/35 border border-teal-200/60 shadow-xl shadow-teal-900/5 backdrop-blur-xs -z-10 pointer-events-none"
        />

        {/* Layer 3: Doctors Cutout Image Standing on Glow */}
        <div
          className="relative w-full flex items-end justify-center will-change-transform overflow-hidden rounded-b-[2.5rem]"
          style={{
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
                maskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)',
              }}
              className="w-full max-h-[var(--hero-photo-max-h,620px)] object-contain drop-shadow-xl"
            />
          </picture>

          {/* Soft bottom gradient blend to seamlessly eliminate the straight bottom cut-off line */}
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 h-16 sm:h-20 bg-gradient-to-t from-[#F1F9F6] via-[#F1F9F6]/70 to-transparent pointer-events-none z-10"
          />
        </div>
      </div>
    </div>
  );
}
