import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueuePass } from '../QueuePass';

describe('QueuePass Component', () => {
  const defaultProps = {
    token: 4,
    appointmentCode: 'APT-8X92KM',
    doctorName: 'Dr. Rajesh Kulkarni',
    specialty: 'Cardiology',
    clinicRoom: 'Room 101',
    dateTime: 'Today, 10:30 AM',
    estimatedWait: '~12 mins',
    status: 'Confirmed',
  };

  it('renders live variant with real text and appointment details', async () => {
    render(<QueuePass {...defaultProps} variant="live" />);

    expect(screen.getByText('Digital OPD Queue Pass')).toBeInTheDocument();
    expect(screen.getByText('Token #04')).toBeInTheDocument();
    expect(screen.getByText('~12 mins')).toBeInTheDocument();
    expect(screen.getByText('Dr. Rajesh Kulkarni')).toBeInTheDocument();
    expect(screen.getByText('Room 101')).toBeInTheDocument();
    expect(screen.getByText(/Cardiology • In-Clinic Consultation/i)).toBeInTheDocument();
    expect(screen.getByText('Today, 10:30 AM')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Pay at clinic')).toBeInTheDocument();
    expect(screen.getByTestId('appointment-code-text')).toHaveTextContent('APT-8X92KM');

    // Live variant should NOT display "Sample pass" label
    expect(screen.queryByTestId('sample-pass-label')).not.toBeInTheDocument();

    // QR code is generated as inline SVG and has accessible label
    await waitFor(() => {
      const qrElement = screen.getByTestId('queue-pass-qr');
      expect(qrElement).toBeInTheDocument();
      expect(qrElement).toHaveAttribute('role', 'img');
      expect(qrElement).toHaveAttribute('aria-label', 'QR Code for appointment APT-8X92KM');
      expect(qrElement.querySelector('svg')).toBeInTheDocument();
    });
  });

  it('renders sample variant with visible "Sample pass" badge', async () => {
    render(<QueuePass {...defaultProps} variant="sample" />);

    const sampleBadge = screen.getByTestId('sample-pass-label');
    expect(sampleBadge).toBeInTheDocument();
    expect(sampleBadge).toHaveTextContent(/Sample pass/i);

    await waitFor(() => {
      expect(screen.getByTestId('queue-pass-qr')).toBeInTheDocument();
    });
  });

  it('toggles Pay at clinic badge when showPayAtClinicBadge is false', async () => {
    render(<QueuePass {...defaultProps} showPayAtClinicBadge={false} />);
    expect(screen.queryByText('Pay at clinic')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('queue-pass-qr')).toBeInTheDocument();
    });
  });
});
