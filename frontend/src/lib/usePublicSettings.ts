import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { PublicSettings } from '../types';

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  clinicName: 'MedConsults Clinic',
  address: '14 Turner Road, Bandra West, Mumbai 400050',
  phone: '+91 98201 22334',
  workingHours: 'Monday – Saturday: 08:00 AM – 08:00 PM, Sunday: Closed',
  demoEnabled: false,
};

export function usePublicSettings() {
  return useQuery({
    queryKey: ['publicSettings'],
    queryFn: async () => {
      try {
        const res = await api.get<{ success: true; data: { settings: PublicSettings } }>(
          '/settings/public'
        );
        return res.data.data.settings;
      } catch {
        return DEFAULT_PUBLIC_SETTINGS;
      }
    },
    staleTime: 60 * 1000,
  });
}
