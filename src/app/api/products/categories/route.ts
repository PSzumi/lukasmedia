import { NextResponse } from 'next/server';
import { getCategories } from '@/lib/product-catalog';
import { requireAuth, isAuthError } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const categories = await getCategories();
    return NextResponse.json(categories);
  } catch (error) {
    console.error('Błąd API kategorii:', error);
    return NextResponse.json({ error: 'Nie udało się załadować kategorii' }, { status: 500 });
  }
}
