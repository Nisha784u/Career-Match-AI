// This file is intentionally plain JavaScript (.mjs), not TypeScript.
//
// Vercel's serverless-function builder type-checks .ts entry files using its
// own TypeScript defaults, independent of this workspace's tsconfig setup
// (module: esnext, moduleResolution: bundler). When this file was
// `api/index.ts`, Vercel's checker still ended up compiling
// `artifacts/api-server/src/app.ts` under those foreign settings, producing
// errors like "Relative import paths need explicit file extensions" and
// cascading Express/pino-http type errors — even after this file was changed
// to import the pre-built `dist/app.mjs` bundle instead of the raw source.
//
// Making the entry file plain JavaScript removes it from the TypeScript
// compiler's purview entirely: there is no .ts syntax here for Vercel to
// type-check, and therefore no way for it to recurse into
// artifacts/api-server/src/app.ts or apply node16/nodenext resolution rules
// to it. This is the most reliable fix, independent of tsconfig discovery
// or module-resolution quirks in Vercel's builder.
//
// The imported bundle is produced by `artifacts/api-server/build.mjs` (see
// vercel.json's buildCommand, which runs the API server build before the
// frontend build).
import app from "../artifacts/api-server/dist/app.mjs";

export default app;
