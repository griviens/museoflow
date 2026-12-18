import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertVisitDto } from './dto/upsert-visit.dto';
import { UpdateVisitDto } from './dto/update-visit.dto';

const visitSelect = {
  id: true,
  title: true,
  description: true,
  durationMinutes: true,
  availabilityStartDate: true,
  availabilityEndDate: true,
  status: true,
} as const;

type VisitRecord = Prisma.VisitTypeGetPayload<{ select: typeof visitSelect }>;
function visitDto<T extends VisitRecord>(visit: T) {
  const { availabilityStartDate, availabilityEndDate, ...rest } = visit;
  return { ...rest, availableFrom: availabilityStartDate.toISOString(), availableUntil: availabilityEndDate.toISOString() };
}
function assertDateRange(from: string, until: string) {
  const start = new Date(from);
  const end = new Date(until);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end) {
    throw new BadRequestException('Il range disponibilità deve avere timestamp validi e fine successiva all’inizio');
  }
}

@Injectable()
export class VisitsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic() {
    const visits = await this.prisma.visitType.findMany({ where: { status: 'PUBLISHED' }, orderBy: { title: 'asc' }, select: visitSelect });
    return visits.map(visitDto);
  }

  async getPublic(id: string) {
    const visit = await this.prisma.visitType.findFirst({ where: { id, status: 'PUBLISHED' }, select: visitSelect });
    if (!visit) throw new NotFoundException();
    return visitDto(visit);
  }

  async listAdmin() {
    const visits = await this.prisma.visitType.findMany({ orderBy: { createdAt: 'desc' }, select: visitSelect });
    return visits.map(visitDto);
  }

  async create(dto: UpsertVisitDto) {
    assertDateRange(dto.availableFrom, dto.availableUntil);
    const visit = await this.prisma.visitType.create({
      data: {
        title: dto.title,
        description: dto.description,
        durationMinutes: dto.durationMinutes,
        availabilityStartDate: new Date(dto.availableFrom),
        availabilityEndDate: new Date(dto.availableUntil),
        status: 'DRAFT',
      },
      select: visitSelect,
    });
    return visitDto(visit);
  }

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

      const availabilityStartDate = dto.availableFrom ? new Date(dto.availableFrom) : current.availabilityStartDate;
      const availabilityEndDate = dto.availableUntil ? new Date(dto.availableUntil) : current.availabilityEndDate;
      if (dto.availableFrom !== undefined || dto.availableUntil !== undefined) {
        assertDateRange(availabilityStartDate.toISOString(), availabilityEndDate.toISOString());
        const slots = await tx.visitSlot.findMany({ where: { visitTypeId: id, startsAt: { gt: new Date() } }, select: { startsAt: true, endsAt: true } });
        if (slots.some((slot) => slot.startsAt < availabilityStartDate || slot.endsAt > availabilityEndDate)) {
          throw new ConflictException('Il range deve includere integralmente tutte le fasce future già configurate');
        }
      }

      if (current.status === 'DRAFT' && next === 'PUBLISHED') {
        const availableSlot = await tx.visitSlot.findFirst({
          where: { visitTypeId: id, status: 'OPEN', startsAt: { gte: availabilityStartDate, gt: new Date() }, endsAt: { lte: availabilityEndDate } },
          select: { id: true },
        });
        if (!availableSlot) throw new ConflictException('Programma almeno una fascia futura e aperta nel range prima di pubblicare');
      }

      if (dto.durationMinutes !== undefined && dto.durationMinutes !== current.durationMinutes) {
        const slots = await tx.visitSlot.count({ where: { visitTypeId: id } });
        if (slots) throw new ConflictException('La durata non è modificabile dopo la configurazione delle fasce');
      }

      const data: Prisma.VisitTypeUpdateInput = { status: dto.status };
      if (dto.title !== undefined) data.title = dto.title;
      if (dto.description !== undefined) data.description = dto.description;
      if (dto.durationMinutes !== undefined) data.durationMinutes = dto.durationMinutes;
      if (dto.availableFrom !== undefined) data.availabilityStartDate = availabilityStartDate;
      if (dto.availableUntil !== undefined) data.availabilityEndDate = availabilityEndDate;
      const updated = await tx.visitType.update({ where: { id }, data, select: visitSelect });
      return visitDto(updated);
    });
  }
}
