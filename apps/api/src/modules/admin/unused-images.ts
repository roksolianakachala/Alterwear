import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/** Фото й моделі, які вже ніде не використовуються. Свіжі не чіпаємо: форму з ними ще можуть зберегти. */
export async function deleteUnusedImages(tx: DatabaseExecutor): Promise<void> {
  await tx.execute(sql`
    delete from uploaded_images u
    where u.created_at < now() - interval '1 day'
      and not exists (select 1 from media_assets m where m.url = '/api/v1/files/' || u.id)
      and not exists (select 1 from tailoring_orders t where t.photos ? ('/api/v1/files/' || u.id))`);
}
