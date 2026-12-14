import { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';

export function CheckEmailPage() {
  const location = useLocation();
  const initialEmail = (location.state as { email?: string })?.email || '';

  const [email, setEmail] = useState(initialEmail);
  const [isEditing, setIsEditing] = useState(!initialEmail);
  const [editedEmail, setEditedEmail] = useState(initialEmail);
  const [cooldown, setCooldown] = useState(initialEmail ? 60 : 0);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (isSending) return;
    if (cooldown > 0) {
      setFeedback({
        type: 'error',
        message: `Please wait ${cooldown} seconds before requesting another verification email.`,
      });
      return;
    }

    const activeEmail = (isEditing ? editedEmail : email).trim();
    if (!activeEmail || !/^\S+@\S+\.\S+$/.test(activeEmail)) {
      setFeedback({
        type: 'error',
        message: 'Please enter a valid email address before resending.',
      });
      return;
    }

    if (isEditing) {
      setEmail(activeEmail);
      setIsEditing(false);
    }

    setIsSending(true);
    setFeedback(null);

    try {
      const res = await api.post<{ success?: boolean; data?: { message?: string } }>(
        '/auth/resend-verification',
        { email: activeEmail }
      );
      if (res?.data?.success !== true) {
        setFeedback({
          type: 'error',
          message: 'Unable to confirm verification email delivery. Please try again.',
        });
        return;
      }
      setCooldown(60);
      setFeedback({
        type: 'success',
        message: 'Verification email sent',
      });
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      if (apiErr.code === 'RATE_LIMIT_EXCEEDED') {
        setFeedback({
          type: 'error',
          message:
            apiErr.message || 'Please wait 60 seconds before requesting another verification email.',
        });
      } else if (apiErr.code === 'NETWORK_ERROR') {
        setFeedback({
          type: 'error',
          message:
            'Unable to reach the server (network or CORS error). Please check your connection and try again.',
        });
      } else {
        setFeedback({
          type: 'error',
          message: apiErr.message || 'Unable to resend verification link. Please try again.',
        });
      }
    } finally {
      setIsSending(false);
    }
  };

  const saveEmailEdit = () => {
    if (editedEmail.trim()) {
      setEmail(editedEmail.trim());
      setIsEditing(false);
    }
  };

  return (
    <Card variant="elevated" padding="xl" className="w-full flex flex-col items-center text-center">
      {/* Visual Envelope with Glowing Cross */}
      <div className="relative w-28 h-28 mb-4 flex items-center justify-center">
        <div className="absolute inset-0 bg-secondary-container/30 rounded-full blur-xl scale-75 animate-pulse" />
        <div className="w-20 h-20 rounded-3xl bg-secondary-container/40 flex items-center justify-center text-secondary relative z-10 shadow-sm">
          <Icon name="mark_email_read" size="xl" className="!text-[36px]" />
        </div>
      </div>

      {/* Heading */}
      <h1 className="font-headline text-2xl sm:text-3xl font-bold text-primary tracking-tight mb-2">
        Check Your Email
      </h1>
      <p className="text-sm text-on-surface-variant max-w-sm mb-4">
        We have dispatched a secure verification link to your patient dossier:
      </p>

      {/* Email Display / In-line Editor */}
      {!isEditing ? (
        <div className="inline-flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-full mb-6 max-w-full">
          <Icon name="mail" size="md" className="text-secondary" />
          <span className="text-xs sm:text-sm font-bold text-primary truncate max-w-[220px] sm:max-w-[280px]">
            {email || 'your registered email address'}
          </span>
          <button
            type="button"
            onClick={() => {
              setEditedEmail(email);
              setIsEditing(true);
            }}
            title="Edit email"
            className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors"
          >
            <Icon name="edit" size="xs" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 mb-6 w-full max-w-xs">
          <input
            type="email"
            value={editedEmail}
            onChange={(e) => setEditedEmail(e.target.value)}
            placeholder="Enter valid email"
            className="w-full bg-surface-container-low px-3 py-1.5 rounded-full text-xs text-primary focus:outline-none focus:bg-surface-container-lowest border border-outline-variant/60"
          />
          <Button size="sm" variant="secondary" onClick={saveEmailEdit}>
            Save
          </Button>
        </div>
      )}

      {/* Instructions Card */}
      <div className="w-full bg-surface-container-low/70 rounded-2xl p-4 mb-6 text-left flex items-start gap-3">
        <Icon name="info" size="lg" className="text-secondary mt-0.5 shrink-0" />
        <p className="text-xs text-on-surface-variant leading-relaxed">
          Click the secure activation link inside within <strong className="text-on-surface font-semibold">15 minutes</strong> to activate your verified patient profile and unlock appointment booking.
        </p>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          role="alert"
          className={`w-full flex items-center gap-2 p-3 rounded-xl text-xs mb-4 animate-fadeIn ${
            feedback.type === 'success'
              ? 'bg-secondary-container/40 text-on-secondary-container border border-secondary/30'
              : 'bg-error-container/30 text-error border border-error/20'
          }`}
        >
          <Icon name={feedback.type === 'success' ? 'check_circle' : 'error'} size="sm" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Resend Action with 60s cooldown */}
      <div className="w-full flex flex-col gap-3">
        {cooldown > 0 ? (
          <>
            <Button
              variant="outline"
              size="lg"
              disabled
              className="w-full !cursor-not-allowed !bg-surface-container text-on-surface-variant"
            >
              <Icon name="schedule" size="md" />
              <span>Resend verification link ({cooldown}s)</span>
            </Button>
            <p className="text-xs text-on-surface-variant" aria-live="polite">
              Please wait {cooldown} seconds before requesting another verification email.
            </p>
          </>
        ) : (
          <Button
            variant="primary"
            size="lg"
            onClick={handleResend}
            isLoading={isSending}
            className="w-full"
          >
            <Icon name="send" size="md" />
            <span>Resend Verification Email</span>
          </Button>
        )}

        <Link
          to="/sign-in"
          className="text-xs text-secondary hover:text-on-secondary-container font-semibold transition-colors mt-2"
        >
          Return to Sign In
        </Link>
      </div>
    </Card>
  );
}
