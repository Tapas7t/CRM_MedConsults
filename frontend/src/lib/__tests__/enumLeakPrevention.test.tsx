import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { StatusChip } from '../../components/ui/StatusChip';
import {
  formatAppointmentStatus,
  formatAppointmentType,
  formatLeadStage,
  formatLeadSource,
  formatTaskPriority,
  formatPatientStatus,
  formatGender,
} from '../labels';

describe('Enum Leak Prevention & Rendering Assertions', () => {
  const rawStatusEnums = [
    'checked_in',
    'in_consultation',
    'no_show',
    'walk_in',
    'consultation_booked',
    'follow_up',
    'prefer_not_to_say',
  ];

  it('fails if any raw enum with an underscore reaches rendered StatusChip text', () => {
    for (const raw of rawStatusEnums) {
      // Direct raw render without label map would fail this assertion
      const formatted =
        formatAppointmentStatus(raw) ||
        formatLeadStage(raw) ||
        formatLeadSource(raw) ||
        formatGender(raw);

      const { container } = render(
        <StatusChip label={formatted} variant="neutral" />
      );

      const text = container.textContent || '';
      expect(text, `Rendered text "${text}" contains an underscore from "${raw}"`).not.toContain('_');
      expect(text, `Rendered text "${text}" should be capitalized`).toMatch(/^[A-Z]/);
    }
  });

  it('fails if raw lowercase status keywords reach rendered text', () => {
    const rawStatuses = ['booked', 'completed', 'cancelled', 'high', 'medium', 'low', 'active', 'pending'];

    for (const raw of rawStatuses) {
      const formatted =
        formatAppointmentStatus(raw) ||
        formatTaskPriority(raw) ||
        formatPatientStatus(raw);

      const { container } = render(
        <StatusChip label={formatted} variant="neutral" />
      );

      const text = container.textContent || '';
      expect(text).not.toBe(raw); // Must not be the raw lowercase string
      expect(text.charAt(0)).toBe(text.charAt(0).toUpperCase());
    }
  });

  it('verifies all appointment types render as "Online booking" or "Walk-in"', () => {
    const onlineFormatted = formatAppointmentType(false);
    const walkInFormatted = formatAppointmentType(true);

    const { container: onlineContainer } = render(
      <StatusChip label={onlineFormatted} variant="neutral" />
    );
    const { container: walkInContainer } = render(
      <StatusChip label={walkInFormatted} variant="neutral" />
    );

    expect(onlineContainer.textContent).toBe('Online booking');
    expect(walkInContainer.textContent).toBe('Walk-in');
    expect(onlineContainer.textContent).not.toContain('booked');
    expect(onlineContainer.textContent).not.toContain('online');
  });
});
