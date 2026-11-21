import type { RefObject } from 'react';
import { QueuePass } from '../QueuePass';
import { useParallaxHero } from './useParallaxHero';
import heroWebp1200 from '../../assets/images/doctors-hero-1200.webp';
import heroWebp640 from '../../assets/images/doctors-hero-640.webp';

export interface ParallaxSceneProps {
  heroRef: RefObject<HTMLElement | null>;
  className?: string;
}

export function ParallaxScene({ heroRef, className = '' }: ParallaxSceneProps) {
  const { glowTransform, photoTransform, passTransform, crossTransform } = useParallaxHero(heroRef);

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

      {/* Layer 2: Decorative Subtle Floating Glass Ring & Clinical Cross (Positioned safely outside clinician faces) */}
      <div
        aria-hidden="true"
        className="absolute -top-6 right-2 sm:right-6 w-11 h-11 rounded-full bg-white/75 backdrop-blur-md border border-teal-200/60 shadow-sm flex items-center justify-center text-[#3FA396] z-0 pointer-events-none will-change-transform"
        style={{
          transform: crossTransform,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="w-4 h-4 text-[#3FA396]"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </div>

      <div
        aria-hidden="true"
        className="absolute bottom-20 -right-4 sm:right-0 w-7 h-7 rounded-full border-2 border-teal-200/50 pointer-events-none z-0 will-change-transform opacity-70"
        style={{
          transform: glowTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      {/* Relative container wrapping the main visual (photo) and anchored queue pass card */}
      <div
        className="relative flex items-end justify-center will-change-transform max-w-full"
        style={{
          width: 'min(var(--hero-photo-w, 680px), 100%)',
          maxHeight: 'var(--hero-photo-max-h, 540px)',
        }}
      >
        {/* Layer 3: Doctors Cutout Image Standing on Glow */}
        <div
          className="w-full flex items-end justify-center will-change-transform"
          style={{
            transform: photoTransform,
            transition: 'transform 0.15s ease-out',
          }}
        >
          <picture className="w-full flex items-end justify-center">
            <source
              type="image/webp"
              srcSet={`${heroWebp640} 640w, ${heroWebp1200} 1200w`}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 540px, 680px"
            />
            <img
              src={heroWebp1200}
              alt="Three MedConsults doctors in clinical attire standing together smiling"
              width={1024}
              height={682}
              decoding="async"
              fetchPriority="high"
              className="w-full max-h-[var(--hero-photo-max-h,540px)] object-contain drop-shadow-xl"
            />
          </picture>
        </div>

        {/* Layer 4: Floating Compact QueuePass Card Overlapping Lower-Left Corner */}
        <div
          className="absolute z-20 pointer-events-auto will-change-transform"
          style={{
            width: 'var(--hero-pass-w, 220px)',
            left: 'var(--hero-pass-offset-x, -55px)',
            bottom: 'var(--hero-pass-offset-y, 8px)',
            transform: passTransform,
            transition: 'transform 0.15s ease-out',
          }}
        >
          <QueuePass
            variant="compact"
            token={4}
            appointmentCode="APT-8X92KM"
            estimatedWait="~12 min wait"
            status="Confirmed"
          />
        </div>
      </div>
    </div>
  );
}
