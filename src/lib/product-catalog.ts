import { readProductRows, type ProductRow } from './google-sheets';

export interface Product {
  id: string;
  name: string;
  category: string;
  type: 'Rental' | 'Sale';
  unit_price: number;
  weight_kg: number | null;
}

// In-memory cache with 5-minute TTL
let cachedProducts: Product[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

function mapRowToProduct(row: ProductRow, index: number): Product {
  return {
    id: `p-${index}`,
    name: row.name,
    category: row.category,
    type: row.type === 'Sale' ? 'Sale' : 'Rental',
    unit_price: row.unitPrice,
    weight_kg: row.weightKg,
  };
}

export async function getProducts(): Promise<Product[]> {
  const now = Date.now();
  if (cachedProducts && (now - cacheTimestamp) < CACHE_TTL_MS) {
    return cachedProducts;
  }

  const rows = await readProductRows();
  cachedProducts = rows.map(mapRowToProduct);
  cacheTimestamp = now;
  return cachedProducts;
}

export async function searchProducts(query: string): Promise<Product[]> {
  const products = await getProducts();
  const lower = query.toLowerCase();
  return products.filter(
    p => p.name.toLowerCase().includes(lower) || p.category.toLowerCase().includes(lower)
  );
}

export async function getProductsByCategory(category: string): Promise<Product[]> {
  const products = await getProducts();
  return products.filter(p => p.category === category);
}

export async function getCategories(): Promise<string[]> {
  const products = await getProducts();
  return Array.from(new Set(products.map(p => p.category))).sort();
}

// For testing — reset cache
export function clearCache(): void {
  cachedProducts = null;
  cacheTimestamp = 0;
}
