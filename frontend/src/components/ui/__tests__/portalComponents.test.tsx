import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StatusChip, getAppointmentStatusVariant, getTaskPriorityVariant } from '../StatusChip';
import { RowActions } from '../RowActions';
import { ConfirmModal } from '../ConfirmModal';
import { Icon } from '../Icon';

describe('Portal UI Components', () => {
  describe('StatusChip', () => {
    it('renders with label and dot', () => {
      render(<StatusChip label="Checked In" variant="success" />);
      expect(screen.getByText('Checked In')).toBeInTheDocument();
      // Should not contain an underscore
      expect(screen.getByText('Checked In').textContent).not.toContain('_');
    });

    it('applies pulse indicator when requested', () => {
      const { container } = render(<StatusChip label="In Consultation" variant="success" pulse />);
      expect(container.querySelector('.animate-ping')).toBeInTheDocument();
    });

    it('maps appointment and task variants correctly', () => {
      expect(getAppointmentStatusVariant('checked_in')).toBe('success');
      expect(getAppointmentStatusVariant('booked')).toBe('teal');
      expect(getAppointmentStatusVariant('cancelled')).toBe('error');
      expect(getTaskPriorityVariant('high')).toBe('error');
      expect(getTaskPriorityVariant('medium')).toBe('warning');
      expect(getTaskPriorityVariant('low')).toBe('neutral');
    });
  });

  describe('Icon', () => {
    it('renders Material Symbol with aria-hidden="true"', () => {
      render(<Icon name="event" size="md" />);
      const icon = screen.getByText('event');
      expect(icon).toHaveClass('material-symbols-outlined');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    });

    it('supports custom accessible label when aria-hidden is false', () => {
      render(<Icon name="event" aria-hidden={false} aria-label="Calendar event" />);
      const icon = screen.getByLabelText('Calendar event');
      expect(icon).toBeInTheDocument();
    });
  });

  describe('RowActions', () => {
    it('renders primary button and accessible more dropdown trigger', () => {
      const onPrimary = vi.fn();
      const onSecondary = vi.fn();

      render(
        <RowActions
          primaryAction={{ label: 'Check In', onClick: onPrimary }}
          secondaryActions={[{ label: 'Cancel', onClick: onSecondary, destructive: true }]}
          moreAriaLabel="More options for patient Aarav"
        />
      );

      const primaryBtn = screen.getByRole('button', { name: 'Check In' });
      fireEvent.click(primaryBtn);
      expect(onPrimary).toHaveBeenCalledTimes(1);

      const moreBtn = screen.getByLabelText('More options for patient Aarav');
      expect(moreBtn).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(moreBtn);
      expect(moreBtn).toHaveAttribute('aria-expanded', 'true');

      const cancelItem = screen.getByRole('menuitem', { name: 'Cancel' });
      expect(cancelItem).toBeInTheDocument();
      fireEvent.click(cancelItem);
      expect(onSecondary).toHaveBeenCalledTimes(1);
    });

    it('closes menu on Escape key press', () => {
      render(
        <RowActions
          secondaryActions={[{ label: 'Details', onClick: vi.fn() }]}
          moreAriaLabel="Row options"
        />
      );

      const moreBtn = screen.getByLabelText('Row options');
      fireEvent.click(moreBtn);
      expect(screen.getByRole('menu')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
  });

  describe('ConfirmModal', () => {
    it('renders accessible confirmation dialog and handles confirm/cancel', () => {
      const onConfirm = vi.fn();
      const onClose = vi.fn();

      render(
        <ConfirmModal
          isOpen={true}
          onClose={onClose}
          onConfirm={onConfirm}
          title="Delete Confirmation"
          description="Are you sure you want to delete this record?"
          confirmLabel="Delete Record"
          confirmVariant="danger"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Delete Confirmation')).toBeInTheDocument();
      expect(screen.getByText('Are you sure you want to delete this record?')).toBeInTheDocument();

      const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
      fireEvent.click(cancelBtn);
      expect(onClose).toHaveBeenCalledTimes(1);

      const confirmBtn = screen.getByRole('button', { name: 'Delete Record' });
      fireEvent.click(confirmBtn);
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });
});
