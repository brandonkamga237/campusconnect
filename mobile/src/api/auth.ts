import { request } from './client';
import type { Photo } from './photo';
import type { FaceTemplate, Me, Page, Role, TokenResponse, User, UserStatus } from './types';

const BASE = '/api/auth';
const post = <T>(path: string, body: unknown) =>
  request<T>(BASE + path, { method: 'POST', body, auth: false });

function imageForm(photo: Photo, extra: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  form.append('image', photo as Blob);
  return form;
}

export const authApi = {
  register: (email: string, password: string) => post<User>('/register', { email, password }),
  verifyEmail: (token: string) => post<void>('/verify-email', { token }),
  resendVerification: (email: string) => post<void>('/verify-email/resend', { email }),
  login: (email: string, password: string) => post<TokenResponse>('/login', { email, password }),
  loginWithFace: (email: string, image: Photo) =>
    request<TokenResponse>(`${BASE}/login/face`, { method: 'POST', form: imageForm(image, { email }), auth: false }),
  logout: (refreshToken: string) => post<void>('/logout', { refreshToken }),
  forgotPassword: (email: string) => post<void>('/password/forgot', { email }),
  resetPassword: (token: string, newPassword: string) => post<void>('/password/reset', { token, newPassword }),

  me: () => request<Me>(`${BASE}/me`),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>(`${BASE}/me/password`, { method: 'PUT', body: { currentPassword, newPassword } }),
  faces: () => request<FaceTemplate[]>(`${BASE}/me/face`),
  enrollFace: (image: Photo) =>
    request<FaceTemplate>(`${BASE}/me/face`, { method: 'POST', form: imageForm(image) }),
  deleteFaces: () => request<void>(`${BASE}/me/face`, { method: 'DELETE' }),

  users: (query: { role?: string; status?: string; q?: string; page?: number; size?: number }) =>
    request<Page<User>>(`${BASE}/users`, { query }),
  createUser: (body: { email: string; password: string; roles: Role[] }) =>
    request<User>(`${BASE}/users`, { method: 'POST', body }),
  updateUser: (id: string, body: { status?: UserStatus; roles?: Role[] }) =>
    request<User>(`${BASE}/users/${id}`, { method: 'PATCH', body }),
};
