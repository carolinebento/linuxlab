import { build } from "esbuild";
import fs from "node:fs";
await build({
  entryPoints: ["app.jsx", "admin.jsx"],
  bundle: true,
  minify: true,
  outdir: "public",
  define: { "process.env.NODE_ENV": '"production"' },
});
fs.copyFileSync(
  "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  "public/font.woff2",
);
