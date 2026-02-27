import { vi } from 'vitest';

type MockChain = {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  or: ReturnType<typeof vi.fn>;
  ilike: ReturnType<typeof vi.fn>;
  gte: ReturnType<typeof vi.fn>;
  lte: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
};

export function createSupabaseMock() {
  const chain: MockChain = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    eq: vi.fn(),
    or: vi.fn(),
    ilike: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    single: vi.fn(),
  };

  // Make every method return the chain (for chaining)
  for (const key of Object.keys(chain) as (keyof MockChain)[]) {
    chain[key].mockReturnValue(chain);
  }

  // single() returns a promise-like by default
  chain.single.mockResolvedValue({ data: null, error: null });

  const storageBucket = {
    upload: vi.fn().mockResolvedValue({ data: { path: '' }, error: null }),
    download: vi.fn().mockResolvedValue({ data: null, error: null }),
    remove: vi.fn().mockResolvedValue({ data: null, error: null }),
    getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: 'https://test.supabase.co/storage/v1/object/public/test' } }),
  };

  const storage = {
    from: vi.fn().mockReturnValue(storageBucket),
  };

  const from = vi.fn().mockReturnValue(chain);

  return {
    from,
    storage,
    chain,
    storageBucket,
    // Helper: configure chain.single to resolve with specific data
    mockSingleResult(data: unknown, error: unknown = null) {
      chain.single.mockResolvedValueOnce({ data, error });
    },
    // Helper: configure chain (after select/insert/update) to resolve with array data
    mockQueryResult(data: unknown[], error: unknown = null) {
      // When query doesn't end with .single(), the chain itself resolves
      const promise = Promise.resolve({ data, error });
      for (const key of Object.keys(chain) as (keyof MockChain)[]) {
        if (key !== 'single') {
          chain[key].mockReturnValueOnce({ ...chain, then: promise.then.bind(promise), catch: promise.catch.bind(promise) });
        }
      }
    },
  };
}
