export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL!;
export const API_URL = process.env.EXPO_PUBLIC_API_URL!;

export interface NavState {
  url: string;
  canGoBack: boolean;
}
