import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusChip } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import { useAuth } from '../../auth/AuthContext';
import type { DoctorApprovalStatus } from '../../types';

interface DoctorApprovalGateProps {
  status: DoctorApprovalStatus;
  children: React.ReactNode;
}

export function DoctorApprovalGate({ status, children }: DoctorApprovalGateProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  if (!status || status === 'approved') {
    return <>{children}</>;
  }

  const isPending = status === 'pending';

  const handleSignOut = async () => {
    await logout();
    navigate('/sign-in');
  };

  return (
    <div
      data-testid="doctor-approval-gate"
      className="min-h-[70vh] flex items-center justify-center p-4 sm:p-6"
    >
      <Card className="max-w-xl w-full p-6 sm:p-8 text-center flex flex-col items-center gap-5 border border-teal-100 shadow-md">
        <div
          className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${
            isPending
              ? 'bg-amber-50 text-amber-600 border border-amber-200'
              : 'bg-rose-50 text-rose-600 border border-rose-200'
          }`}
        >
          <Icon name={isPending ? 'hourglass_top' : 'block'} size="xl" />
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold font-headline text-on-surface tracking-tight">
              {isPending ? 'Account Pending Approval' : 'Account Access Restricted'}
            </h1>
            <StatusChip
              label={isPending ? 'Pending' : 'Blocked'}
              variant={isPending ? 'warning' : 'error'}
            />
          </div>

          <p className="text-sm text-on-surface-variant leading-relaxed max-w-md">
            {isPending
              ? 'Your clinician registration is under review by clinic administration. You will be able to access consultation queues, calendar schedules, and patient records once approved.'
              : 'Your clinician account has been suspended by clinic administration. Access to clinical queues and patient records is currently restricted. Please contact clinic reception or administration.'}
          </p>
        </div>

        <div className="w-full border-t border-slate-100 pt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link to="/doctor/profile" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto">
              <Icon name="person" size="sm" />
              <span>Review Profile</span>
            </Button>
          </Link>
          <Button
            variant="ghost"
            onClick={handleSignOut}
            className="w-full sm:w-auto text-on-surface-variant hover:text-on-surface"
          >
            <Icon name="logout" size="sm" />
            <span>Sign out</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
