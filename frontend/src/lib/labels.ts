/**
 * Centralized Enum Label Mappings for MedConsults CRM.
 * Strict sentence / title case with ZERO raw underscores or leaked database keys.
 */

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  booked: 'Booked',
  checked_in: 'Checked In',
  in_consultation: 'In Consultation',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show',
};

export const APPOINTMENT_TYPE_LABELS: Record<string, string> = {
  online: 'Online booking',
  booked: 'Online booking',
  walk_in: 'Walk-in',
};

export const LEAD_STAGE_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  consultation_booked: 'Consultation Booked',
  consulted: 'Consulted',
  follow_up: 'Follow-up',
  closed: 'Closed',
  lost: 'Lost',
};

export const LEAD_SOURCE_LABELS: Record<string, string> = {
  website: 'Website',
  phone: 'Phone',
  walk_in: 'Walk-in',
  referral: 'Referral',
};

export const TASK_PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  pending: 'Open',
  completed: 'Completed',
};

export const PATIENT_STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  inactive: 'Inactive',
};

export const USER_STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  pending: 'Pending',
  blocked: 'Blocked',
};

export const DOCTOR_APPROVAL_LABELS: Record<string, string> = {
  approved: 'Approved',
  pending: 'Pending',
  rejected: 'Rejected',
  blocked: 'Blocked',
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  ACCOUNT_LOCKED: 'Account locked',
  APPOINTMENT_CANCELLED: 'Appointment cancelled',
  APPOINTMENT_CHECKED_IN: 'Patient checked in',
  APPOINTMENT_NO_SHOW: 'Marked no-show',
  APPOINTMENT_STARTED: 'Consultation started',
  DOCTOR_APPROVED: 'Doctor approved',
  DOCTOR_BLOCKED: 'Doctor blocked',
  DOCTOR_UNBLOCKED: 'Doctor unblocked',
  LEAD_DELETED: 'Lead deleted',
  LOGIN_SUCCESS: 'Signed in',
  LOGOUT_ALL_REVOKE: 'All sessions revoked',
  NOTES_LIST_READ: 'Notes list viewed',
  NOTE_CREATED: 'Note created',
  NOTE_DELETED: 'Note deleted',
  NOTE_FINALISED: 'Note finalised',
  NOTE_READ: 'Note viewed',
  PASSWORD_RESET: 'Password reset',
  PATIENT_CREATED: 'Patient created',
  PATIENT_DELETED: 'Patient deleted',
  PATIENT_TIMELINE_VIEWED: 'Patient timeline viewed',
  PATIENT_UPDATED: 'Patient updated',
  PATIENT_VIEWED: 'Patient record viewed',
  REPORT_EXPORTED: 'Report exported',
  SETTINGS_UPDATED: 'Settings updated',
  USER_BLOCKED: 'User blocked',
  USER_CREATED: 'User created',
  USER_UNBLOCKED: 'User unblocked',
  USER_UPDATED: 'User updated',
  WALK_IN_REGISTERED: 'Walk-in registered',
};

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  Appointment: 'Appointment',
  Doctor: 'Doctor',
  Lead: 'Lead',
  Note: 'Note',
  Patient: 'Patient',
  Report: 'Report',
  Settings: 'Settings',
  User: 'User',
};

export const PRESENCE_LABELS: Record<string, string> = {
  online: 'Online',
  offline: 'Offline',
};

export const GENDER_LABELS: Record<string, string> = {
  male: 'Male',
  female: 'Female',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
};

export const USER_ROLE_LABELS: Record<string, string> = {
  patient: 'Patient',
  doctor: 'Doctor',
  staff: 'Reception Staff',
  admin: 'Administrator',
};

export const NOTE_VISIBILITY_LABELS: Record<string, string> = {
  clinical: 'Private to me',
  shared: 'Shared with patient',
  internal: 'Internal: doctors and clinic staff',
};

export const NOTE_VISIBILITY_DESCRIPTIONS: Record<string, string> = {
  clinical: 'Only visible to you. Never shared with patient or clinic staff.',
  shared: 'Visible to you and the patient in their portal once finalised.',
  internal: 'Visible to treating doctors and clinic reception staff.',
};

/**
 * Universal formatter for fallback formatting when an unmapped key is provided.
 * Replaces underscores with spaces and capitalizes words cleanly.
 */
function cleanFallback(val: string): string {
  if (!val) return '';
  return val
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function formatAppointmentStatus(status?: string | null): string {
  if (!status) return '';
  return APPOINTMENT_STATUS_LABELS[status] || cleanFallback(status);
}

export function formatAppointmentType(isWalkIn?: boolean | string | null): string {
  if (typeof isWalkIn === 'boolean') {
    return isWalkIn ? 'Walk-in' : 'Online booking';
  }
  if (!isWalkIn) return 'Online booking';
  return APPOINTMENT_TYPE_LABELS[isWalkIn] || (isWalkIn === 'walk_in' ? 'Walk-in' : 'Online booking');
}

export function formatLeadStage(stage?: string | null): string {
  if (!stage) return '';
  return LEAD_STAGE_LABELS[stage] || cleanFallback(stage);
}

export function formatLeadSource(source?: string | null): string {
  if (!source) return '';
  return LEAD_SOURCE_LABELS[source] || cleanFallback(source);
}

export function formatTaskPriority(priority?: string | null): string {
  if (!priority) return 'Medium';
  return TASK_PRIORITY_LABELS[priority.toLowerCase()] || cleanFallback(priority);
}

export function formatTaskStatus(status?: string | null): string {
  if (!status) return 'Open';
  return TASK_STATUS_LABELS[status.toLowerCase()] || cleanFallback(status);
}

export function formatPatientStatus(status?: string | null): string {
  if (!status) return 'Active';
  return PATIENT_STATUS_LABELS[status.toLowerCase()] || cleanFallback(status);
}

export function formatUserStatus(status?: string | null): string {
  if (!status) return 'Active';
  return USER_STATUS_LABELS[status.toLowerCase()] || cleanFallback(status);
}

export function formatDoctorApproval(status?: string | null): string {
  if (!status) return 'Pending';
  return DOCTOR_APPROVAL_LABELS[status.toLowerCase()] || cleanFallback(status);
}

export function formatGender(gender?: string | null): string {
  if (!gender) return 'Prefer not to say';
  return GENDER_LABELS[gender.toLowerCase()] || cleanFallback(gender);
}

export function formatRole(role?: string | null): string {
  if (!role) return '';
  return USER_ROLE_LABELS[role.toLowerCase()] || cleanFallback(role);
}

export function formatAuditAction(action?: string | null): string {
  if (!action) return '';
  if (AUDIT_ACTION_LABELS[action]) return AUDIT_ACTION_LABELS[action];
  const text = cleanFallback(action).toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatAuditEntity(entity?: string | null): string {
  if (!entity) return '';
  return AUDIT_ENTITY_LABELS[entity] || cleanFallback(entity);
}

export function formatPresence(isOnline?: boolean | null): string {
  return isOnline ? PRESENCE_LABELS.online : PRESENCE_LABELS.offline;
}

export function formatNoteVisibility(vis?: string | null): string {
  if (!vis) return '';
  return NOTE_VISIBILITY_LABELS[vis.toLowerCase()] || cleanFallback(vis);
}
