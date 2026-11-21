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
  start: string;
  end: string;
  queueDate?: string;
  status: AppointmentStatus;
  reason?: string;
  source?: string;
  isWalkIn?: boolean;
  fee?: number;
  paymentStatus?: string;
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
  patientCode: string;
  source: string;
  status: 'active' | 'inactive' | 'blocked';
  whatsappOptIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultationNote {
  _id: string;
  patientId: string;
  appointmentId?: string;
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
  createdAt: string;
  updatedAt: string;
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
