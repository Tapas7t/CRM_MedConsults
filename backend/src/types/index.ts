export type UserRole = 'patient' | 'doctor' | 'staff' | 'admin';

export type UserStatus = 'active' | 'pending' | 'blocked';

export type DoctorApprovalStatus = 'pending' | 'approved' | 'blocked';

export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export type PatientStatus = 'active' | 'inactive';

export type SystemLeadStage =
  | 'new'
  | 'contacted'
  | 'consultation_booked'
  | 'consulted'
  | 'follow_up'
  | 'closed'
  | 'lost';

export type LeadStage = SystemLeadStage | string;

export type LeadSource = 'website' | 'phone' | 'walk_in' | 'referral';

export type AppointmentStatus =
  | 'booked'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type PaymentStatus = 'pay_at_clinic' | 'paid' | 'waived';

export type AppointmentSource = 'website' | 'walk_in' | 'reception' | 'phone';

export type NoteVisibility = 'internal' | 'shared' | 'clinical';

export type TaskPriority = 'high' | 'medium' | 'low';

export type TaskStatus = 'open' | 'completed';

export type TokenType = 'verify' | 'reset';

export const USER_ROLES: UserRole[] = ['patient', 'doctor', 'staff', 'admin'];

export const USER_STATUSES: UserStatus[] = ['active', 'pending', 'blocked'];

export const DOCTOR_APPROVAL_STATUSES: DoctorApprovalStatus[] = ['pending', 'approved', 'blocked'];

export const GENDERS: Gender[] = ['male', 'female', 'other', 'prefer_not_to_say'];

export const PATIENT_STATUSES: PatientStatus[] = ['active', 'inactive'];

export const LEAD_STAGES: SystemLeadStage[] = [
  'new',
  'contacted',
  'consultation_booked',
  'consulted',
  'follow_up',
  'closed',
  'lost',
];

export interface DefaultStageConfig {
  key: string;
  title: string;
  dotColor: string;
  order: number;
  isSystem: boolean;
}

export const DEFAULT_LEAD_STAGES: DefaultStageConfig[] = [
  { key: 'new', title: 'New', dotColor: '#3FA396', order: 0, isSystem: true },
  { key: 'contacted', title: 'Contacted', dotColor: '#0E7C86', order: 1, isSystem: true },
  { key: 'consultation_booked', title: 'Consultation Booked', dotColor: '#10B981', order: 2, isSystem: true },
  { key: 'consulted', title: 'Consulted', dotColor: '#6366F1', order: 3, isSystem: true },
  { key: 'follow_up', title: 'Follow-up', dotColor: '#F59E0B', order: 4, isSystem: true },
  { key: 'closed', title: 'Closed', dotColor: '#059669', order: 5, isSystem: true },
  { key: 'lost', title: 'Lost', dotColor: '#EF4444', order: 6, isSystem: true },
];

export const LEAD_SOURCES: LeadSource[] = ['website', 'phone', 'walk_in', 'referral'];

export const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'booked',
  'checked_in',
  'in_consultation',
  'completed',
  'cancelled',
  'no_show',
];

export const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'booked',
  'checked_in',
  'in_consultation',
  'completed',
];

export const PAYMENT_STATUSES: PaymentStatus[] = ['pay_at_clinic', 'paid', 'waived'];

export const APPOINTMENT_SOURCES: AppointmentSource[] = ['website', 'walk_in', 'reception', 'phone'];

export const NOTE_VISIBILITIES: NoteVisibility[] = ['internal', 'shared', 'clinical'];

export const TASK_PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

export const TASK_STATUSES: TaskStatus[] = ['open', 'completed'];

export const TOKEN_TYPES: TokenType[] = ['verify', 'reset'];
