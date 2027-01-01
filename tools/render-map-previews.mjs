// Rebuild thumbnails without overwriting the full-resolution seasonal paintings.
// Run from the project root with node tools/render-map-previews.mjs.
import { readdir } from "node:fs/promises";
import sharp from "sharp";

const dir = "assets/maps";
const files = (await readdir(dir)).filter(name => /^\d+-[0-3]\.webp$/.test(name));
for (const file of files) {
  await sharp(dir + "/" + file)
    .resize(432, 208, {fit:"fill"})
    .webp({quality:88})
    .toFile(dir + "/" + file.replace(".webp","-thumb.webp"));
}
console.log("Rendered", files.length, "map thumbnails");
