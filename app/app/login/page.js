import { signIn } from '@/auth';

export const metadata = { title: 'Sign in · Escential Studio' };

export default async function Login({ searchParams }) {
  const params = await searchParams;
  const refused = params?.error;
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f3f5f2', font: '15px system-ui, sans-serif', color: '#17201d' }}>
      <form
        action={async () => { 'use server'; await signIn('google', { redirectTo: '/' }); }}
        style={{ background: '#fff', border: '1px solid #dde3de', borderRadius: 14, padding: 32, width: 340, display: 'grid', gap: 16 }}
      >
        <div>
          <div style={{ font: '600 26px Georgia, serif' }}>Escential</div>
          <div style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: '#7b8782' }}>Studio · Copenhagen</div>
        </div>
        {refused && (<p style={{ margin: 0, padding: 10, borderRadius: 8, background: '#fbe3e0', color: '#b3261e' }}>That Google account is not allowed here.</p>)}
        <button type="submit" style={{ height: 40, borderRadius: 8, border: 0, background: '#0d6b5c', color: '#fff', font: '600 15px system-ui', cursor: 'pointer' }}>Continue with Google</button>
      </form>
    </main>
  );
}
