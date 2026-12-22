import { Inject, Injectable } from '@nestjs/common';
import type { Measurements, Profile } from '@alterwear/shared';
import { eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { measurements, profiles } from '../../db/schema.js';

const profileColumns = {
  id: profiles.id,
  email: profiles.email,
  fullName: profiles.fullName,
  role: profiles.role,
};

const measurementColumns = {
  height: measurements.height,
  chest: measurements.chest,
  waist: measurements.waist,
  hips: measurements.hips,
};

@Injectable()
export class CustomersService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Профіль з'являється під час першого запиту після реєстрації. */
  async findOrCreate(identity: { id: string; email: string; fullName: string | null }): Promise<Profile> {
    const existing = await this.find(identity.id);
    if (existing) return existing;
    await this.db.insert(profiles).values(identity).onConflictDoNothing();
    return (await this.find(identity.id))!;
  }

  async getMeasurements(profileId: string): Promise<Measurements | null> {
    const [row] = await this.db.select(measurementColumns).from(measurements).where(eq(measurements.profileId, profileId));
    return row ?? null;
  }

  async saveMeasurements(profileId: string, values: Measurements): Promise<Measurements> {
    const [row] = await this.db
      .insert(measurements)
      .values({ profileId, ...values })
      .onConflictDoUpdate({ target: measurements.profileId, set: { ...values, updatedAt: new Date() } })
      .returning(measurementColumns);
    return row!;
  }

  async deleteMeasurements(profileId: string): Promise<void> {
    await this.db.delete(measurements).where(eq(measurements.profileId, profileId));
  }

  private async find(id: string): Promise<Profile | undefined> {
    const [row] = await this.db.select(profileColumns).from(profiles).where(eq(profiles.id, id));
    return row;
  }
}
