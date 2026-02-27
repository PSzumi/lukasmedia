import { NextRequest, NextResponse } from 'next/server';
import { searchProducts, getProducts, getProductsByCategory } from '@/lib/product-catalog';
import { requireAuth, isAuthError } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q');
    const category = searchParams.get('category');

    let products;
    if (query) {
      products = await searchProducts(query);
    } else if (category) {
      products = await getProductsByCategory(category);
    } else {
      products = await getProducts();
    }

    return NextResponse.json(products);
  } catch (error) {
    console.error('Błąd API produktów:', error);
    return NextResponse.json({ error: 'Nie udało się załadować produktów' }, { status: 500 });
  }
}
