import { describe, it, expect } from 'vitest';
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
  LEAD_STAGE_LABELS,
  LEAD_SOURCE_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  PATIENT_STATUS_LABELS,
  USER_STATUS_LABELS,
  DOCTOR_APPROVAL_LABELS,
  GENDER_LABELS,
  USER_ROLE_LABELS,
  NOTE_VISIBILITY_LABELS,
  formatAppointmentStatus,
  formatAppointmentType,
  formatLeadStage,
  formatLeadSource,
  formatTaskPriority,
  formatTaskStatus,
  formatPatientStatus,
  formatUserStatus,
  formatDoctorApproval,
  formatGender,
  formatRole,
  formatNoteVisibility,
} from '../labels';

describe('Centralized Enum Labels and Formatters', () => {
  const allLabelDictionaries = [
    { name: 'APPOINTMENT_STATUS_LABELS', dict: APPOINTMENT_STATUS_LABELS },
    { name: 'APPOINTMENT_TYPE_LABELS', dict: APPOINTMENT_TYPE_LABELS },
    { name: 'LEAD_STAGE_LABELS', dict: LEAD_STAGE_LABELS },
    { name: 'LEAD_SOURCE_LABELS', dict: LEAD_SOURCE_LABELS },
    { name: 'TASK_PRIORITY_LABELS', dict: TASK_PRIORITY_LABELS },
    { name: 'TASK_STATUS_LABELS', dict: TASK_STATUS_LABELS },
    { name: 'PATIENT_STATUS_LABELS', dict: PATIENT_STATUS_LABELS },
    { name: 'USER_STATUS_LABELS', dict: USER_STATUS_LABELS },
    { name: 'DOCTOR_APPROVAL_LABELS', dict: DOCTOR_APPROVAL_LABELS },
    { name: 'GENDER_LABELS', dict: GENDER_LABELS },
    { name: 'USER_ROLE_LABELS', dict: USER_ROLE_LABELS },
    { name: 'NOTE_VISIBILITY_LABELS', dict: NOTE_VISIBILITY_LABELS },
  ];

  it('ensures no raw dictionary label contains an underscore', () => {
    for (const { name, dict } of allLabelDictionaries) {
      for (const [key, label] of Object.entries(dict)) {
        expect(label, `${name}["${key}"] must not contain an underscore`).not.toContain('_');
      }
    }
  });

  it('ensures all dictionary labels start with a capital letter (Sentence/Title case)', () => {
    for (const { name, dict } of allLabelDictionaries) {
      for (const [key, label] of Object.entries(dict)) {
        const firstChar = label.charAt(0);
        expect(firstChar, `${name}["${key}"] must start with uppercase`).toBe(firstChar.toUpperCase());
        expect(firstChar, `${name}["${key}"] should not be empty`).not.toBe('');
      }
    }
  });

  describe('formatAppointmentStatus', () => {
    it('formats known appointment statuses correctly', () => {
      expect(formatAppointmentStatus('booked')).toBe('Booked');
      expect(formatAppointmentStatus('checked_in')).toBe('Checked In');
      expect(formatAppointmentStatus('in_consultation')).toBe('In Consultation');
      expect(formatAppointmentStatus('completed')).toBe('Completed');
      expect(formatAppointmentStatus('cancelled')).toBe('Cancelled');
      expect(formatAppointmentStatus('no_show')).toBe('No Show');
    });

    it('falls back safely for unknown or custom statuses without underscores', () => {
      expect(formatAppointmentStatus('pending_review')).toBe('Pending Review');
      expect(formatAppointmentStatus('')).toBe('');
      expect(formatAppointmentStatus(null)).toBe('');
    });
  });

  describe('formatAppointmentType', () => {
    it('formats booleans and strings correctly into Online booking or Walk-in', () => {
      expect(formatAppointmentType(true)).toBe('Walk-in');
      expect(formatAppointmentType(false)).toBe('Online booking');
      expect(formatAppointmentType('walk_in')).toBe('Walk-in');
      expect(formatAppointmentType('online')).toBe('Online booking');
      expect(formatAppointmentType('booked')).toBe('Online booking');
      expect(formatAppointmentType(undefined)).toBe('Online booking');
    });
  });

  describe('formatLeadStage', () => {
    it('formats all lead stages correctly', () => {
      expect(formatLeadStage('new')).toBe('New');
      expect(formatLeadStage('contacted')).toBe('Contacted');
      expect(formatLeadStage('consultation_booked')).toBe('Consultation Booked');
      expect(formatLeadStage('consulted')).toBe('Consulted');
      expect(formatLeadStage('follow_up')).toBe('Follow-up');
      expect(formatLeadStage('closed')).toBe('Closed');
      expect(formatLeadStage('lost')).toBe('Lost');
    });

    it('cleans fallback custom stages with underscores', () => {
      expect(formatLeadStage('awaiting_payment')).toBe('Awaiting Payment');
      expect(formatLeadStage('')).toBe('');
    });
  });

  describe('formatLeadSource', () => {
    it('formats lead sources correctly', () => {
      expect(formatLeadSource('website')).toBe('Website');
      expect(formatLeadSource('phone')).toBe('Phone');
      expect(formatLeadSource('walk_in')).toBe('Walk-in');
      expect(formatLeadSource('referral')).toBe('Referral');
    });
  });

  describe('formatTaskPriority & formatTaskStatus', () => {
    it('formats task priorities into sentence case', () => {
      expect(formatTaskPriority('high')).toBe('High');
      expect(formatTaskPriority('medium')).toBe('Medium');
      expect(formatTaskPriority('low')).toBe('Low');
      expect(formatTaskPriority('')).toBe('Medium');
    });

    it('formats task statuses into sentence case', () => {
      expect(formatTaskStatus('open')).toBe('Open');
      expect(formatTaskStatus('pending')).toBe('Open');
      expect(formatTaskStatus('completed')).toBe('Completed');
    });
  });

  describe('formatPatientStatus, formatUserStatus, formatDoctorApproval', () => {
    it('formats patient statuses', () => {
      expect(formatPatientStatus('active')).toBe('Active');
      expect(formatPatientStatus('inactive')).toBe('Inactive');
    });

    it('formats user statuses', () => {
      expect(formatUserStatus('active')).toBe('Active');
      expect(formatUserStatus('pending')).toBe('Pending');
      expect(formatUserStatus('blocked')).toBe('Blocked');
    });

    it('formats doctor approvals', () => {
      expect(formatDoctorApproval('approved')).toBe('Approved');
      expect(formatDoctorApproval('pending')).toBe('Pending');
      expect(formatDoctorApproval('rejected')).toBe('Rejected');
    });
  });

  describe('formatGender & formatRole', () => {
    it('formats genders with respectful title case', () => {
      expect(formatGender('male')).toBe('Male');
      expect(formatGender('female')).toBe('Female');
      expect(formatGender('other')).toBe('Other');
      expect(formatGender('prefer_not_to_say')).toBe('Prefer not to say');
    });

    it('formats user roles for display', () => {
      expect(formatRole('patient')).toBe('Patient');
      expect(formatRole('doctor')).toBe('Doctor');
      expect(formatRole('staff')).toBe('Reception Staff');
      expect(formatRole('admin')).toBe('Administrator');
    });

    it('formats note visibility options', () => {
      expect(formatNoteVisibility('clinical')).toBe('Private to me');
      expect(formatNoteVisibility('shared')).toBe('Shared with patient');
      expect(formatNoteVisibility('internal')).toBe('Internal: doctors and clinic staff');
    });
  });
});
