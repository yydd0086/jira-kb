import { authService } from '../services/authService';
import { describe, test, expect, beforeAll } from '@jest/globals';

// Mock database functions
jest.mock('../db/database', () => ({
  getOne: jest.fn(),
  getAll: jest.fn(),
  query: jest.fn()
}));

import { getOne, getAll, query } from '../db/database';

describe('AuthService', () => {
  beforeAll(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    test('should register a new user successfully', async () => {
      (getOne as jest.Mock).mockReturnValueOnce(null); // No existing user
      (query as jest.Mock).mockReturnValueOnce({
        rows: [{ id: 'test-id', username: 'testuser', email: 'test@test.com', role: 'editor' }]
      });

      const result = await authService.register('testuser', 'test@test.com', 'password123');

      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('user');
      expect(result.user.username).toBe('testuser');
    });

    test('should throw error for existing user', async () => {
      (getOne as jest.Mock).mockReturnValueOnce({ id: 'existing-id' });

      await expect(authService.register('testuser', 'test@test.com', 'password123'))
        .rejects.toThrow('User already exists');
    });

    test('should throw error for invalid email', async () => {
      await expect(authService.register('testuser', 'invalid-email', 'password123'))
        .rejects.toThrow('Invalid email format');
    });

    test('should throw error for short password', async () => {
      await expect(authService.register('testuser', 'test@test.com', '123'))
        .rejects.toThrow('Password must be at least 6 characters');
    });
  });

  describe('login', () => {
    test('should throw error for invalid email', async () => {
      (getOne as jest.Mock).mockReturnValueOnce(null);

      await expect(authService.login('wrong@test.com', 'password123'))
        .rejects.toThrow('Invalid credentials');
    });
  });

  describe('verifyToken', () => {
    test('should throw error for invalid token', () => {
      expect(() => authService.verifyToken('invalid-token')).toThrow();
    });
  });
});
