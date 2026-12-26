import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AccountExport, Audience, Measurements, Profile, ProfileUpdate } from '@alterwear/shared';
import { and, eq, sql } from 'drizzle-orm';
import type { Identity } from '../../auth/token-verifier.js';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { measurements, profiles } from '../../db/schema.js';
import { bookingTitle } from '../booking/infrastructure/postgres-booking.store.js';

const profileColumns = {
  id: profiles.id,
  email: profiles.email,
  fullName: profiles.fullName,
  phone: profiles.phone,
  wantsEmails: profiles.wantsEmails,
  role: profiles.role,
};

const measurementColumns = {
  height: measurements.height,
  chest: measurements.chest,
  waist: measurements.waist,
  hips: measurements.hips,
};

const measurementsOf = (profileId: string, audience: Audience) =>
  and(eq(measurements.profileId, profileId), eq(measurements.audience, audience));

type StoredProfile = Profile & { deletedAt: Date | null };
const withoutDeletedAt = ({ id, email, fullName, phone, wantsEmails, role }: StoredProfile): Profile => ({
  id,
  email,
  fullName,
  phone,
  wantsEmails,
  role,
});

@Injectable()
export class CustomersService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  /** Профіль з'являється під час першого запиту після реєстрації. */
  async findOrCreate({ issuedAt, ...identity }: Identity): Promise<Profile> {
    const existing = await this.find(identity.id);
    if (!existing) {
      await this.db.insert(profiles).values(identity).onConflictDoNothing();
    } else {
      const { deletedAt } = existing;
      if (!deletedAt) return this.promoteFirstAdmin(withoutDeletedAt(existing));
      // Старий токен видаленого акаунта ще якийсь час дійсний, але дані він не поверне.
      if (issuedAt <= deletedAt) throw new UnauthorizedException('Акаунт видалено');
      await this.db
        .update(profiles)
        .set({ ...identity, deletedAt: null })
        .where(eq(profiles.id, identity.id));
    }
    return this.promoteFirstAdmin(withoutDeletedAt((await this.find(identity.id))!));
  }

  async updateProfile(id: string, { fullName, phone, wantsEmails }: ProfileUpdate): Promise<Profile> {
    const [row] = await this.db
      .update(profiles)
      .set({ fullName, phone: phone || null, wantsEmails })
      .where(eq(profiles.id, id))
      .returning(profileColumns);
    return row!;
  }

  async export(profile: Profile): Promise<AccountExport> {
    const { rows } = await this.db.execute<Omit<AccountExport, 'profile'>>(sql`
      select
        (select to_jsonb(m) - 'profile_id' from measurements m where m.profile_id = ${profile.id} and m.audience = 'adult') as "measurements",
        (select to_jsonb(m) - 'profile_id' from measurements m where m.profile_id = ${profile.id} and m.audience = 'child') as "childMeasurements",
        (
          select coalesce(jsonb_agg(to_jsonb(b) - 'customer_id' || jsonb_build_object(
            'costume', ${bookingTitle},
            'review', (select to_jsonb(r) - 'moderated_by' from reviews r where r.booking_id = b.id),
            'requests', (select coalesce(jsonb_agg(to_jsonb(q) - 'decided_by'), '[]') from client_requests q where q.booking_id = b.id)
          ) order by b.id), '[]')
          from bookings b left join costumes c on c.id = b.costume_id where b.customer_id = ${profile.id}
        ) as "bookings",
        (
          select coalesce(jsonb_agg(c.title order by f.created_at), '[]')
          from favorites f join costumes c on c.id = f.costume_id where f.profile_id = ${profile.id}
        ) as "favorites",
        (
          select coalesce(jsonb_agg(to_jsonb(t) - 'customer_id' order by t.id), '[]')
          from tailoring_orders t where t.customer_id = ${profile.id}
        ) as "tailoring",
        (select coalesce(jsonb_agg(to_jsonb(l) - 'profile_id' order by l.id), '[]') from saved_looks l where l.profile_id = ${profile.id}) as "looks",
        (
          select coalesce(jsonb_agg(jsonb_build_object('title', n.title, 'text', n.body, 'createdAt', n.created_at) order by n.id), '[]')
          from notifications n where n.profile_id = ${profile.id}
        ) as "notifications"`);
    return { profile, ...rows[0]! };
  }

  /** Стирає особисті дані. Самі броні лишаються в обліку прокату, але вже без імені й контактів. */
  async deleteAccount(profile: Profile): Promise<void> {
    if (profile.role !== 'client') throw new ConflictException('Акаунт працівника видаляє адміністратор');
    await this.db.transaction(async (tx) => {
      // Те саме блокування бере бронювання, тож нова бронь не з'явиться посеред видалення.
      await tx.execute(sql`select 1 from profiles where id = ${profile.id} for no key update`);
      const { rows } = await tx.execute(sql`
        select 1 from bookings
        where customer_id = ${profile.id} and status in ('pending', 'confirmed', 'issued') limit 1`);
      if (rows.length > 0) throw new ConflictException('Спершу завершіть або скасуйте активні бронювання');
      for (const table of [sql`measurements`, sql`favorites`, sql`saved_looks`, sql`notifications`]) {
        await tx.execute(sql`delete from ${table} where profile_id = ${profile.id}`);
      }
      // Зшитий костюм лишається в прокаті, а мірки, побажання й фото-приклади зникають.
      await tx.execute(sql`
        update tailoring_orders set wishes = '', measurements = null, photos = '[]',
          status = case when status in ('review', 'offered') then 'cancelled' else status end
        where customer_id = ${profile.id}`);
      await tx.execute(sql`delete from uploaded_images where owner_id = ${profile.id}`);
      await tx
        .update(profiles)
        .set({ email: '', fullName: null, phone: null, deletedAt: new Date() })
        .where(eq(profiles.id, profile.id));
      // У хмарі вхід зберігає та сама база Supabase, тому разом із даними зникає й він.
      const { rows: auth } = await tx.execute<{ exists: boolean }>(sql`select to_regclass('auth.users') is not null as "exists"`);
      if (auth[0]!.exists) await tx.execute(sql`delete from auth.users where id = ${profile.id}`);
    });
  }

  async getMeasurements(profileId: string, audience: Audience): Promise<Measurements | null> {
    const [row] = await this.db.select(measurementColumns).from(measurements).where(measurementsOf(profileId, audience));
    return row ?? null;
  }

  async saveMeasurements(profileId: string, audience: Audience, values: Measurements): Promise<Measurements> {
    const [row] = await this.db
      .insert(measurements)
      .values({ profileId, audience, ...values })
      .onConflictDoUpdate({ target: [measurements.profileId, measurements.audience], set: { ...values, updatedAt: new Date() } })
      .returning(measurementColumns);
    return row!;
  }

  async deleteMeasurements(profileId: string, audience: Audience): Promise<void> {
    await this.db.delete(measurements).where(measurementsOf(profileId, audience));
  }

  /** Пошта з ADMIN_EMAIL отримує роль, поки в прокаті немає жодного адміністратора. */
  private async promoteFirstAdmin(profile: Profile): Promise<Profile> {
    const adminEmail = this.config.get<string>('ADMIN_EMAIL');
    if (!adminEmail || profile.role === 'admin' || profile.email.toLowerCase() !== adminEmail) return profile;
    const { rowCount } = await this.db.execute(sql`
      update profiles set role = 'admin'
      where id = ${profile.id} and not exists (select 1 from profiles where role = 'admin')`);
    return rowCount ? { ...profile, role: 'admin' } : profile;
  }

  private async find(id: string): Promise<StoredProfile | undefined> {
    const [row] = await this.db
      .select({ ...profileColumns, deletedAt: profiles.deletedAt })
      .from(profiles)
      .where(eq(profiles.id, id));
    return row;
  }
}
