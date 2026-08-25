// Vercel's serverless-function builder type-checks this file using its own
// TypeScript defaults, independent of the workspace's tsconfig setup. To
// avoid it recursing into the API server's TypeScript source (and applying
// the wrong module resolution/type settings), we import the already-built,
// pre-bundled Express app instead of the raw source. The bundle is produced
// by `artifacts/api-server/build.mjs` (see vercel.json's buildCommand,
// which runs the API server build before the frontend build).
// eslint-disable-next-line import/no-unresolved
import app from "../artifacts/api-server/dist/app.mjs";

export default app;
