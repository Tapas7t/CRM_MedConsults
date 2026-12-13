import { useState, useEffect } from 'react';
import QRCode from 'qrcode';

export interface QueuePassProps {
  token: number;
  appointmentCode: string;
  doctorName?: string;
  specialty?: string;
  clinicRoom?: string;
  dateTime?: string;
  estimatedWait?: string;
  status?: string;
  showPayAtClinicBadge?: boolean;
  variant?: 'sample' | 'live' | 'compact';
  className?: string;
}

export function QueuePass({
  token,
  appointmentCode,
  doctorName = 'Dr. Rajesh Kulkarni',
  specialty = 'Cardiology',
  clinicRoom = 'Room 101',
  dateTime,
  estimatedWait = '~12 min wait',
  status = 'Confirmed',
  showPayAtClinicBadge = true,
  variant = 'live',
  className = '',
}: QueuePassProps) {
  const [qrSvg, setQrSvg] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    // Generate inline SVG QR code strictly from appointmentCode (no personal data)
    QRCode.toString(appointmentCode, {
      type: 'svg',
      margin: 1,
    })
      .then((svg) => {
        if (isMounted) {
          const themedSvg = svg
            .replace(/fill="#[0-9a-fA-F]+"/g, 'fill="none"')
            .replace(/stroke="#[0-9a-fA-F]+"/g, 'stroke="currentColor"');
          setQrSvg(themedSvg);
        }
      })
      .catch(() => {
        // Fallback gracefully if QR generation fails
      });

    return () => {
      isMounted = false;
    };
  }, [appointmentCode]);

  const formattedToken = String(token).padStart(2, '0');

  // Compact variant for hero placement: shows only Sample pass label, Token #, wait time, and small QR with code
  if (variant === 'compact') {
    return (
      <article
        aria-label={`Digital Queue Pass for Token ${token}`}
        className={`relative z-10 p-2.5 rounded-xl bg-white/95 backdrop-blur-md border border-teal-100/90 shadow-lg shadow-teal-900/10 flex flex-col gap-1.5 text-on-surface select-none ${className}`}
      >
        {/* Top Header Row: Sample pass label */}
        <div className="flex items-center justify-between gap-1 pb-1 border-b border-teal-100/60">
          <span
            data-testid="sample-pass-label"
            className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold uppercase tracking-wider leading-none"
          >
            Sample pass
          </span>
          <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700 leading-none">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{status}</span>
          </div>
        </div>

        {/* Main Content: Token & Wait on Left, QR & Code on Right */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col justify-center">
            <div className="font-headline text-xl font-extrabold text-primary tracking-tight leading-tight">
              Token #{formattedToken}
            </div>
            <div className="text-xs font-bold text-secondary mt-0.5 leading-none">
              {estimatedWait.includes('wait') ? estimatedWait : `${estimatedWait} wait`}
            </div>
          </div>

          <div className="flex flex-col items-center shrink-0">
            {qrSvg ? (
              <div
                data-testid="queue-pass-qr"
                role="img"
                aria-label={`QR Code for appointment ${appointmentCode}`}
                className="w-8 h-8 shrink-0 [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <div
                data-testid="queue-pass-qr-placeholder"
                className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 animate-pulse"
                aria-hidden="true"
              />
            )}
            <span
              data-testid="appointment-code-text"
              className="font-mono text-xs font-bold text-on-surface tracking-wider leading-none mt-0.5"
            >
              {appointmentCode}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      aria-label={`Digital Queue Pass for Token ${token}`}
      className={`relative z-10 p-5 sm:p-6 rounded-2xl bg-white/95 backdrop-blur-md border border-teal-100/80 shadow-xl shadow-teal-900/10 flex flex-col gap-3.5 text-on-surface ${className}`}
    >
      {/* Top Header Row */}
      <div className="flex items-center justify-between pb-3 border-b border-teal-100/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs shadow-xs">
            MC
          </div>
          <div>
            <h4 className="text-xs font-bold text-on-surface leading-tight">
              Digital OPD Queue Pass
            </h4>
            <p className="text-[10px] text-on-surface-variant">Bandra West Clinic Desk</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {variant === 'sample' && (
            <span
              data-testid="sample-pass-label"
              className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-900 text-[10px] font-bold uppercase tracking-wider"
            >
              Sample pass
            </span>
          )}
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[10px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{status}</span>
          </div>
        </div>
      </div>

      {/* Middle: Token & Wait Time */}
      <div className="flex items-baseline justify-between py-1">
        <div>
          <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
            Assigned Token
          </span>
          <div className="font-headline text-3xl sm:text-4xl font-extrabold text-primary tracking-tight">
            Token #{formattedToken}
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
            Est. Wait Time
          </span>
          <div className="font-headline text-lg sm:text-xl font-bold text-secondary">
            {estimatedWait}
          </div>
        </div>
      </div>

      {/* Doctor & Room Info */}
      <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100/70 flex flex-col gap-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-on-surface">{doctorName}</span>
          <span className="text-secondary text-[11px] font-semibold bg-white px-2 py-0.5 rounded-md border border-teal-100">
            {clinicRoom}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
          <span>{specialty} • In-Clinic Consultation</span>
          {dateTime && <span>{dateTime}</span>}
        </div>
      </div>

      {/* Bottom: QR Code & Verification */}
      <div className="flex items-center justify-between pt-2.5 border-t border-teal-100/70">
        <div className="flex items-center gap-2.5">
          {qrSvg ? (
            <div
              data-testid="queue-pass-qr"
              role="img"
              aria-label={`QR Code for appointment ${appointmentCode}`}
              className="w-10 h-10 shrink-0 [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          ) : (
            <div
              data-testid="queue-pass-qr-placeholder"
              className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-100 animate-pulse"
              aria-hidden="true"
            />
          )}

          <div className="flex flex-col">
            <span
              data-testid="appointment-code-text"
              className="font-mono text-xs font-bold text-on-surface tracking-wider"
            >
              {appointmentCode}
            </span>
            <span className="text-[10px] text-on-surface-variant">Scan at reception desk</span>
          </div>
        </div>

        {showPayAtClinicBadge && (
          <span className="px-2.5 py-1 rounded-full bg-teal-100/70 border border-teal-200/60 text-[10px] font-bold text-primary">
            Pay at clinic
          </span>
        )}
      </div>
    </article>
  );
}
