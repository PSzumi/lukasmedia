import '@testing-library/jest-dom/vitest';

// Force UTC timezone for consistent date handling in tests
process.env.TZ = 'UTC';

// Stub env vars
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
process.env.WHATSAPP_TOKEN = 'test-whatsapp-token';
process.env.WHATSAPP_PHONE_ID = '123456789';
process.env.WHATSAPP_VERIFY_TOKEN = 'test-verify-token';
process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify({
  type: 'service_account',
  project_id: 'test-project',
  private_key_id: 'test-key-id',
  private_key: '-----BEGIN RSA PRIVATE KEY-----\ntest\n-----END RSA PRIVATE KEY-----\n',
  client_email: 'test@test-project.iam.gserviceaccount.com',
  client_id: '123',
});
process.env.GOOGLE_CALENDAR_ID = 'test-calendar@group.calendar.google.com';
process.env.GOOGLE_SHEETS_SPREADSHEET_ID = 'test-spreadsheet-id';
process.env.NEXT_PUBLIC_APP_URL = 'https://app.test.com';

// Stub HTMLCanvasElement.getContext for SignaturePad in jsdom
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => ({
    scale: () => {},
    clearRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    fill: () => {},
    arc: () => {},
    fillRect: () => {},
    drawImage: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(0) }),
    putImageData: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    setTransform: () => {},
    resetTransform: () => {},
    save: () => {},
    restore: () => {},
    canvas: { width: 300, height: 150 },
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

// Stub IntersectionObserver for ScrollTracker in jsdom
if (typeof window !== 'undefined' && !window.IntersectionObserver) {
  class MockIntersectionObserver {
    callback: IntersectionObserverCallback;
    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
}
