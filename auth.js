import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';

const allowed = () => (process.env.ALLOWED_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: '/login', error: '/login' },
  callbacks: {
    // Only the listed Google addresses may sign in. An empty list refuses everyone.
    signIn({ profile }) {
      const email = String(profile?.email || '').toLowerCase();
      return Boolean(profile?.email_verified) && allowed().includes(email);
    },
    authorized({ auth, request }) {
      if (request.nextUrl.pathname === '/login') return true;
      return Boolean(auth?.user);
    },
  },
});
