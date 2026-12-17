import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { dateRange, museumDateForInstant, isValidCalendarDate } from '../slots/time.util';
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
function dateText(value: Date) { return value.toISOString().slice(0, 10); }
function visitDto<T extends VisitRecord>(visit: T) {
  return { ...visit, availabilityStartDate: dateText(visit.availabilityStartDate), availabilityEndDate: dateText(visit.availabilityEndDate) };
}
function assertDateRange(from: string, to: string) {
  if (!isValidCalendarDate(from) || !isValidCalendarDate(to) || from > to) {
    throw new BadRequestException('Il range disponibilità deve contenere date ISO valide e una fine non precedente all’inizio');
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
    assertDateRange(dto.availabilityStartDate, dto.availabilityEndDate);
    const visit = await this.prisma.visitType.create({
      data: {
        title: dto.title,
        description: dto.description,
        durationMinutes: dto.durationMinutes,
        availabilityStartDate: new Date(`${dto.availabilityStartDate}T00:00:00.000Z`),
        availabilityEndDate: new Date(`${dto.availabilityEndDate}T00:00:00.000Z`),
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

      if (current.status === 'DRAFT' && next === 'PUBLISHED') {
        const range = dateRange(dateText(current.availabilityStartDate), dateText(current.availabilityEndDate));
        const availableSlot = range && await tx.visitSlot.findFirst({
          where: { visitTypeId: id, status: 'OPEN', startsAt: { gte: range.start, lt: range.end, gt: new Date() } },
          select: { id: true },
        });
        if (!availableSlot) throw new ConflictException('Programma almeno una fascia futura e aperta nel range prima di pubblicare');
      }

      const availabilityStartDate = dto.availabilityStartDate ?? dateText(current.availabilityStartDate);
      const availabilityEndDate = dto.availabilityEndDate ?? dateText(current.availabilityEndDate);
      if (dto.availabilityStartDate !== undefined || dto.availabilityEndDate !== undefined) {
        assertDateRange(availabilityStartDate, availabilityEndDate);
        const slots = await tx.visitSlot.findMany({ where: { visitTypeId: id, startsAt: { gt: new Date() } }, select: { startsAt: true } });
        const outside = slots.some((slot) => {
          const slotDate = museumDateForInstant(slot.startsAt);
          return slotDate < availabilityStartDate || slotDate > availabilityEndDate;
        });
        if (outside) throw new ConflictException('Il range deve includere tutte le fasce già configurate');
      }

      if (dto.durationMinutes !== undefined && dto.durationMinutes !== current.durationMinutes) {
        const slots = await tx.visitSlot.count({ where: { visitTypeId: id } });
        if (slots) throw new ConflictException('La durata non è modificabile dopo la configurazione delle fasce');
      }

      const data: Prisma.VisitTypeUpdateInput = { status: dto.status };
      if (dto.title !== undefined) data.title = dto.title;
      if (dto.description !== undefined) data.description = dto.description;
      if (dto.durationMinutes !== undefined) data.durationMinutes = dto.durationMinutes;
      if (dto.availabilityStartDate !== undefined) data.availabilityStartDate = new Date(`${availabilityStartDate}T00:00:00.000Z`);
      if (dto.availabilityEndDate !== undefined) data.availabilityEndDate = new Date(`${availabilityEndDate}T00:00:00.000Z`);
      const updated = await tx.visitType.update({ where: { id }, data, select: visitSelect });
      return visitDto(updated);
    });
  }
}
