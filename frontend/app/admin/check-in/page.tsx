'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, profile, type Profile } from '../../auth/auth-client';

type Booking = { id: string; referenceCode: string; visitTitle: string; startsAt: string; participants: number; status: string };
type PageResponse = { items: Booking[]; page: number; total: number };
type Resolved = { bookingId: string; referenceCode: string; visitorName: string; participants: number; visitTitle: string; startsAt: string; bookingStatus: string; canCheckIn: boolean };
type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
declare global { interface Window { BarcodeDetector?: new (options?: { formats: string[] }) => Detector } }

export default function CheckInPage() {
  const [user, setUser] = useState<Profile | null>(null); const [payload, setPayload] = useState(''); const [reference, setReference] = useState(''); const [items, setItems] = useState<Booking[]>([]); const [resolved, setResolved] = useState<Resolved | null>(null); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [scanning, setScanning] = useState(false); const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { profile().then((current) => { if (!current) throw new Error('Accedi con un account operatore.'); if (!['ADMIN', 'OPERATOR'].includes(current.role)) throw new Error('Area riservata al personale.'); setUser(current); }).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => {
    if (!scanning) return; let active = true; let stream: MediaStream | undefined; let frame = 0;
    const scan = async () => { if (!active || !video.current || !window.BarcodeDetector) return; try { const detector = new window.BarcodeDetector({ formats: ['qr_code'] }); const codes = await detector.detect(video.current); if (codes[0]?.rawValue) { setPayload(codes[0].rawValue); setScanning(false); return; } } catch { /* camera frame not ready */ } frame = requestAnimationFrame(scan); };
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => { stream = s; if (video.current) { video.current.srcObject = s; void video.current.play(); scan(); } }).catch((e: Error) => { setError(`Fotocamera non disponibile: ${e.message}`); setScanning(false); });
    return () => { active = false; cancelAnimationFrame(frame); stream?.getTracks().forEach((track) => track.stop()); };
  }, [scanning]);
  const [filters, setFilters] = useState({ from: '', to: '', status: '', slotId: '' });
  const [slots, setSlots] = useState<{ id: string; visitTypeId: string; startsAt: string }[]>([]);
  const [visits, setVisits] = useState<{ id: string; title: string }[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    if (!user || !['ADMIN', 'OPERATOR'].includes(user.role)) return;
    Promise.all([
      apiRequest<typeof visits>('/admin/visits', {}, true),
      apiRequest<typeof slots>('/admin/slots', {}, true),
    ]).then(([visitList, slotList]) => { setVisits(visitList); setSlots(slotList); })
      .catch((e: Error) => setError(e.message));
  }, [user]);
  const [appliedSearch, setAppliedSearch] = useState<string | null>(null);
  const searchRevision = useRef(0);

  const search = useCallback(async (nextPage: number, criteria: string) => {
    const revision = ++searchRevision.current;
    setError(''); setMessage('');
    const query = new URLSearchParams(criteria);
    query.set('page', String(nextPage));
    query.set('pageSize', '20');
    try {
      let result = await apiRequest<PageResponse>(`/admin/bookings?${query}`, {}, true);
      const lastPage = Math.max(1, Math.ceil(result.total / 20));
      if (nextPage > lastPage) {
        query.set('page', String(lastPage));
        result = await apiRequest<PageResponse>(`/admin/bookings?${query}`, {}, true);
      }
      if (revision !== searchRevision.current) return;
      setItems(result.items); setPage(result.page); setTotal(result.total); setAppliedSearch(criteria);
    } catch (e) {
      if (revision === searchRevision.current) setError((e as Error).message);
    }
  }, []);

  function submitSearch() {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, reference })) if (value) query.set(key, value);
    return search(1, query.toString());
  }

  async function resolve() { setError(''); setMessage(''); try { setResolved(await apiRequest<Resolved>('/admin/qr/resolve', { method: 'POST', body: JSON.stringify({ qrPayload: payload.trim() }) }, true)); } catch (e) { setResolved(null); setError((e as Error).message); } }
  async function confirm(method: 'QR' | 'MANUAL', bookingId?: string) {
    setError(''); setMessage('');
    try {
      const body = method === 'QR' ? { method, qrPayload: payload.trim() } : { method, bookingId };
      await apiRequest('/admin/check-ins', { method: 'POST', body: JSON.stringify(body) }, true);
      setResolved(null); setPayload('');
      if (appliedSearch !== null) await search(page, appliedSearch);
      else if (resolved) {
        setReference(resolved.referenceCode);
        await search(1, new URLSearchParams({ reference: resolved.referenceCode }).toString());
      }
      setMessage('Ingresso registrato.');
    } catch (e) { setError((e as Error).message); }
  }
  async function cancel(id: string) {
    setError(''); setMessage('');
    try {
      await apiRequest(`/admin/bookings/${id}/cancel`, { method: 'POST' }, true);
      if (appliedSearch !== null) await search(page, appliedSearch);
      setMessage('Prenotazione annullata.');
    } catch (e) { setError((e as Error).message); }
  }
  const cameraSupported = typeof window !== 'undefined' && !!window.BarcodeDetector;
  return <main className="catalog admin checkin-page"><Link href="/">← MuseoFlow</Link><header className="checkin-header"><p className="label">{user?.role === 'OPERATOR' ? 'OPERAZIONI · QR' : 'OPERAZIONI · INGRESSI'}</p><h1>{user?.role === 'OPERATOR' ? 'Verifica QR' : 'Verifica prenotazioni'}</h1><p>Controlla il titolo di accesso e registra l’ingresso. In alternativa, cerca la prenotazione con il codice di riferimento.</p></header>{error && <p className="notice error" role="alert">{error}</p>}{message && <p className="notice" role="status">{message}</p>}{user && <div className="checkin-methods">
    <section className="admin-section checkin-panel qr-panel"><header className="checkin-panel-heading"><span className="checkin-step">01</span><div><p className="label">ACCESSO CON QR</p><h2>Scansione QR</h2><p>Inquadra il codice oppure inserisci il contenuto del biglietto.</p></div></header><div className="qr-entry"><label htmlFor="qr-payload">Contenuto del QR</label><input id="qr-payload" className="qr-input" value={payload} onChange={(e) => setPayload(e.target.value)} placeholder="MF1.…" autoComplete="off" /><small>Il codice viene verificato sul server prima di registrare l’ingresso.</small></div><div className="actions qr-actions"><button type="button" onClick={resolve} disabled={!payload.trim()}>Verifica codice</button>{cameraSupported && <button type="button" className="button-secondary" onClick={() => setScanning((value) => !value)}>{scanning ? 'Ferma fotocamera' : 'Apri fotocamera'}</button>}</div>{scanning && <div className="camera-frame"><video ref={video} muted playsInline aria-label="Inquadratura QR" /><span>Inquadra il QR all’interno dell’area</span></div>}{!cameraSupported && <p className="camera-note">La fotocamera non è disponibile in questo browser. Puoi inserire il contenuto del QR nel campo qui sopra.</p>}{resolved && <article className="booking-card resolved-card"><p className="label">PRENOTAZIONE VERIFICATA</p><h3>{resolved.visitTitle}</h3><dl className="resolved-details"><div><dt>Intestatario</dt><dd>{resolved.visitorName}</dd></div><div><dt>Partecipanti</dt><dd>{resolved.participants}</dd></div><div><dt>Riferimento</dt><dd>{resolved.referenceCode}</dd></div><div><dt>Inizio visita</dt><dd>{new Date(resolved.startsAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })}</dd></div></dl><button type="button" onClick={() => confirm('QR')} disabled={!resolved.canCheckIn}>{resolved.canCheckIn ? 'Conferma ingresso gruppo' : 'Ingresso non disponibile'}</button></article>}</section>
    <section className="admin-section checkin-panel manual-panel"><header className="checkin-panel-heading"><span className="checkin-step muted">02</span><div><p className="label">ALTERNATIVA</p><h2>Ricerca manuale</h2><p>Cerca la prenotazione per data, fascia, riferimento o stato.</p></div></header>
      <form className="search-form manual-search" onSubmit={(event) => { event.preventDefault(); void submitSearch(); }}>
        <label>Dal<input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></label>
        <label>Al<input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></label>
        <label>Fascia<select value={filters.slotId} onChange={(e) => setFilters({ ...filters, slotId: e.target.value })}>
          <option value="">Tutte</option>
          {slots.map((slot) => <option key={slot.id} value={slot.id}>{visits.find((visit) => visit.id === slot.visitTypeId)?.title} · {new Date(slot.startsAt).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}</option>)}
        </select></label>
        <label>Stato<select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">Tutti</option><option value="CONFIRMED">Confermata</option><option value="CHECKED_IN">Ingresso registrato</option><option value="CANCELLED">Annullata</option>
        </select></label>
        <label htmlFor="booking-reference">Codice di riferimento<input id="booking-reference" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
        <button type="submit">Cerca</button>
      </form>
      {total > 20 && <div className="pagination">
        <button type="button" disabled={page === 1} onClick={() => void search(page - 1, appliedSearch ?? '')}>Precedente</button>
        <span>Pagina {page} di {Math.ceil(total / 20)}</span>
        <button type="button" disabled={page * 20 >= total} onClick={() => void search(page + 1, appliedSearch ?? '')}>Successiva</button>
      </div>}
      {items.length === 0 && <p className="manual-hint">I risultati della ricerca appariranno qui.</p>}{items.map((booking) => <article className="admin-row manual-result" key={booking.id}><div><strong>{booking.referenceCode}</strong><h3>{booking.visitTitle}</h3><p>{booking.status} · {booking.participants} partecipanti</p><p>{new Date(booking.startsAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })}</p></div><div className="actions manual-result-actions">{booking.status === 'CONFIRMED' && <><button type="button" onClick={() => confirm('MANUAL', booking.id)}>Registra ingresso</button><button type="button" className="button-danger" onClick={() => cancel(booking.id)}>Annulla</button></>}</div></article>)}</section>
  </div>}</main>;
}
