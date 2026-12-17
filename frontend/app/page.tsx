'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { logout, profile, scheduleRenewal, type Profile } from './auth/auth-client';

export default function Home() {
  const [user, setUser] = useState<Profile | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  useEffect(() => {
    let active = true;
    profile().then((current) => { if (active) { setUser(current); setSessionChecked(true); } })
      .catch(() => { if (active) { setUser(null); setSessionChecked(true); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!user) return;
    return scheduleRenewal((current) => setUser(current));
  }, [user?.id]);
  async function signOut() {
    await logout();
    setUser(null);
  }

  return <main><p className="label">MUSEOFLOW · CATALOGO</p><h1>Scopri il museo.</h1><p>Consulta le visite guidate e verifica le fasce disponibili.</p>
    <nav className="home-nav" aria-label="Navigazione">
      <Link href="/visits">Esplora le visite</Link>
      {!sessionChecked && <span role="status">Verifica della sessione…</span>}
      {sessionChecked && !user && <Link href="/auth">Accedi o registrati</Link>}
      {user?.role === 'VISITOR' && <Link href="/account/bookings">Le mie prenotazioni</Link>}
      {user?.role === 'OPERATOR' && <Link href="/admin/check-in">Verifica ingressi</Link>}
      {user?.role === 'ADMIN' && <>
        <Link href="/admin/catalog">Gestione visite</Link>
        <Link href="/admin/check-in">Verifica ingressi</Link>
        <Link href="/admin/dashboard">Dashboard affluenza</Link>
      </>}
      {user && <><Link href="/auth">Profilo · {user.displayName}</Link><button className="nav-logout" type="button" onClick={() => void signOut()}>Esci</button></>}
    </nav>
  </main>;
}
