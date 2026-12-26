import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Profile } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import type { Request } from 'express';
import { CurrentUser, Public, RequireRole } from '../../auth/decorators.js';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { uploadedImages } from '../../db/schema.js';

const MAX_PHOTOS_PER_DAY = 20;

/** Тип визначаємо за вмістом: заголовок запиту може збрехати. */
function mimeTypeOf(file: Buffer): string | null {
  if (file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (file.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png';
  if (file.toString('latin1', 0, 4) === 'RIFF' && file.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** Двійковий glTF другої версії: у заголовку записано і формат, і повну довжину файлу. */
const isModel = (file: Buffer) =>
  file.length > 20 &&
  file.toString('latin1', 0, 4) === 'glTF' &&
  file.readUInt32LE(4) === 2 &&
  file.readUInt32LE(8) === file.length;

@ApiTags('Фото')
@Controller()
export class ImagesController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Public()
  @Get('files/:id')
  // Файл ніколи не змінюється, а сайт живе на іншому домені, ніж сервер.
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async read(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const [image] = await this.db.select().from(uploadedImages).where(eq(uploadedImages.id, id));
    if (!image) throw new NotFoundException('Такого файлу немає');
    return new StreamableFile(image.content, { type: image.mimeType });
  }

  @ApiBearerAuth()
  @RequireRole('manager')
  @Post('admin/images')
  @ApiConsumes('image/webp', 'image/jpeg', 'image/png')
  upload(@Req() request: Request): Promise<{ url: string }> {
    return this.savePhoto(request.body);
  }

  /** Приклад до заявки на пошиття. */
  @ApiBearerAuth()
  @Post('tailoring/photos')
  @ApiConsumes('image/webp', 'image/jpeg', 'image/png')
  async uploadExample(@CurrentUser() user: Profile, @Req() request: Request): Promise<{ url: string }> {
    const { rows } = await this.db.execute<{ count: number }>(sql`
      select count(*)::int as count from uploaded_images where owner_id = ${user.id} and created_at > now() - interval '1 day'`);
    if (rows[0]!.count >= MAX_PHOTOS_PER_DAY) throw new BadRequestException('Забагато фото за день. Спробуйте завтра.');
    return this.savePhoto(request.body, user.id);
  }

  @ApiBearerAuth()
  @RequireRole('admin')
  @Post('admin/models')
  @ApiConsumes('model/gltf-binary')
  async uploadModel(@Req() request: Request): Promise<{ url: string }> {
    const content: unknown = request.body;
    if (!Buffer.isBuffer(content) || !isModel(content)) throw new BadRequestException('Підходить лише 3D-модель у форматі GLB');
    return this.save(content, 'model/gltf-binary');
  }

  private savePhoto(content: unknown, ownerId?: string): Promise<{ url: string }> {
    const mimeType = Buffer.isBuffer(content) ? mimeTypeOf(content) : null;
    if (!mimeType) throw new BadRequestException('Підходять лише фото JPEG, PNG або WebP');
    return this.save(content as Buffer, mimeType, ownerId);
  }

  private async save(content: Buffer, mimeType: string, ownerId?: string): Promise<{ url: string }> {
    const [image] = await this.db.insert(uploadedImages).values({ content, mimeType, ownerId }).returning({ id: uploadedImages.id });
    return { url: `/api/v1/files/${image!.id}` };
  }
}
