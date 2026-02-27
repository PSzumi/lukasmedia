import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockSearchProducts = vi.fn();
const mockGetProducts = vi.fn();
const mockGetProductsByCategory = vi.fn();

vi.mock('@/lib/product-catalog', () => ({
  searchProducts: (...args: unknown[]) => mockSearchProducts(...args),
  getProducts: (...args: unknown[]) => mockGetProducts(...args),
  getProductsByCategory: (...args: unknown[]) => mockGetProductsByCategory(...args),
}));

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { GET } = await import('./route');

const sampleProducts = [
  { id: 'p-0', name: 'LED PAR', category: 'Oświetlenie', type: 'Rental', unit_price: 50, weight_kg: 2.5 },
  { id: 'p-1', name: 'Moving Head', category: 'Oświetlenie', type: 'Rental', unit_price: 120, weight_kg: 8 },
];

describe('GET /api/products', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns all products with no params', async () => {
    mockGetProducts.mockResolvedValueOnce(sampleProducts);

    const request = new NextRequest('http://localhost/api/products');
    const response = await GET(request);
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data).toHaveLength(2);
    expect(mockGetProducts).toHaveBeenCalled();
  });

  it('searches products by query', async () => {
    mockSearchProducts.mockResolvedValueOnce([sampleProducts[0]]);

    const request = new NextRequest('http://localhost/api/products?q=LED');
    const response = await GET(request);
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data).toHaveLength(1);
    expect(mockSearchProducts).toHaveBeenCalledWith('LED');
  });

  it('filters by category', async () => {
    mockGetProductsByCategory.mockResolvedValueOnce(sampleProducts);

    const request = new NextRequest('http://localhost/api/products?category=Oświetlenie');
    const response = await GET(request);
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data).toHaveLength(2);
    expect(mockGetProductsByCategory).toHaveBeenCalledWith('Oświetlenie');
  });

  it('prefers query over category when both provided', async () => {
    mockSearchProducts.mockResolvedValueOnce([]);

    const request = new NextRequest('http://localhost/api/products?q=test&category=Cat');
    await GET(request);

    expect(mockSearchProducts).toHaveBeenCalledWith('test');
    expect(mockGetProductsByCategory).not.toHaveBeenCalled();
  });

  it('returns 500 on error', async () => {
    mockGetProducts.mockRejectedValueOnce(new Error('Sheet error'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const request = new NextRequest('http://localhost/api/products');
    const response = await GET(request);
    expect(response.status).toBe(500);
  });
});
