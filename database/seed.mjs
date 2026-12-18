import { createRequire } from 'node:module';
const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');
const prisma = new PrismaClient();
const resetDemo = process.argv.includes('--reset-demo');
const roles = [
  { role: 'ADMIN', prefix: 'ADMIN' },
  { role: 'OPERATOR', prefix: 'OPERATOR' },
  { role: 'VISITOR', prefix: 'VISITOR' },
];
const guidedVisits = [
  {
    title: 'Capolavori e storie della collezione',
    description: 'Un percorso introduttivo tra le opere più rappresentative del museo. La guida accompagna il gruppo nella lettura delle immagini, dei materiali e delle storie che hanno attraversato le diverse epoche.',
    durationMinutes: 60,
  },
  {
    title: 'Tracce del mondo antico',
    description: 'Reperti, oggetti d’uso quotidiano e testimonianze archeologiche raccontano come vivevano le comunità del territorio. La visita mette in relazione i ritrovamenti con i luoghi e i paesaggi da cui provengono.',
    durationMinutes: 75,
  },
  {
    title: 'Leggere un dipinto: materia, luce e colore',
    description: 'Un itinerario dedicato alla pittura e alle sue tecniche. Osservando dettagli, supporti e scelte cromatiche, si scopre come gli artisti costruiscono una scena e guidano lo sguardo.',
    durationMinutes: 50,
  },
  {
    title: 'Il museo in famiglia',
    description: 'Una visita partecipata per adulti e bambini, con soste di osservazione e piccole domande da condividere. Il percorso avvicina alle collezioni attraverso racconti e dettagli da cercare nelle sale.',
    durationMinutes: 45,
  },
  {
    title: 'Come si conserva un’opera',
    description: 'Un’introduzione al lavoro di conservazione preventiva. Si parla di luce, umidità, movimentazione e cura delle superfici per capire come il museo protegge le opere nel tempo.',
    durationMinutes: 55,
  },
  {
    title: 'Architettura e accessibilità del museo',
    description: 'Un percorso tra spazi, allestimenti e scelte architettoniche. La visita mostra come l’edificio dialoga con le collezioni e come orientamento, soste e accessibilità contribuiscono all’esperienza di visita.',
    durationMinutes: 50,
  },
];

function romeLocalDateTimeToUtc(date, hour, minute) {
  const [year, month, day] = date.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  let guess = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, Number(part.value)]));
    guess += target - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  }
  return new Date(guess);
}

function futureRomeDate(daysAhead) {
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = formatter.format(new Date());
  const noonUtc = new Date(`${today}T12:00:00Z`);
  noonUtc.setUTCDate(noonUtc.getUTCDate() + daysAhead);
  return formatter.format(noonUtc);
}
async function applySeed(db) {
  for (const { role, prefix } of roles) {
    const email = process.env[`${prefix}_EMAIL`]?.trim().toLowerCase();
    const displayName = process.env[`${prefix}_DISPLAY_NAME`]?.trim();
    const password = process.env[`${prefix}_PASSWORD`];
    if (!email && !displayName && !password) continue;
    if (!email || !displayName || !password || password.length < 12) {
      throw new Error(`${prefix}: configurare EMAIL, DISPLAY_NAME e PASSWORD (minimo 12 caratteri) insieme`);
    }
    let existing = await db.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (!existing && email.endsWith('@localhost.it')) {
      const previousAddress = email.replace(/@localhost\.it$/i, '@localhost.invalid');
      const previousAccount = await db.user.findFirst({
        where: { email: { equals: previousAddress, mode: 'insensitive' }, role },
      });
      if (previousAccount) {
        existing = await db.user.update({
          where: { id: previousAccount.id },
          data: { email, displayName, isActive: true },
        });
        console.log(`${role} aggiornato all’indirizzo ${email}`);
      }
    }
    if (existing) {
      const samePassword = await argon2.verify(existing.passwordHash, password).catch(() => false);
      const data = {};
      if (existing.email !== email) data.email = email;
      if (existing.displayName !== displayName) data.displayName = displayName;
      if (existing.role !== role) data.role = role;
      if (!existing.isActive) data.isActive = true;
      if (!samePassword) data.passwordHash = await argon2.hash(password, { type: argon2.argon2id });
      if (Object.keys(data).length) await db.user.update({ where: { id: existing.id }, data });
      console.log(`${role} verificato: ${email}`);
    } else {
      const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
      await db.user.create({ data: { email, displayName, passwordHash, role } });
      console.log(`${role} creato: ${email}`);
    }
  }

  // Archivia solo fixture note dei collaudi precedenti. Prenotazioni e storico restano intatti.
  const legacyDemoTitles = ['Smoke %', 'UI %', 'Collaudo Incremento %', 'Visita di prova Smart Booking'];
  for (const title of legacyDemoTitles) {
    await db.visitType.updateMany({
      where: { title: { startsWith: title.endsWith('%') ? title.slice(0, -1) : title }, status: 'PUBLISHED' },
      data: { status: 'ARCHIVED' },
    });
  }

  const visits = [];
  const availabilityStartDate = new Date(`${futureRomeDate(1)}T00:00:00.000Z`);
  const endExclusive = futureRomeDate(13);
  const availabilityEndDate = new Date(`${endExclusive}T00:00:00.000Z`);
  for (const visit of guidedVisits) {
    const existing = await db.visitType.findFirst({ where: { title: visit.title } });
    const saved = existing
      ? await db.visitType.update({ where: { id: existing.id }, data: { ...visit, availabilityStartDate, availabilityEndDate, status: 'PUBLISHED' } })
      : await db.visitType.create({ data: { ...visit, availabilityStartDate, availabilityEndDate, status: 'PUBLISHED' } });
    visits.push(saved);
  }

  let createdSlots = 0;
  for (const visit of visits) {
    for (const dayOffset of [1, 3, 5, 7, 9, 12]) {
      const date = futureRomeDate(dayOffset);
      for (const [hour, minute] of [[10, 30], [14, 30]]) {
        const startsAt = romeLocalDateTimeToUtc(date, hour, minute);
        const existing = await db.visitSlot.findUnique({
          where: { visitTypeId_startsAt: { visitTypeId: visit.id, startsAt } },
        });
        if (!existing) {
          const endsAt = new Date(startsAt.getTime() + visit.durationMinutes * 60_000);
          await db.visitSlot.create({ data: { visitTypeId: visit.id, startsAt, endsAt, capacity: 15, status: 'OPEN' } });
          createdSlots += 1;
        }
      }
    }
  }
  console.log(`Seed MuseoFlow completato: ${guidedVisits.length} visite curate, ${createdSlots} nuove fasce.`);
}

try {
  if (resetDemo) {
    const retainedEmails = roles.map(({ prefix }) => process.env[`${prefix}_EMAIL`]?.trim().toLowerCase());
    for (const { prefix } of roles) {
      const email = process.env[`${prefix}_EMAIL`]?.trim();
      const displayName = process.env[`${prefix}_DISPLAY_NAME`]?.trim();
      const password = process.env[`${prefix}_PASSWORD`];
      if (!email || !displayName || !password || password.length < 12) {
        throw new Error(`Reset annullato: configurare ${prefix}_EMAIL, ${prefix}_DISPLAY_NAME e ${prefix}_PASSWORD`);
      }
    }
    await prisma.$transaction(async (db) => {
      await db.checkIn.deleteMany();
      await db.bookingEvent.deleteMany();
      await db.booking.deleteMany();
      await db.refreshTokenHistory.deleteMany();
      await db.authSession.deleteMany();
      await db.visitSlot.deleteMany();
      await db.visitType.deleteMany();
      await db.user.deleteMany({ where: { email: { notIn: retainedEmails } } });
      await applySeed(db);
    }, { timeout: 60_000 });
  } else {
    await applySeed(prisma);
  }
} finally { await prisma.$disconnect(); }
