import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { hashPassword } from '../../utils/password.js';
import { hashToken } from '../../utils/tokenHash.js';
import { UserModel } from '../user/user.model.js';
import { AuditLog } from '../auditLog/auditLog.model.js';
import { SetupState } from './setup.model.js';
import type { SetupAdminInput } from './setup.schemas.js';

function getConfiguredSetupToken(): string {
  const raw = process.env.SETUP_TOKEN !== undefined ? process.env.SETUP_TOKEN : env.SETUP_TOKEN;
  return (raw || '').trim();
}

function timingSafeTokenMatch(expected: string, provided: string): boolean {
  const expectedDigest = Buffer.from(hashToken(expected), 'hex');
  const providedDigest = Buffer.from(hashToken(provided), 'hex');
  return crypto.timingSafeEqual(expectedDigest, providedDigest);
}

export class SetupService {
  async getStatus(): Promise<{ needsSetup: boolean }> {
    const configuredToken = getConfiguredSetupToken();
    if (configuredToken.length < 32) {
      return { needsSetup: false };
    }
    const adminExists = await UserModel.exists({ role: 'admin', isDeleted: false });
    return { needsSetup: !adminExists };
  }

  async createFirstAdmin(input: SetupAdminInput, ip?: string) {
    const configuredToken = getConfiguredSetupToken();
    if (configuredToken.length < 32) {
      throw new AppError(404, 'NOT_FOUND', 'Setup is not available.');
    }

    const adminExistsBefore = await UserModel.exists({ role: 'admin', isDeleted: false });
    if (adminExistsBefore) {
      throw new AppError(404, 'NOT_FOUND', 'Setup is not available.');
    }

    if (!timingSafeTokenMatch(configuredToken, input.setupToken)) {
      throw new AppError(403, 'FORBIDDEN', 'Invalid setup token.');
    }

    // Atomic single-document claim to prevent concurrent setup races
    let claimedDoc = null;
    try {
      claimedDoc = await SetupState.findOneAndUpdate(
        { key: 'initial_admin', claimed: false },
        { $set: { claimed: true, claimedAt: new Date() } },
        { upsert: true, returnDocument: 'after' }
      );
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        throw new AppError(404, 'NOT_FOUND', 'Setup is not available.');
      }
      throw err;
    }

    if (!claimedDoc) {
      throw new AppError(404, 'NOT_FOUND', 'Setup is not available.');
    }

    try {
      const adminExistsNow = await UserModel.exists({ role: 'admin', isDeleted: false });
      if (adminExistsNow) {
        throw new AppError(404, 'NOT_FOUND', 'Setup is not available.');
      }

      const existingEmail = await UserModel.findOne({ email: input.email, isDeleted: false });
      if (existingEmail) {
        throw new AppError(409, 'CONFLICT', 'An account with this email address already exists.');
      }

      const passwordHash = await hashPassword(input.password);
      const user = await UserModel.create({
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'admin',
        status: 'active',
        emailVerified: true,
        isDemo: false,
        failedLogins: 0,
        refreshTokenHashes: [],
      });

      await AuditLog.create({
        actorId: user._id,
        role: 'admin',
        action: 'SETUP_ADMIN_CREATED',
        entityType: 'User',
        entityId: user._id.toString(),
        ip,
        meta: { firstAdmin: true },
        at: new Date(),
      });

      return {
        user: {
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          emailVerified: user.emailVerified,
        },
      };
    } catch (err) {
      // Release claim only if no admin was created and failure was a validation/conflict error
      const adminExistsAfter = await UserModel.exists({ role: 'admin', isDeleted: false });
      if (!adminExistsAfter) {
        await SetupState.deleteOne({ key: 'initial_admin' }).catch(() => {});
      }
      throw err;
    }
  }
}

export const setupService = new SetupService();
