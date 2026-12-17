import Link from 'next/link';
export default function Home() {
  return <main><p className="label">MUSEOFLOW · CATALOGO</p><h1>Scopri il museo.</h1><p>Consulta le visite guidate e verifica le fasce disponibili.</p><nav aria-label="Navigazione"><Link href="/visits">Esplora le visite</Link><Link href="/auth">Accedi o registrati</Link><Link href="/admin/catalog">Backoffice</Link><Link href="/admin/check-in">Verifica ingressi</Link><Link href="/admin/dashboard">Dashboard affluenza</Link><a href="/api/v1/health/ready">Stato del servizio</a><a href="/api/v1/docs/">Documentazione API</a></nav></main>;
}
