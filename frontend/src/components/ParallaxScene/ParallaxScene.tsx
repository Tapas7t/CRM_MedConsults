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
      className={`relative w-full max-w-lg lg:max-w-xl mx-auto flex items-center justify-center pt-8 pb-12 select-none pointer-events-none ${className}`}
      style={{ perspective: '1000px', transformStyle: 'preserve-3d' }}
      aria-label="Interactive 3D clinic scene"
    >
      {/* Layer 1: Soft Mint Glow Behind */}
      <div
        aria-hidden="true"
        className="absolute inset-4 sm:inset-6 bg-gradient-to-tr from-[#D5F3EC]/90 via-[#B5EAE0]/60 to-[#E6F8F3]/40 rounded-full blur-3xl pointer-events-none will-change-transform"
        style={{
          transform: glowTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      {/* Layer 2: Decorative Subtle Floating Glass Ring & Clinical Cross */}
      <div
        aria-hidden="true"
        className="absolute -top-4 -right-2 sm:-top-6 sm:right-4 w-12 h-12 rounded-full bg-white/70 backdrop-blur-md border border-teal-200/60 shadow-md flex items-center justify-center text-[#3FA396] z-10 pointer-events-none will-change-transform"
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
          className="w-5 h-5 text-[#3FA396]"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </div>

      <div
        aria-hidden="true"
        className="absolute bottom-16 -right-6 sm:right-2 w-8 h-8 rounded-full border-2 border-teal-200/50 pointer-events-none z-10 will-change-transform opacity-70"
        style={{
          transform: glowTransform,
          transition: 'transform 0.15s ease-out',
        }}
      />

      {/* Layer 3: Doctors Cutout Image Standing on Glow */}
      <div
        className="relative z-10 w-full flex items-end justify-center will-change-transform"
        style={{
          transform: photoTransform,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <picture>
          <source
            type="image/webp"
            srcSet={`${heroWebp640} 640w, ${heroWebp1200} 1200w`}
            sizes="(max-width: 640px) 100vw, 560px"
          />
          <img
            src={heroWebp1200}
            alt="Three MedConsults doctors in clinical attire standing together smiling"
            width={1024}
            height={682}
            decoding="async"
            fetchPriority="high"
            className="w-full max-h-[460px] object-contain drop-shadow-xl"
          />
        </picture>
      </div>

      {/* Layer 4: Floating QueuePass Card Overlapping Lower-Left Corner */}
      <div
        className="absolute -bottom-4 -left-2 sm:-bottom-8 sm:-left-6 z-20 w-[270px] sm:w-[310px] md:w-[330px] pointer-events-auto will-change-transform"
        style={{
          transform: passTransform,
          transition: 'transform 0.15s ease-out',
        }}
      >
        <QueuePass
          token={4}
          appointmentCode="APT-8X92KM"
          doctorName="Dr. Rajesh Kulkarni"
          specialty="Cardiology"
          clinicRoom="Room 101"
          estimatedWait="~12 mins"
          status="Confirmed"
          showPayAtClinicBadge={true}
          variant="sample"
        />
      </div>
    </div>
  );
}
