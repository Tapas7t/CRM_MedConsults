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
