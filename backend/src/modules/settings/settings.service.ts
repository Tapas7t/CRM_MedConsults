import { Settings, type ISettings } from './settings.model.js';
import { AuditLog } from '../auditLog/auditLog.model.js';
import { type IUserDocument } from '../user/user.model.js';
import type { UpdateSettingsInput } from './settings.schemas.js';
import { env } from '../../config/env.js';

const DEFAULT_SETTINGS: ISettings = {
  clinicName: 'MedConsults Clinic',
  address: '101, Prestige Medical Centre, Turner Road, Bandra West, Mumbai 400050',
  phone: '+91 98201 22334',
  email: 'contact@medconsults.example',
  workingHours: 'Monday - Saturday: 09:00 AM - 08:00 PM, Sunday: Closed',
  cancellationWindowHours: 2,
  maxBookingDaysAhead: 30,
};

let cachedSettings: ISettings | null = null;
let lastFetchedTime = 0;
const CACHE_TTL_MS = 60 * 1000;

export class SettingsService {
  /**
   * Returns cached clinic settings, refreshing every 60s at most.
   */
  async getCachedClinicSettings(): Promise<ISettings> {
    const now = Date.now();
    if (cachedSettings && now - lastFetchedTime < CACHE_TTL_MS) {
      return cachedSettings;
    }

    try {
      let settings = await Settings.findOne();
      if (!settings) {
        settings = await Settings.create(DEFAULT_SETTINGS);
      }
      cachedSettings = settings.toObject();
      lastFetchedTime = now;
      return cachedSettings!;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  /**
   * Public: returns only clinicName, address, phone, workingHours, demoEnabled.
   */
  async getPublicSettings() {
    const settings = await this.getCachedClinicSettings();
    const isDemoEnabled =
      process.env.DEMO_MODE !== undefined
        ? process.env.DEMO_MODE.toLowerCase() === 'true' || process.env.DEMO_MODE === '1'
        : Boolean(env.DEMO_MODE);
    return {
      clinicName: settings.clinicName,
      address: settings.address,
      phone: settings.phone,
      workingHours: settings.workingHours,
      demoEnabled: isDemoEnabled,
    };
  }

  /**
   * Admin: returns complete settings document.
   */
  async getSettings() {
    return await this.getCachedClinicSettings();
  }

  /**
   * Admin: updates clinic settings and audit logs the change.
   */
  async updateSettings(input: UpdateSettingsInput, actor: IUserDocument, ip?: string) {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ ...DEFAULT_SETTINGS, ...input });
    } else {
      Object.assign(settings, input);
      await settings.save();
    }

    cachedSettings = settings.toObject();
    lastFetchedTime = Date.now();

    await AuditLog.create({
      actorId: actor._id,
      role: actor.role,
      action: 'SETTINGS_UPDATED',
      entityType: 'Settings',
      entityId: settings._id.toString(),
      ip,
      meta: input,
      at: new Date(),
    });

    return settings;
  }

  /**
   * For testing cache invalidation.
   */
  clearCache() {
    cachedSettings = null;
    lastFetchedTime = 0;
  }
}

export const settingsService = new SettingsService();
