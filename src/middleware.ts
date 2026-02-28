import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromValue } from '@/lib/auth';

export const config = {
  matcher: ['/admin/:path*', '/panel/:path*'],
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('session')?.value;

  if (!sessionCookie) {
    return redirectToLogin(request);
  }

  const session = await verifySessionFromValue(sessionCookie);

  if (!session) {
    return redirectToLogin(request);
  }

  // Admin routes require admin role
  if (pathname.startsWith('/admin') && session.role !== 'admin') {
    return redirectToLogin(request);
  }

  // Panel routes require sales role
  if (pathname.startsWith('/panel') && session.role !== 'sales') {
    return redirectToLogin(request);
  }

  return NextResponse.next();
}

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('from', request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}
