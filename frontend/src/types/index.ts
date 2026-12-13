export type UserRole = 'patient' | 'doctor' | 'staff' | 'admin';
export type UserStatus = 'active' | 'pending' | 'blocked';
export type DoctorApprovalStatus = 'pending' | 'approved' | 'rejected' | 'blocked';

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  emailVerified: boolean;
  status: UserStatus;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorProfile {
  _id: string;
  userId: string;
  specialty: string;
  qualifications: string[];
  registrationNo: string;
  experienceYears: number;
  languages: string[];
  consultationFee: number;
  clinicRoom?: string;
  bio?: string;
  approvalStatus: DoctorApprovalStatus;
  isOnline: boolean;
  slotMinutes: number;
  weeklyAvailability?: Array<{
    dayOfWeek: number;
    slots: Array<{ start: string; end: string }>;
  }>;
  blockedDates?: Array<{
    date: string;
    reason?: string;
  }>;
}

export interface DoctorWeeklyAvailabilityDay {
  dayOfWeek: number;
  slots: Array<{ start: string; end: string }>;
}

export interface DoctorBlockedDate {
  date: string;
  reason?: string;
}

export interface QueueItem extends Appointment {
  estimatedWaitMinutes?: number;
}

export interface TodayQueueData {
  doctorId: string;
  date: string;
  counts: {
    waiting: number;
    inConsultation: number;
    done: number;
    noShow: number;
    total: number;
  };
  nowServing: number | null;
  next: number | null;
  averageConsultationMinutes: number;
  queue: QueueItem[];
}

export interface DoctorMySummaryData {
  period: { from: string; to: string };
  totalAppointments: number;
  completed: number;
  noShows: number;
  cancelled: number;
  noShowRate: number;
  cancellationRate: number;
  avgConsultationMinutes: number;
}

export interface DoctorPublic {
  _id: string;
  name: string;
  specialty: string;
  qualifications: string[];
  registrationNo: string;
  experienceYears: number;
  languages: string[];
  consultationFee: number;
  clinicRoom: string;
  bio?: string;
  isOnline: boolean;
  slotMinutes: number;
  weeklyAvailability?: Array<{
    dayOfWeek: number;
    slots: Array<{ start: string; end: string }>;
  }>;
}

export interface DoctorDirectoryItem {
  _id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  specialty: string;
  qualifications: string[];
  registrationNo: string;
  experienceYears: number;
  languages: string[];
  consultationFee: number;
  clinicRoom: string;
  bio?: string;
  isOnline: boolean;
  lastSeenAt?: string;
  onDutyToday: boolean;
  shiftHours: string;
  slotMinutes: number;
  weeklyAvailability?: Array<{
    dayOfWeek: number;
    slots: Array<{ start: string; end: string }>;
  }>;
}

export interface DoctorsDirectoryResponse {
  doctors: DoctorDirectoryItem[];
  stats: {
    total: number;
    onlineCount: number;
    onDutyCount: number;
    offDutyCount: number;
  };
}


export interface Slot {
  start: string;
  end: string;
  time: string;
}

export interface DoctorSlotsResponse {
  doctorId: string;
  date: string;
  slotMinutes: number;
  slots: Slot[];
}

export type AppointmentStatus =
  | 'booked'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface AppointmentDoctorInfo {
  _id?: string;
  name: string;
  specialty?: string;
  clinicRoom?: string;
  slotMinutes?: number;
  consultationFee?: number;
}

export interface AppointmentPatientInfo {
  _id?: string;
  name: string;
  phone: string;
  email?: string;
  patientCode?: string;
  dob?: string;
  gender?: string;
}

export interface Appointment {
  _id: string;
  appointmentCode: string;
  tokenNumber: number;
  patientId: AppointmentPatientInfo | string;
  doctorId: AppointmentDoctorInfo | string;
  patient?: AppointmentPatientInfo;
  doctor?: AppointmentDoctorInfo;
  start: string;
  end: string;
  queueDate?: string;
  status: AppointmentStatus;
  reason?: string;
  source?: string;
  isWalkIn?: boolean;
  fee?: number;
  paymentStatus?: string;
  queuePosition?: {
    patientsAhead: number;
    estimatedWaitMinutes: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface PatientRecord {
  _id: string;
  userId?: string;
  name: string;
  phone: string;
  email?: string;
  dob?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other' | 'undisclosed';
  address?: string;
  patientCode: string;
  source: string;
  status: 'active' | 'inactive' | 'blocked';
  whatsappOptIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Patient = PatientRecord;

export interface ConsultationNote {
  _id: string;
  patientId:
    | {
        _id: string;
        name: string;
        patientCode?: string;
        dob?: string;
        gender?: string;
        phone?: string;
      }
    | string;
  appointmentId?:
    | {
        _id: string;
        appointmentCode?: string;
        start?: string;
        end?: string;
        status?: string;
      }
    | string;
  authorId:
    | {
        _id: string;
        name: string;
        role: string;
      }
    | string;
  body: string;
  visibility: 'clinical' | 'shared' | 'internal';
  isDraft: boolean;
  finalisedAt?: string;
  amends?:
    | {
        _id: string;
        createdAt?: string;
        finalisedAt?: string;
        isDraft?: boolean;
        body?: string;
      }
    | string;
  createdAt: string;
  updatedAt: string;
}

export type SystemLeadStage =
  | 'new'
  | 'contacted'
  | 'consultation_booked'
  | 'consulted'
  | 'follow_up'
  | 'closed'
  | 'lost';

export type LeadStage = SystemLeadStage | string;

export interface LeadStageConfig {
  _id?: string;
  key: string;
  title: string;
  dotColor: string;
  order: number;
  isSystem?: boolean;
}

export type LeadSource = 'website' | 'phone' | 'walk_in' | 'referral';

export interface Lead {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  interest?: string;
  source: LeadSource;
  stage: LeadStage;
  ownerId?: { _id: string; name: string; email?: string; role?: string } | string;
  patientId?: { _id: string; name: string; patientCode: string; phone?: string; email?: string } | string;
  lostReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadBoardColumn {
  total: number;
  count: number;
  leads: Lead[];
  cards: Lead[];
}

export type LeadBoard = Record<string, LeadBoardColumn>;

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';

export interface TaskItem {
  _id: string;
  title: string;
  description?: string;
  patientId?: { _id: string; name: string; patientCode?: string } | string;
  leadId?: { _id: string; name: string; phone?: string } | string;
  assignedTo: { _id: string; name: string; role?: string } | string;
  createdBy?: { _id: string; name: string; role?: string } | string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  _id: string;
  entityType: 'Patient' | 'Lead' | 'Appointment' | 'User';
  entityId: string;
  type: string;
  actorId?: { _id: string; name: string; role?: string } | string;
  meta?: Record<string, unknown>;
  at: string;
}

export interface PeriodMetrics {
  totalLeads: number;
  convertedLeads: number;
  conversionRate: number;
  totalAppointments: number;
  noShows: number;
  noShowRate: number;
}

export interface ReportsSummaryData {
  period?: { from: string; to: string };
  previousPeriod?: { from: string; to: string };
  from?: string;
  to?: string;
  current: PeriodMetrics;
  previous: PeriodMetrics;
  change: {
    totalLeads: number;
    convertedLeads?: number;
    conversionRate: number;
    totalAppointments: number;
    noShows?: number;
    noShowRate: number;
  };
}

export interface LeadsBySourceData {
  total?: number;
  from?: string;
  to?: string;
  sources: Array<{ source: string; count: number; percentage: number }>;
}

export interface FunnelStageData {
  total?: number;
  from?: string;
  to?: string;
  stages?: Array<{ stage: string; count: number; conversionRate?: number }>;
  funnel?: Array<{ stage: string; count: number; conversionRate?: number }>;
}

export interface AppointmentsSummaryData {
  date: string;
  counts: {
    booked: number;
    checked_in: number;
    in_consultation: number;
    completed: number;
    cancelled: number;
    no_show: number;
    total: number;
  };
  doctors?: {
    online: number;
    total: number;
    list: Array<{
      _id: string;
      name: string;
      specialty: string;
      clinicRoom?: string;
      isOnline: boolean;
    }>;
  };
}

export interface NotificationItem {
  _id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  link?: string;
  createdAt: string;
}

export interface PublicSettings {
  clinicName: string;
  address: string;
  phone: string;
  workingHours: string;
  demoEnabled: boolean;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorPayload;
}

// ----- Admin portal -----

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminUserItem {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  approvalStatus?: DoctorApprovalStatus;
  createdAt?: string;
}

export interface AdminUsersResponse {
  users: AdminUserItem[];
  pagination: PaginationMeta;
}

export interface AdminDoctorUserRef {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  status?: UserStatus;
  emailVerified?: boolean;
  createdAt?: string;
}

export interface AdminDoctorItem {
  _id: string;
  userId: AdminDoctorUserRef | null;
  specialty: string;
  qualifications?: string[];
  registrationNo?: string;
  experienceYears?: number;
  languages?: string[];
  consultationFee?: number;
  clinicRoom?: string;
  approvalStatus: DoctorApprovalStatus;
  isOnline?: boolean;
  lastSeenAt?: string;
  slotMinutes?: number;
  createdAt?: string;
}

export interface AdminDoctorsResponse {
  doctors: AdminDoctorItem[];
  pagination?: PaginationMeta;
}

export interface AuditLogItem {
  _id: string;
  actorId: { _id: string; name: string; email: string; role: UserRole } | null;
  role?: string;
  action: string;
  entityType: string;
  entityId?: string;
  ip?: string;
  meta?: Record<string, unknown>;
  at: string;
}

export interface AuditLogsResponse {
  auditLogs: AuditLogItem[];
  pagination: PaginationMeta;
}

export interface ClinicSettings {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
  cancellationWindowHours: number;
  maxBookingDaysAhead: number;
  updatedAt?: string;
}

export interface DoctorWorkloadItem {
  doctorId: string;
  doctorName: string;
  specialty: string;
  totalAppointments: number;
  completed: number;
  cancelled: number;
  noShow: number;
  revenue: number;
}

export interface NoShowsReportData {
  totalAppointments: number;
  totalNoShows?: number;
  overallNoShowRate?: number;
  byDoctor: Array<{ doctorId: string; doctorName: string; total: number; noShows: number; noShowRate: number }>;
  byDayOfWeek: Array<{ dayOfWeek: string; total: number; noShows: number; noShowRate: number }>;
}

export interface TopStaffItem {
  staffId: string;
  name: string;
  email: string;
  role: UserRole;
  leadsHandled: number;
  leadsConverted: number;
  tasksCompleted: number;
}

export interface LeadsOverTimeData {
  granularity: 'day' | 'week';
  data: Array<{ date: string; count: number }>;
}
