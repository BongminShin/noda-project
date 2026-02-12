import Constants from 'expo-constants';

const devServer =
  Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${devServer}:4000/api/v1`;

export const POLL_INTERVAL_MS = 3000;
