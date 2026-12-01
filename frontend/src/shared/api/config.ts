export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '/api/v1';

export const USE_MOCK_API: boolean =
  import.meta.env.VITE_USE_MOCK_API === 'true';
