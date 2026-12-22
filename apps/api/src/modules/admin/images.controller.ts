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
import { eq } from 'drizzle-orm';
import type { Request } from 'express';
import { Public, RequireRole } from '../../auth/decorators.js';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { uploadedImages } from '../../db/schema.js';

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
  @RequireRole('admin')
  @Post('admin/images')
  @ApiConsumes('image/webp', 'image/jpeg', 'image/png')
  async upload(@Req() request: Request): Promise<{ url: string }> {
    const content: unknown = request.body;
    const mimeType = Buffer.isBuffer(content) ? mimeTypeOf(content) : null;
    if (!mimeType) throw new BadRequestException('Підходять лише фото JPEG, PNG або WebP');
    return this.save(content as Buffer, mimeType);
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

  private async save(content: Buffer, mimeType: string): Promise<{ url: string }> {
    const [image] = await this.db.insert(uploadedImages).values({ content, mimeType }).returning({ id: uploadedImages.id });
    return { url: `/api/v1/files/${image!.id}` };
  }
}
