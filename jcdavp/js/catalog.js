import { backendConfig } from './backend-config.js';
import { works as localWorks } from './data.js?v=20261204-couche';

const root = backendConfig.url.replace(/\/$/, '');
const key = backendConfig.publishableKey;
const bucket = 'jcdavp-media';
const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
export const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(root) && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);

export function youtubeId(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return '';
    const host = url.hostname;
    const parts = url.pathname.split('/').filter(Boolean);
    let id = '';
    if (host === 'youtu.be' && parts.length === 1) id = parts[0];
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      if (parts.length === 2 && ['shorts', 'embed'].includes(parts[0])) id = parts[1];
    }
    return videoIdPattern.test(id ?? '') ? id : '';
  } catch {
    return '';
  }
}

export function youtubeEmbed(id) {
  if (!videoIdPattern.test(id ?? '')) return '';
  return 'https://www.youtube-nocookie.com/embed/' + id;
}

export function artworkCover(work) {
  return work.thumbnail || work.image || (youtubeEmbed(work.youtubeVideoId)
    ? 'https://i.ytimg.com/vi/' + work.youtubeVideoId + '/hqdefault.jpg'
    : 'assets/provisoria.svg');
}

export async function showCover(img, work) {
  img.addEventListener('error', () => { img.src = new URL('../assets/provisoria.svg', import.meta.url).href; }, { once: true });
  img.src = new URL(artworkCover(work), new URL('../', import.meta.url)).href;
}

export async function api(path, { token, body, method = 'GET', headers = {} } = {}) {
  if (!configured) throw new Error('O Supabase ainda precisa ser configurado.');
  const response = await fetch(root + path, {
    method, body,
    headers: {
      apikey: key,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...headers,
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('A operação não foi aceita pelo Supabase (' + response.status + ').');
  if (response.status === 204 || !response.headers.get('content-type')?.includes('json')) return null;
  return response.json();
}

export function json(body) {
  return { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
}

export function listWorks(token) {
  const visibility = token ? '' : '&published=eq.true';
  return api('/rest/v1/jcdavp_works?select=*&order=display_order.asc,id.asc' + visibility, { token });
}

export function storagePath(value) {
  return /^uploads\/[0-9a-f-]{36}\/(original|thumb)\.(jpg|png|webp)$/.test(value ?? '');
}

export async function mediaUrl(value, token) {
  if (!value) return '';
  if (/^assets\/[a-z0-9.-]+$/i.test(value)) return new URL('../' + value, import.meta.url).href;
  if (!storagePath(value)) return '';
  try {
    const result = await api('/storage/v1/object/sign/' + bucket + '/' + value, {
      token, method: 'POST', ...json({ expiresIn: 3600 }),
    });
    const signed = result.signedURL ?? result.signedUrl;
    return signed?.startsWith('/object/sign/') ? root + '/storage/v1' + signed : '';
  } catch {
    return '';
  }
}

export async function resolveWork(row, token) {
  const [image, thumbnail] = await Promise.all([
    mediaUrl(row.image_url, token), mediaUrl(row.thumbnail_url, token),
  ]);
  return {
    id: row.id, title: row.title, artist: row.artist, year: row.year, technique: row.technique,
    dimensions: row.dimensions, description: row.description, alt: row.alt || row.title,
    category: row.category || (row.media_type === 'video' ? 'Vídeo' : 'Imagem'),
    mediaType: row.media_type, image, thumbnail, texture: thumbnail || image,
    youtubeVideoId: row.youtube_video_id, frameType: row.frame_type, gallerySlot: row.gallery_slot,
    displayOrder: row.display_order, published: row.published, provisional: row.provisional,
  };
}

export async function loadCatalog() {
  if (!configured) return localWorks;
  try {
    const rows = await listWorks();
    return await Promise.all(rows.map(row => resolveWork(row)));
  } catch {
    // Evita republicar obras removidas ou tornadas privadas durante uma falha do backend.
    return null;
  }
}
