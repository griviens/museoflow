'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, profile, type Profile } from '../../auth/auth-client';

type SlotOccupancy = { slotId: string; visitTypeId: string; startsAt: string; capacity: number; reservedParticipants: number; occupancyRate: number };
type VisitDistribution = { visitTypeId: string; visitTitle: string; reservedParticipants: number };
type DailyPoint = { date: string; reservedParticipants: number; checkedInParticipants: number };
type Dashboard = { from: string; to: string; validBookings: number; reservedParticipants: number; checkedInParticipants: number; attendanceRate: number | null; slots: SlotOccupancy[]; distributionByVisit: VisitDistribution[]; dailyTrend: DailyPoint[] };
type Visit = { id: string; title: string };
const dateInRome = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
function initialPeriod() { const from = dateInRome(new Date()); const to = new Date(`${from}T12:00:00Z`); to.setUTCDate(to.getUTCDate() + 6); return { from, to: dateInRome(to) }; }
const percent = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 1 });
const count = new Intl.NumberFormat('it-IT');
const dateLabel = (day: string, options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) => new Date(`${day}T12:00:00Z`).toLocaleDateString('it-IT', { ...options, timeZone: 'Europe/Rome' });
function datesBetween(from: string, to: string) { const result: string[] = []; const date = new Date(`${from}T12:00:00Z`); const last = new Date(`${to}T12:00:00Z`); while (date <= last) { result.push(date.toISOString().slice(0, 10)); date.setUTCDate(date.getUTCDate() + 1); } return result; }
function DonutChart({ checkedIn, reserved }: { checkedIn: number; reserved: number }) {
  const rate = reserved ? checkedIn / reserved : 0;
  const conic = reserved ? `conic-gradient(#2f806f 0 ${rate * 100}%, #e8c77a ${rate * 100}% 100%)` : 'conic-gradient(#dce4df 0 100%)';
  return <div className="donut-layout"><div className="donut" role="img" aria-label={`${count.format(checkedIn)} partecipanti registrati su ${count.format(reserved)} prenotati, ${percent.format(rate)}`} style={{ background: conic }}><div className="donut-center"><strong>{reserved ? percent.format(rate) : '—'}</strong><span>presenze</span></div></div><ul className="chart-legend"><li><span className="legend-dot checked" />Ingressi registrati <strong>{count.format(checkedIn)}</strong></li><li><span className="legend-dot remaining" />Da registrare <strong>{count.format(Math.max(0, reserved - checkedIn))}</strong></li></ul></div>;
}
function DailyTrend({ trend, days }: { trend: DailyPoint[]; days: string[] }) {
  const grouped = new Map(days.map((day) => [day, { reserved: 0, checkedIn: 0 }]));
  for (const point of trend) { const values = grouped.get(point.date); if (values) { values.reserved += point.reservedParticipants; values.checkedIn += point.checkedInParticipants; } }
  const values = days.map((day) => ({ day, ...grouped.get(day)! })); const max = Math.max(1, ...values.map((item) => item.reserved));
  return <div className="daily-chart" role="img" aria-label="Andamento giornaliero dei partecipanti prenotati e degli ingressi registrati">{values.map((item) => <div className="day-column" key={item.day} title={`${dateLabel(item.day, { dateStyle: 'full' })}: ${item.reserved} prenotati, ${item.checkedIn} ingressi`}><div className="day-bars"><span className="day-reserved" style={{ height: `${Math.max(item.reserved ? 5 : 0, item.reserved / max * 100)}%` }} /><span className="day-checkin" style={{ height: `${Math.max(item.checkedIn ? 5 : 0, item.checkedIn / max * 100)}%` }} /></div><small>{dateLabel(item.day)}</small></div>)}</div>;
}
function VisitComparison({ visits }: { visits: VisitDistribution[] }) {
  const booked = visits.filter((visit) => visit.reservedParticipants > 0);
  const total = booked.reduce((sum, visit) => sum + visit.reservedParticipants, 0);
  if (!total) return <p className="chart-empty">Nessun partecipante prenotato nel periodo.</p>;
  let end = 0;
  const segments = booked.map((visit, index) => {
    const color = `hsl(${(158 + index * 137.5) % 360} 43% 42%)`;
    const start = end;
    const share = visit.reservedParticipants / total;
    end += share * 100;
    return { ...visit, color, start, end, share };
  });
  const gradient = segments.map(({ color, start, end }) => `${color} ${start}% ${end}%`).join(', ');
  return <div className="donut-layout">
    <div className="donut" role="img" aria-label="Distribuzione dei partecipanti prenotati per visita" style={{ background: `conic-gradient(${gradient})` }} />
    <ul className="chart-legend">{segments.map(({ visitTypeId, visitTitle, color, share, reservedParticipants }) =>
      <li key={visitTypeId}><span className="legend-dot" style={{ background: color }} />{visitTitle}
        <strong>{count.format(reservedParticipants)} · {percent.format(share)}</strong></li>
    )}</ul>
  </div>;
}
function SlotRanking({ slots, visits }: { slots: SlotOccupancy[]; visits: VisitDistribution[] }) {
  const top = [...slots].filter((slot) => slot.capacity > 0).sort((a, b) => b.occupancyRate - a.occupancyRate || a.startsAt.localeCompare(b.startsAt)).slice(0, 6);
  return top.length ? <div className="slot-ranking">{top.map((slot) => { const title = visits.find((visit) => visit.visitTypeId === slot.visitTypeId)?.visitTitle ?? `Visita ${slot.visitTypeId.slice(0, 8)}`; return <article key={slot.slotId}><div className="slot-rank-top"><strong>{title}</strong><span>{percent.format(slot.occupancyRate)}</span></div><p>{new Date(slot.startsAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })} · {slot.reservedParticipants} di {slot.capacity} posti</p><div className="occupancy-track"><span style={{ width: `${Math.min(100, Math.max(0, slot.occupancyRate * 100))}%` }} /></div></article>; })}</div> : <p className="chart-empty">Nessuna fascia nel periodo selezionato.</p>;
}
export default function DashboardPage() {
  const initial = initialPeriod();
  const [user, setUser] = useState<Profile | null>(null); const [from, setFrom] = useState(initial.from); const [to, setTo] = useState(initial.to); const [visitTypeId, setVisitTypeId] = useState(''); const [visits, setVisits] = useState<Visit[]>([]); const [data, setData] = useState<Dashboard | null>(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  useEffect(() => { profile().then(async (current) => { if (!current) throw new Error('Accedi con un account amministratore.'); if (current.role !== 'ADMIN') throw new Error('Dashboard riservata agli amministratori.'); setUser(current); setVisits(await apiRequest<Visit[]>('/admin/visits?status=ALL', {}, true)); }).catch((e: Error) => setError(e.message)); }, []);
  async function load(event?: FormEvent) { event?.preventDefault(); setError(''); setLoading(true); try { const query = new URLSearchParams({ from, to }); if (visitTypeId) query.set('visitTypeId', visitTypeId); setData(await apiRequest<Dashboard>(`/admin/dashboard?${query}`, {}, true)); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  useEffect(() => { if (user?.role === 'ADMIN') void load(); }, [user]);
  return <main className="catalog dashboard"><Link href="/">← MuseoFlow</Link><p className="label">AMMINISTRAZIONE · DATI APPLICATIVI</p><h1>Affluenza</h1><p>Indicatori calcolati sulle prenotazioni e sugli ingressi registrati nel periodo selezionato.</p>{error && <p className="notice error" role="alert">{error}</p>}{user?.role === 'ADMIN' && <>
    <form className="search-form dashboard-period" onSubmit={load}><label>Dal<input aria-label="Dal" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required /></label><label>Al<input aria-label="Al" type="date" value={to} onChange={(e) => setTo(e.target.value)} required /></label><label>Visita<select aria-label="Visita" value={visitTypeId} onChange={(e) => setVisitTypeId(e.target.value)}><option value="">Tutte le visite</option>{visits.map((visit) => <option value={visit.id} key={visit.id}>{visit.title}</option>)}</select></label><button disabled={loading}>{loading ? 'Aggiornamento…' : 'Aggiorna'}</button></form>
    {data && <><p className="period-caption">Periodo fasce orarie · {data.from} – {data.to}</p><section className="kpi-grid" aria-label="Indicatori del periodo"><article className="kpi-card"><p>Prenotazioni valide</p><strong>{data.validBookings}</strong><small>Confermate o con check-in</small></article><article className="kpi-card"><p>Partecipanti prenotati</p><strong>{data.reservedParticipants}</strong><small>Escluse le prenotazioni annullate</small></article><article className="kpi-card"><p>Partecipanti registrati</p><strong>{data.checkedInParticipants}</strong><small>Gruppi con ingresso registrato</small></article><article className="kpi-card"><p>Tasso di presenza</p><strong>{data.attendanceRate === null ? 'N/D' : percent.format(data.attendanceRate)}</strong><small>{data.attendanceRate === null ? 'Nessun partecipante prenotato' : 'Ingressi / partecipanti prenotati'}</small></article></section>
      <section className="dashboard-chart-grid" aria-label="Grafici di affluenza">
        <article className="chart-card attendance-chart"><header><p className="chart-kicker">PRESENZE</p><h2>Partecipazione registrata</h2><p>Ingressi registrati rispetto alle persone prenotate.</p></header><DonutChart checkedIn={data.checkedInParticipants} reserved={data.reservedParticipants} /></article>
        <article className="chart-card daily-trend-card"><header><p className="chart-kicker">ANDAMENTO</p><h2>Partecipanti per giornata</h2><p>Prenotati e ingressi registrati, giorno per giorno.</p></header><div className="chart-key"><span><i className="key-reserved" />Prenotati</span><span><i className="key-checked" />Ingressi</span></div><DailyTrend trend={data.dailyTrend} days={datesBetween(data.from, data.to)} /></article>
        <article className="chart-card visit-comparison-card"><header><p className="chart-kicker">CONFRONTO</p><h2>Affluenza per visita</h2><p>Partecipanti prenotati per visita.</p></header><VisitComparison visits={data.distributionByVisit} /></article>
        <article className="chart-card slot-ranking-card"><header><p className="chart-kicker">PROGRAMMAZIONE</p><h2>Fasce più richieste</h2><p>Le sei fasce con la maggiore occupazione.</p></header><SlotRanking slots={data.slots} visits={data.distributionByVisit} /></article>
      </section>
      <section className="admin-section occupancy-section"><h2>Dettaglio fasce</h2>{data.slots.length === 0 ? <p className="empty-state">Nessuna fascia nel periodo. Gli indicatori del periodo sono pari a zero.</p> : <div className="occupancy-list">{data.slots.map((slot) => <article className="occupancy-row" key={slot.slotId}><div className="occupancy-heading"><div><strong>{visits.find((visit) => visit.id === slot.visitTypeId)?.title ?? 'Visita'}</strong><small>{new Date(slot.startsAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })}</small></div><span>{slot.reservedParticipants} / {slot.capacity} partecipanti · {percent.format(slot.occupancyRate)}</span></div><div className="occupancy-track" role="img" aria-label={`Occupazione ${percent.format(slot.occupancyRate)}`}><span style={{ width: `${Math.min(100, Math.max(0, slot.occupancyRate * 100))}%` }} /></div></article>)}</div>}</section>
    </>}{loading && !data && <p role="status">Caricamento indicatori…</p>}</>}</main>;
}
