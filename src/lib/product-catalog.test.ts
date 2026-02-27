import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockReadProductRows = vi.fn();

vi.mock('./google-sheets', () => ({
  readProductRows: (...args: unknown[]) => mockReadProductRows(...args),
}));

const { searchProducts, getProducts, getProductsByCategory, getCategories, clearCache } = await import('./product-catalog');

const sampleRows = [
  { name: 'LED PAR 64 RGBW', category: 'Oświetlenie', type: 'Rental', unitPrice: 50, weightKg: 2.5 },
  { name: 'Moving Head Spot', category: 'Oświetlenie', type: 'Rental', unitPrice: 120, weightKg: 8 },
  { name: 'Głośnik JBL VTX', category: 'Nagłośnienie', type: 'Rental', unitPrice: 200, weightKg: 35 },
  { name: 'Mikrofon SM58', category: 'Nagłośnienie', type: 'Sale', unitPrice: 100, weightKg: 0.3 },
  { name: 'Kratownica H30V', category: 'Konstrukcje', type: 'Rental', unitPrice: 15, weightKg: 5 },
];

describe('product-catalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCache();
  });

  describe('getProducts', () => {
    it('returns all products from sheet', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const products = await getProducts();
      expect(products).toHaveLength(5);
      expect(products[0]).toEqual(expect.objectContaining({
        id: 'p-0',
        name: 'LED PAR 64 RGBW',
        category: 'Oświetlenie',
        type: 'Rental',
        unit_price: 50,
      }));
    });

    it('caches results on subsequent calls', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      await getProducts();
      await getProducts();
      await getProducts();

      expect(mockReadProductRows).toHaveBeenCalledTimes(1);
    });

    it('refetches after cache is cleared', async () => {
      mockReadProductRows.mockResolvedValue(sampleRows);

      await getProducts();
      clearCache();
      await getProducts();

      expect(mockReadProductRows).toHaveBeenCalledTimes(2);
    });
  });

  describe('searchProducts', () => {
    it('searches by name', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const results = await searchProducts('LED');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('LED PAR 64 RGBW');
    });

    it('searches by category', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const results = await searchProducts('nagłośnienie');
      expect(results).toHaveLength(2);
    });

    it('returns empty for no match', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const results = await searchProducts('nonexistent');
      expect(results).toHaveLength(0);
    });

    it('is case-insensitive', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const results = await searchProducts('jbl');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Głośnik JBL VTX');
    });
  });

  describe('getProductsByCategory', () => {
    it('filters by exact category', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const results = await getProductsByCategory('Oświetlenie');
      expect(results).toHaveLength(2);
    });

    it('returns empty for unknown category', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const results = await getProductsByCategory('Unknown');
      expect(results).toHaveLength(0);
    });
  });

  describe('getCategories', () => {
    it('returns unique sorted categories', async () => {
      mockReadProductRows.mockResolvedValueOnce(sampleRows);

      const categories = await getCategories();
      expect(categories).toEqual(['Konstrukcje', 'Nagłośnienie', 'Oświetlenie']);
    });
  });
});
