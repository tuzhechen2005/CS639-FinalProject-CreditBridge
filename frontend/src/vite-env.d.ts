/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" makes the screens call the real backend under /api/. Anything else uses the
   * in-browser mock in src/api/mock.ts. */
  readonly VITE_USE_REAL_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
