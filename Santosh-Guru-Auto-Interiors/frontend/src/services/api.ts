import axios from 'axios';
import type { Categories, HealthResponse, Vehicle } from '../types';

// Relative URLs: Vite forwards /api to the backend in development.
const http = axios.create({ baseURL: '/api', timeout: 10000 });

export const api = {
  health: () => http.get<HealthResponse>('/health').then((r) => r.data),
  vehicles: () => http.get<Vehicle[]>('/vehicles').then((r) => r.data),
  categories: () => http.get<Categories>('/categories').then((r) => r.data),
};

/** Turns any thrown error into a short message for the user. */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Cannot reach the server. Is the backend running on port 4000?';
    const msg = (err.response.data as { error?: string })?.error;
    return msg ?? `Request failed (${err.response.status})`;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}
