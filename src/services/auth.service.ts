/**
 * Authentication Service
 * Handles login, logout, register, and token management
 */

import { api } from './api';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name?: string;
  role?: 'student' | 'admin';
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: {
    id: number;
    email: string;
    name?: string;
    role: 'admin' | 'student' | 'faculty' | 'public';
    department?: string;
  };
}

/**
 * Login user
 */
export const login = async (credentials: LoginCredentials): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/auth/login', credentials);
  
  // Store token and user in localStorage
  if (response.token) {
    localStorage.setItem('auth_token', response.token);
    localStorage.setItem('auth_user', JSON.stringify(response.user));
  }
  
  return response;
};

/**
 * Login with Google
 */
export const googleLogin = async (idToken: string): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/auth/google', { idToken });
  
  // Store token and user in localStorage
  if (response.token) {
    localStorage.setItem('auth_token', response.token);
    localStorage.setItem('auth_user', JSON.stringify(response.user));
  }
  
  return response;
};

/**
 * Register new user
 */
export const register = async (data: RegisterData): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/auth/register', data);
  
  // Store token and user in localStorage
  if (response.token) {
    localStorage.setItem('auth_token', response.token);
    localStorage.setItem('auth_user', JSON.stringify(response.user));
  }
  
  return response;
};

/**
 * Logout user
 */
export const logout = async (): Promise<void> => {
  try {
    await api.post('/auth/logout');
  } catch (error) {
    console.error('Logout error:', error);
  } finally {
    // Clear local storage
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  }
};

/**
 * Get current user
 */
export interface User {
  id: number;
  email: string;
  name?: string;
  role: 'admin' | 'student' | 'faculty' | 'public';
  department?: string;
}

export const getCurrentUser = (): User | null => {
  const userStr = localStorage.getItem('auth_user');
  return userStr ? JSON.parse(userStr) : null;
};

/**
 * Check if user is authenticated
 */
export const isAuthenticated = (): boolean => {
  return !!localStorage.getItem('auth_token');
};

/**
 * Get user role
 */
export const getUserRole = (): string | null => {
  const user = getCurrentUser();
  return user?.role || null;
};

/**
 * Check if user has specific role
 */
export const hasRole = (role: string): boolean => {
  const userRole = getUserRole();
  return userRole === role;
};

/**
 * Get auth token
 */
export const getToken = (): string | null => {
  return localStorage.getItem('auth_token');
};

export const authService = {
  login,
  googleLogin,
  register,
  logout,
  getCurrentUser,
  isAuthenticated,
  getUserRole,
  hasRole,
  getToken,
};

export default authService;
