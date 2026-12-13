import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { createAdmin } from '../scripts/createAdmin.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { comparePassword } from '../src/utils/password.js';

describe('createAdmin Script', () => {
  const originalAdminEmail = process.env.ADMIN_EMAIL;
  const originalAdminPassword = process.env.ADMIN_PASSWORD;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalAdminEmail !== undefined) {
      process.env.ADMIN_EMAIL = originalAdminEmail;
    } else {
      delete process.env.ADMIN_EMAIL;
    }
    if (originalAdminPassword !== undefined) {
      process.env.ADMIN_PASSWORD = originalAdminPassword;
    } else {
      delete process.env.ADMIN_PASSWORD;
    }
  });

  it('throws when ADMIN_EMAIL or ADMIN_PASSWORD is missing', async () => {
    await expect(createAdmin()).rejects.toThrow(/ADMIN_EMAIL and ADMIN_PASSWORD/i);

    process.env.ADMIN_EMAIL = 'admin@clinic.example';
    await expect(createAdmin()).rejects.toThrow(/ADMIN_EMAIL and ADMIN_PASSWORD/i);
  });

  it('rejects a weak password that violates existing password rules', async () => {
    process.env.ADMIN_EMAIL = 'admin@clinic.example';
    process.env.ADMIN_PASSWORD = 'weak';

    await expect(createAdmin()).rejects.toThrow(/at least 8 characters/i);

    process.env.ADMIN_PASSWORD = 'alllowercase1!';
    await expect(createAdmin()).rejects.toThrow(/uppercase/i);

    process.env.ADMIN_PASSWORD = 'NoSpecialChar1';
    await expect(createAdmin()).rejects.toThrow(/special character/i);
  });

  it('creates a verified, active admin user, hashes the password, and prints only the email', async () => {
    process.env.ADMIN_EMAIL = 'Admin.Owner@Clinic.Example';
    process.env.ADMIN_PASSWORD = 'StrongPassword@123';

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await createAdmin();

    expect(result).toBe('admin.owner@clinic.example');
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith('admin.owner@clinic.example');

    const user = await UserModel.findOne({ email: 'admin.owner@clinic.example' });
    expect(user).not.toBeNull();
    expect(user?.role).toBe('admin');
    expect(user?.status).toBe('active');
    expect(user?.emailVerified).toBe(true);
    expect(user?.passwordHash).not.toBe('StrongPassword@123');
    expect(await comparePassword('StrongPassword@123', user!.passwordHash)).toBe(true);
  });

  it('refuses to run if an admin already exists unless --force is passed', async () => {
    process.env.ADMIN_EMAIL = 'first.admin@clinic.example';
    process.env.ADMIN_PASSWORD = 'StrongPassword@123';

    vi.spyOn(console, 'log').mockImplementation(() => {});
    await createAdmin();

    process.env.ADMIN_EMAIL = 'second.admin@clinic.example';
    process.env.ADMIN_PASSWORD = 'AnotherStrong@123';

    await expect(createAdmin()).rejects.toThrow(/already exists/i);

    const secondEmail = await createAdmin({ force: true });
    expect(secondEmail).toBe('second.admin@clinic.example');

    const admins = await UserModel.find({ role: 'admin', isDeleted: false });
    expect(admins).toHaveLength(2);
  });

  it('updates an existing user with the same email when --force is passed', async () => {
    process.env.ADMIN_EMAIL = 'admin@clinic.example';
    process.env.ADMIN_PASSWORD = 'FirstPassword@123';

    vi.spyOn(console, 'log').mockImplementation(() => {});
    await createAdmin();

    process.env.ADMIN_PASSWORD = 'UpdatedPassword@456';
    await createAdmin({ force: true });

    const user = await UserModel.findOne({ email: 'admin@clinic.example' });
    expect(user).not.toBeNull();
    expect(user?.role).toBe('admin');
    expect(user?.status).toBe('active');
    expect(user?.emailVerified).toBe(true);
    expect(await comparePassword('UpdatedPassword@456', user!.passwordHash)).toBe(true);
  });
});
