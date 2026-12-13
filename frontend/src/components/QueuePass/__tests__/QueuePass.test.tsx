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

  it('renders compact variant with minimal essentials and accessible readable text >= 12px', async () => {
    render(<QueuePass {...defaultProps} variant="compact" />);

    // Essential elements in compact variant
    expect(screen.getByTestId('sample-pass-label')).toHaveTextContent(/Sample pass/i);
    expect(screen.getByText('Token #04')).toBeInTheDocument();
    expect(screen.getByText('~12 mins wait')).toBeInTheDocument();
    expect(screen.getByTestId('appointment-code-text')).toHaveTextContent('APT-8X92KM');

    // Details removed from compact variant
    expect(screen.queryByText('Dr. Rajesh Kulkarni')).not.toBeInTheDocument();
    expect(screen.queryByText('Room 101')).not.toBeInTheDocument();
    expect(screen.queryByText('Digital OPD Queue Pass')).not.toBeInTheDocument();
    expect(screen.queryByText('Bandra West Clinic Desk')).not.toBeInTheDocument();
    expect(screen.queryByText('Pay at clinic')).not.toBeInTheDocument();

    // Verify QR code is rendered
    await waitFor(() => {
      const qrElement = screen.getByTestId('queue-pass-qr');
      expect(qrElement).toBeInTheDocument();
      expect(qrElement.querySelector('svg')).toBeInTheDocument();
    });

    // Check all text nodes have text-xs (12px) or larger classes
    const card = screen.getByRole('article');
    const textNodes = card.querySelectorAll('span, div');
    textNodes.forEach((node) => {
      // Must not use smaller text than text-xs (e.g. text-[10px] or text-[11px])
      expect(node.className).not.toMatch(/text-\[10px\]/);
      expect(node.className).not.toMatch(/text-\[11px\]/);
    });
  });
});
