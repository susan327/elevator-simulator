import ts from "typescript";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
for (const name of [
  "pwa/PwaManager",
  "config/BuildingTemplateCatalog",
  "config/FloorLayoutCatalog",
  "pages/floor-directory",
  "pages/motor-sound-generator",
  "pages/service-worker",
]) {
  const root =
    name.endsWith("service-worker") || name.endsWith("motor-sound-generator");
  const out = root
    ? "../" + name.split("/")[1] + ".js"
    : "../app/" + name + ".js";
  mkdirSync(dirname(out), { recursive: true });
  const { outputText } = ts.transpileModule(
    readFileSync("js/" + name + ".ts", "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
    },
  );
  writeFileSync(
    out,
    "// Generated from js/" +
      name +
      ".ts\n" +
      (root
        ? "(()=>{\n" + outputText.replace(/^export \{\};$/m, "") + "\n})();"
        : outputText),
  );
}
