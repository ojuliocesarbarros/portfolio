import { api, json, storagePath } from '../js/catalog.js';

const mime = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const bucket = 'jcdavp-media';

async function checkFormat(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const has = (offset, expected) => expected.every((value, index) => bytes[offset + index] === value);
  const signatures = {
    'image/jpeg': has(0, [255, 216, 255]),
    'image/png': has(0, [137, 80, 78, 71, 13, 10, 26, 10]),
    'image/webp': has(0, [82, 73, 70, 70]) && has(8, [87, 69, 66, 80]),
  };
  if (!signatures[file.type]) throw new Error('Escolha uma imagem JPG, PNG ou WebP válida.');
}

async function encode(image, limit, format, quality) {
  const scale = Math.min(limit / Math.max(image.width, image.height), 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, format, quality));
  if (!blob || !mime[blob.type] || blob.size > 12582912) throw new Error('Não foi possível preparar a imagem para a web.');
  return blob;
}

export async function prepareImage(file) {
  if (!file || !mime[file.type] || file.size < 12 || file.size > 12582912) {
    throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 12 MB.');
  }
  await checkFormat(file);
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('O navegador não conseguiu abrir a imagem.');
  }
  try {
    if (Math.min(image.width, image.height) < 64 || Math.max(image.width, image.height) > 8192 ||
        image.width * image.height > 32000000) {
      throw new Error('Use uma imagem entre 64 e 8192 px por lado, com até 32 megapixels.');
    }
    const format = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const original = await encode(image, 2800, format, .92);
    const thumbnail = await encode(image, 960, format, .82);
    return { original, thumbnail };
  } finally {
    image.close();
  }
}

export async function uploadImage(file, token, uploaded) {
  const { original, thumbnail } = await prepareImage(file);
  const folder = 'uploads/' + crypto.randomUUID();
  const files = [
    [folder + '/original.' + mime[original.type], original],
    [folder + '/thumb.' + mime[thumbnail.type], thumbnail],
  ];
  for (const [path, blob] of files) {
    uploaded.push(path);
    await api('/storage/v1/object/' + bucket + '/' + path, {
      token, method: 'POST', body: blob, headers: { 'Content-Type': blob.type },
    });
  }
  return files.map(([path]) => path);
}

export async function cleanUploads(paths, token) {
  const prefixes = [...new Set(paths.filter(storagePath))];
  if (!prefixes.length) return;
  await api('/storage/v1/object/' + bucket, { token, method: 'DELETE', ...json({ prefixes }) });
}
