// Build con Vite: src/*.ts -> JS en la raíz del repo con los nombres
// históricos. El resto de la cadena (index.html, ?v=, service worker y
// updater del servidor) no cambia: los ficheros se siguen sirviendo planos.
//
// Vite no permite outDir = root (se sobrescribiría el propio proyecto), así
// que compilamos a un directorio temporal y movemos los ficheros.
import { build } from "vite";
import { mkdirSync, rmSync, renameSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname);
const out = resolve(root, ".build");

// La versión se inyecta desde version.json, que es la misma que lee el
// comprobador de actualizaciones. Antes vivía a mano en src/settings.ts y la
// release v1.0.34 se desplegó enseñando "v1.0.33" en el pie y en Acerca de
// porque el commit de release no tocó ese fichero (#111).
const VERSION = JSON.parse(readFileSync(resolve(root, "version.json"), "utf8")).version;
if (!/^\d+\.\d+\.\d+/.test(VERSION || "")) {
  throw new Error(`[vite] version.json no tiene una versión usable: ${JSON.stringify(VERSION)}`);
}

const ENTRIES = {
  app: "src/main.ts",
  theme: "src/theme.ts",
  sw: "src/sw.ts",
  fixtures: "src/fixtures.ts",
  "update-check": "src/update-check.ts",
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const [name, entry] of Object.entries(ENTRIES)) {
  await build({
    root,
    logLevel: "warn",
    configFile: false,
    define: { __GOATDASH_VERSION__: JSON.stringify(VERSION) },
    build: {
      target: "es2022",
      minify: true,
      sourcemap: false,
      emptyOutDir: false,
      reportCompressedSize: false,
      copyPublicDir: false,
      outDir: out,
      lib: {
        entry: resolve(root, entry),
        // nombres históricos, sin hash: el cache-bust es el ?v= manual
        fileName: () => `${name}.js`,
        // IIFE: se carga con <script src> clásico, el CSP no cambia
        formats: ["iife"],
        name: "Goatdash_" + name.replace(/[^a-zA-Z0-9]/g, "_"),
      },
    },
  });
}

// El cache-bust de index.html también sale de la versión: los assets con ?v=
// son inmutables para el service worker (cache-first), así que una release que
// no lo suba no llega a quien ya tiene la app abierta (#115).
{
  const index = resolve(root, "index.html");
  const html = readFileSync(index, "utf8");
  const bumped = html.replace(/\?v=[0-9][0-9.]*/g, `?v=${VERSION}`);
  if (!/\?v=/.test(html)) {
    throw new Error("[vite] index.html ya no tiene ningún ?v= que versionar");
  }
  if (bumped !== html) writeFileSync(index, bumped);
}

for (const name of Object.keys(ENTRIES)) {
  const from = resolve(out, `${name}.js`);
  if (!existsSync(from)) {
    throw new Error(`[vite] no se generó ${name}.js`);
  }
  renameSync(from, resolve(root, `${name}.js`));
}
rmSync(out, { recursive: true, force: true });
console.log(`[vite] app.js, theme.js, sw.js, fixtures.js y update-check.js generados (v${VERSION})`);
