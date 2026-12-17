'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { login, logout, profile, register, scheduleRenewal, type Profile } from './auth-client';

export default function AuthPage() {
  const [user, setUser] = useState<Profile | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('Verifico la sessione…');
  const [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; profile().then((result) => { if (!active) return; setUser(result); setMessage(result ? '' : 'Accedi o crea un account visitatore.'); }).catch(() => { if (active) setMessage('Sessione non disponibile. Accedi di nuovo.'); }); return () => { active = false; }; }, []);
  useEffect(() => { if (!user) return; return scheduleRenewal((result) => { setUser(result); if (!result) setMessage('Sessione scaduta. Accedi di nuovo.'); }); }, [user?.id]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode === 'register') { const created = await register({ email, displayName, password }); setMessage(`Account ${created.email} creato. Ora puoi accedere.`); setMode('login'); setPassword(''); }
      else { const signedIn = await login({ email, password }); setUser(signedIn); setMessage(''); setPassword(''); }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Operazione non riuscita.'); }
    finally { setBusy(false); }
  }
  async function signOut() { setBusy(true); try { await logout(); setUser(null); setMessage('Sessione terminata.'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Logout non riuscito.'); } finally { setBusy(false); } }
  return <main className="identity">
    <a className="back" href="/">← MuseoFlow</a>
    <p className="label">AREA PERSONALE</p>
    <h1>{user ? 'Il tuo profilo' : mode === 'login' ? 'Bentornato.' : 'Crea il tuo account.'}</h1>
    {user ? <section className="profile" aria-live="polite"><p><strong>{user.displayName}</strong></p><p>{user.email}</p><p>Ruolo: {user.role}</p><Link href="/visits">Esplora le visite</Link>{user.role === 'VISITOR' && <Link href="/account/bookings">Le mie prenotazioni</Link>}{user.role === 'OPERATOR' && <Link href="/admin/check-in">Verifica ingressi</Link>}{user.role === 'ADMIN' && <><Link href="/admin/catalog">Gestione visite</Link><Link href="/admin/check-in">Verifica ingressi</Link><Link href="/admin/dashboard">Dashboard affluenza</Link></>}<button disabled={busy} onClick={signOut}>Esci</button></section> : <>
      <div className="tabs"><button aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setMessage(''); }}>Accedi</button><button aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setMessage(''); }}>Registrati</button></div>
      <form onSubmit={submit}>
        {mode === 'register' && <label>Nome visualizzato<input autoComplete="name" required minLength={2} maxLength={120} value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></label>}
        <label>Email<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 12 : 1} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button disabled={busy} type="submit">{busy ? 'Attendi…' : mode === 'login' ? 'Accedi' : 'Crea account'}</button>
      </form>
    </>}
    <p className="feedback" role="status" aria-live="polite">{message}</p>
  </main>;
}
