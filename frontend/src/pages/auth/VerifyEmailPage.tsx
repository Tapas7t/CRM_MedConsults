import { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Spinner } from '../../components/ui/Spinner';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<{ name: string; email: string } | null>(null);

  const verificationAttempted = useRef(false);

  useEffect(() => {
    if (verificationAttempted.current) return;
    verificationAttempted.current = true;

    if (!token) {
      setStatus('error');
      setErrorMessage('Missing verification token in URL. Please use the link sent to your email.');
      return;
    }

    async function verify() {
      try {
        const res = await api.post<{
          success: true;
          data: { user: { name: string; email: string; emailVerified: boolean } };
        }>('/auth/verify-email', { token });

        // Strip the token from the browser URL immediately per requirement
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({}, '', window.location.pathname);
        }

        setVerifiedUser(res.data.data.user);
        setStatus('success');
      } catch (err: any) {
        // Even on error, clean up the token from history
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({}, '', window.location.pathname);
        }

        const apiErr = getApiError(err);
        setErrorMessage(
          apiErr.message || 'Verification link is invalid or has expired (valid for 15 minutes).'
        );
        setStatus('error');
      }
    }

    verify();
  }, [token]);

  return (
    <Card variant="elevated" padding="xl" className="w-full flex flex-col items-center text-center">
      {status === 'verifying' && (
        <div className="py-12 flex flex-col items-center gap-4">
          <Spinner size="lg" color="primary" />
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Verifying Your Account
          </h2>
          <p className="text-xs text-on-surface-variant max-w-xs">
            Authenticating your clinical identity and enabling patient booking privileges...
          </p>
        </div>
      )}

      {status === 'success' && (
        <div className="flex flex-col items-center animate-fadeIn">
          {/* Success Ring Indicator */}
          <div className="relative w-24 h-24 flex items-center justify-center mb-6">
            <div className="absolute inset-0 rounded-full bg-secondary-container/30 animate-ping opacity-60" />
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-secondary to-secondary-container flex items-center justify-center text-on-secondary shadow-lg shadow-secondary/25 relative z-10">
              <span className="material-symbols-outlined text-[36px]">verified</span>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-surface-container-low text-secondary text-xs font-semibold uppercase tracking-wider mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
            Identity Authenticated
          </div>

          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight mb-2">
            Account Verified Successfully!
          </h1>
          <p className="text-sm text-on-surface-variant max-w-md leading-relaxed mb-6">
            Your patient profile is now verified. You can now book in-clinic consultations with ₹0 advance commitment.
          </p>

          {/* Dossier Card */}
          {verifiedUser && (
            <div className="w-full bg-surface-container-low rounded-2xl p-4 text-left mb-6 shadow-inner">
              <div className="flex items-center gap-2 pb-2 mb-2 border-b border-surface-container-high text-xs font-bold text-on-surface">
                <span className="material-symbols-outlined text-secondary text-[18px]">badge</span>
                <span>Verified Patient Profile</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] text-outline uppercase tracking-wider font-semibold">
                    Patient Name
                  </span>
                  <p className="font-bold text-on-surface">{verifiedUser.name}</p>
                </div>
                <div>
                  <span className="text-[10px] text-outline uppercase tracking-wider font-semibold">
                    Email Status
                  </span>
                  <p className="font-bold text-emerald-600 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">check</span>
                    Verified
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Links */}
          <div className="w-full flex flex-col gap-3">
            <Link to="/sign-in" className="w-full">
              <Button variant="primary" size="lg" className="w-full">
                Sign In to Patient Portal
              </Button>
            </Link>
            <Link to="/" className="w-full">
              <Button variant="outline" size="md" className="w-full">
                Explore Clinic &amp; Doctors
              </Button>
            </Link>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center animate-fadeIn">
          <div className="w-16 h-16 rounded-3xl bg-error-container/30 border border-error/20 flex items-center justify-center text-error mb-4">
            <span className="material-symbols-outlined text-[32px]">error</span>
          </div>

          <h1 className="font-headline text-xl sm:text-2xl font-bold text-on-surface tracking-tight mb-2">
            Verification Link Expired or Invalid
          </h1>
          <p className="text-xs text-on-surface-variant max-w-sm mb-6 leading-relaxed">
            {errorMessage || 'The verification link could not be verified. Email verification tokens expire after 15 minutes.'}
          </p>

          <div className="w-full flex flex-col gap-3">
            <Link to="/check-email" className="w-full">
              <Button variant="primary" size="lg" className="w-full">
                Request Fresh Verification Link
              </Button>
            </Link>
            <Link to="/sign-in" className="w-full">
              <Button variant="outline" size="md" className="w-full">
                Return to Sign In
              </Button>
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}
