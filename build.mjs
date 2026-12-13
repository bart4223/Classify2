// Bundles src/ui.ts into one script and inlines it into src/page.html -> dist/Classify.html
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";

const result = await build({
  entryPoints: ["src/ui.ts"],
  bundle: true,
  format: "iife",
  target: "es2022",
  write: false,
  minify: false,
  loader: { ".xml": "text" },
});

const script = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const page = await readFile("src/page.html", "utf8");
if (!page.includes("<!--SCRIPT-->")) throw new Error("src/page.html has no <!--SCRIPT--> marker");
await mkdir("dist", { recursive: true });
await writeFile("dist/Classify.html", page.replace("<!--SCRIPT-->", () => `<script>\n${script}</script>`));
console.log("dist/Classify.html written");
