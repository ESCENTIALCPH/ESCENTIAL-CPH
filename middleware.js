export { auth as middleware } from './auth';

export const config = {
  // Everything except the sign-in endpoints and Next's own assets is protected, including the static studio files.
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico).*)'],
};
