// A thread that draws its part of the share images (see scripts/build.js).
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { workerData } from "node:worker_threads";
import { meterText } from "../src/shared.js";
import { renderOg } from "./og.js";

for (const { lang, meter, look, theme, level, file } of workerData.jobs) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, await renderOg({ lang, theme, level, look, t: meterText(workerData.i18n[lang], meter) }));
}
