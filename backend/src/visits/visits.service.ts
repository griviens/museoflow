import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertVisitDto } from './dto/upsert-visit.dto';
import { UpdateVisitDto } from './dto/update-visit.dto';

@Injectable()
export class VisitsService {
  constructor(private readonly prisma: PrismaService) {}

  listPublic() { return this.prisma.visitType.findMany({ where: { status: 'PUBLISHED' }, orderBy: { title: 'asc' }, select: { id: true, title: true, description: true, durationMinutes: true } }); }
  async getPublic(id: string) {
    const visit = await this.prisma.visitType.findFirst({ where: { id, status: 'PUBLISHED' }, select: { id: true, title: true, description: true, durationMinutes: true } });
    if (!visit) throw new NotFoundException();
    return visit;
  }
  listAdmin() { return this.prisma.visitType.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, title: true, description: true, durationMinutes: true, status: true } }); }
  create(dto: UpsertVisitDto) { return this.prisma.visitType.create({ data: { ...dto, status: 'DRAFT' }, select: { id: true, title: true, description: true, durationMinutes: true, status: true } }); }

  async update(id: string, dto: UpdateVisitDto) {
    if (!Object.values(dto).some((value) => value !== undefined)) throw new BadRequestException('Specificare almeno un campo da aggiornare');
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM visit_types WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.visitType.findUnique({ where: { id } });
      if (!current) throw new NotFoundException();
      if (current.status === 'ARCHIVED') throw new ConflictException('Una visita archiviata è terminale');
      const next = dto.status ?? current.status;
      const allowed = current.status === 'DRAFT' ? ['DRAFT', 'PUBLISHED', 'ARCHIVED'] : current.status === 'PUBLISHED' ? ['PUBLISHED', 'ARCHIVED'] : ['ARCHIVED'];
      if (!allowed.includes(next)) throw new ConflictException('Transizione visita non consentita');
      if (dto.durationMinutes !== undefined && dto.durationMinutes !== current.durationMinutes) {
        const slots = await tx.visitSlot.count({ where: { visitTypeId: id } });
        if (slots) throw new ConflictException('La durata non è modificabile dopo la configurazione delle fasce');
      }
      return tx.visitType.update({ where: { id }, data: dto, select: { id: true, title: true, description: true, durationMinutes: true, status: true } });
    });
  }
}
