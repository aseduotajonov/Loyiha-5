import sharp from "sharp";

const [input, output] = process.argv.slice(2);

if (!input || !output) {
  throw new Error("Usage: node scripts/remove-chroma-sharp.mjs <input> <output>");
}

const image = sharp(input).ensureAlpha();
const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

for (let index = 0; index < data.length; index += 4) {
  const red = data[index];
  const green = data[index + 1];
  const blue = data[index + 2];
  const distance = Math.sqrt(red ** 2 + (green - 255) ** 2 + blue ** 2);
  const progress = Math.max(0, Math.min(1, (distance - 20) / 180));
  const alpha = progress ** 2 * (3 - 2 * progress);

  data[index + 3] = Math.round(data[index + 3] * alpha);
  if (alpha < 0.98) {
    data[index + 1] = Math.min(green, Math.max(red, blue));
  }
}

const contractedAlpha = await sharp(data, { raw: info })
  .extractChannel(3)
  .erode(1)
  .raw()
  .toBuffer();
for (let pixel = 0; pixel < contractedAlpha.length; pixel += 1) {
  data[pixel * 4 + 3] = contractedAlpha[pixel];
}

await sharp(data, { raw: info })
  .resize({ width: 720, withoutEnlargement: true })
  .webp({ quality: 88, alphaQuality: 96, smartSubsample: true })
  .toFile(output);

const metadata = await sharp(output).metadata();
const { data: check, info: checkInfo } = await sharp(output)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const corners = [
  3,
  (checkInfo.width - 1) * 4 + 3,
  (checkInfo.height - 1) * checkInfo.width * 4 + 3,
  (checkInfo.width * checkInfo.height - 1) * 4 + 3,
].map((index) => check[index]);
let visiblePixels = 0;
for (let index = 3; index < check.length; index += 4) {
  if (check[index] > 12) visiblePixels += 1;
}

process.stdout.write(
  `${JSON.stringify({
    output,
    width: metadata.width,
    height: metadata.height,
    hasAlpha: metadata.hasAlpha,
    corners,
    coverage: Number((visiblePixels / (checkInfo.width * checkInfo.height)).toFixed(3)),
  })}\n`,
);
