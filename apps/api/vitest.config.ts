import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { SEED_DEMO_DATA: 'true', EXPOSE_DEV_CODES: 'true', INTEGRATION_API_KEY: 'test-only-integration-key' },
  },
});
