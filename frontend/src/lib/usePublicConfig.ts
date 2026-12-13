import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { ApiSuccessResponse } from '../types';

export interface PublicConfig {
  demoMode: boolean;
}

export function usePublicConfig() {
  return useQuery({
    queryKey: ['publicConfig'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<PublicConfig>>('/config/public');
      return res.data.data;
    },
    staleTime: Infinity,
    retry: 1,
  });
}
