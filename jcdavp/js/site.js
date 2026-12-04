import { contact, ambientAudio } from './data.js?v=20261204-couche';
import { loadCatalog, showCover } from './catalog.js?v=20261204-couche';
import { renderVideo } from './video.js?v=20261204-couche';

const $ = (id) => document.getElementById(id);
const workDialog = $('work-dialog');
const settings = $('settings-dialog');
const host = $('scene-host');
const stop = $('gallery-stop');
const entry = $('start-gallery');
const status = $('gallery-status');
const confirm = $('confirm-gallery');
let gallery;
let opening = false;
let disposePlayer;
let galleryWorks;
const churchLinks = $('church-links');

function displayWork(work) {
  if (workDialog.open) return;
  $('work-title').textContent = work.title;
  $('work-category').textContent = work.category;
  $('work-description').textContent = work.description || '';
  $('work-description-label').hidden = !work.description;
  $('work-description-label').textContent = work.provisional ? 'Texto curatorial provisório' : 'Texto curatorial';
  const video = work.mediaType === 'video';
  workDialog.dataset.frame = work.frameType || '';
  $('work-enlarge').hidden = video;
  $('work-video').hidden = !video;
  if (video) {
    disposePlayer = renderVideo($('work-video'), work);
  } else {
    $('work-img').alt = work.alt || work.title;
    $('work-enlarge').href = work.image || 'assets/provisoria.svg';
    $('work-img').src = $('work-enlarge').href;
  }
  $('work-details').replaceChildren();
  for (const [label, key] of [['Artista', 'artist'], ['Técnica', 'technique'], ['Ano', 'year'], ['Dimensões', 'dimensions']]) {
    if (!work[key]) continue;
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = label;
    value.textContent = work[key];
    row.append(term, value);
    $('work-details').append(row);
  }
  gallery?.setSuspended(true);
  workDialog.showModal();
}

function projectCard(work) {
  const card = document.createElement('button');
  const image = document.createElement('span');
  const img = document.createElement('img');
  const caption = document.createElement('span');
  const title = document.createElement('strong');
  const category = document.createElement('small');
  card.type = 'button';
  card.className = 'project-card';
  card.dataset.work = work.id;
  card.dataset.frame = work.frameType || '';
  card.dataset.media = work.mediaType;
  card.setAttribute('aria-haspopup', 'dialog');
  image.className = 'project-image';
  showCover(img, work);
  img.alt = work.alt || '';
  img.loading = 'lazy';
  image.append(img);
  if (work.mediaType === 'video') {
    const mark = document.createElement('span');
    mark.className = 'play-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '▶';
    image.append(mark);
  }
  caption.className = 'project-caption';
  title.textContent = work.title;
  category.textContent = [work.category, work.year].filter(Boolean).join(' · ');
  caption.append(title, category);
  card.append(image, caption);
  card.addEventListener('click', () => displayWork(work));
  return card;
}

const catalogReady = loadCatalog().then(works => {
  const grid = $('project-grid');
  if (works?.length) {
    const first = works[0];
    $('featured-work').dataset.frame = first.frameType || '';
    $('featured-title').textContent = first.title;
    $('featured-image').alt = first.alt || first.title;
    showCover($('featured-image'), first);
    $('featured-work').hidden = false;
    grid.append(...works.map(projectCard));
  }
  else grid.textContent = works ? 'Nenhuma obra publicada.' : 'O catálogo está temporariamente indisponível. Atualize a página para tentar novamente.';
  galleryWorks = Array.from({ length: 4 }, (_, index) => works?.find(work => work.gallerySlot === index + 1));
  for (const [index, work] of galleryWorks.entries()) {
    if (work) stop.add(new Option(work.title, String(index)));
  }
  stop.add(new Option('Igreja da Vila Prudente', 'church'));
});

const contactList = [
  { label: contact.email, url: 'mailto:' + contact.email },
  { label: contact.instagramHandle, url: contact.instagram },
];
if (contactList.length) {
  $('contact-links').replaceChildren();
  for (const { label, url } of contactList) {
    if (!/^(mailto:|https:\/\/)/i.test(url)) continue;
    const link = document.createElement('a');
    link.href = url;
    link.className = 'text-link';
    link.textContent = label;
    $('contact-links').append(link);
    $('footer-contacts').append(link.cloneNode(true));
    $('about-contacts').append(link.cloneNode(true));
  }
}

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => {
    button.closest('dialog').close();
  });
});
workDialog.addEventListener('close', () => {
  disposePlayer?.();
  disposePlayer = undefined;
  gallery?.setSuspended(false);
  if (gallery && document.activeElement === document.body) host.focus({ preventScroll: true });
});
settings.addEventListener('close', () => gallery?.setSuspended(false));
entry.addEventListener('click', () => settings.showModal());
$('gallery-settings').addEventListener('click', () => {
  gallery?.setSuspended(true);
  settings.showModal();
});

const reduced = $('reduced-motion');
reduced.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
const galleryOptions = () => ({
  sensitivity: Number($('sensitivity').value),
  reduced: reduced.checked,
});
for (const control of [reduced, $('sensitivity')]) {
  control.addEventListener('input', () => gallery?.adjust(galleryOptions()));
}

function loadAFrame() {
  if (window.AFRAME) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'vendor/aframe.min.js';
    script.onload = () => window.AFRAME ? resolve() : reject(new Error('A-Frame indisponível'));
    script.onerror = () => {
      script.remove();
      reject(new Error('Falha ao carregar A-Frame'));
    };
    document.head.append(script);
  });
}

confirm.addEventListener('click', async () => {
  settings.close();
  if (gallery || opening) return;
  opening = true;
  entry.disabled = true;
  status.textContent = 'Carregando a galeria…';
  try {
    const gl = document.createElement('canvas');
    const test = gl.getContext('webgl2');
    if (!test) throw new Error('WebGL 2 está indisponível neste navegador.');
    test.getExtension('WEBGL_lose_context')?.loseContext();
    await Promise.all([loadAFrame(), catalogReady]);
    const { openGallery } = await import('./gallery.js?v=20261204-couche');
    host.hidden = false;
    gallery = await openGallery(host, $('move-pad'), galleryWorks, displayWork, galleryOptions(), atChurch => {
      churchLinks.hidden = !atChurch;
    });
    $('gallery-cover').hidden = true;
    $('gallery-tools').hidden = false;
    $('move-pad').hidden = false;
    confirm.textContent = 'Voltar à visita';
    host.focus({ preventScroll: true });
    $('gallery-stage').scrollIntoView({ block: 'center', behavior: reduced.checked ? 'instant' : 'auto' });
    status.textContent = '';
    gallery.scene.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      gallery.destroy();
      gallery = undefined;
      host.replaceChildren();
      host.hidden = true;
      $('gallery-cover').hidden = false;
      $('gallery-tools').hidden = true;
      churchLinks.hidden = true;
      $('move-pad').hidden = true;
      confirm.textContent = 'Começar visita';
      status.textContent = 'A conexão gráfica foi interrompida. Tente entrar novamente.';
    }, { once: true });
  } catch (error) {
    console.warn(error);
    host.replaceChildren();
    host.hidden = true;
    status.textContent = 'A visita 3D está indisponível neste navegador. Você pode abrir as obras em Projetos.';
  } finally {
    entry.disabled = false;
    opening = false;
  }
});

stop.addEventListener('change', () => {
  gallery?.go(stop.value);
  host.focus({ preventScroll: true });
});
function returnToStart() {
  stop.value = 'start';
  gallery?.go('start');
  host.focus({ preventScroll: true });
}
$('reset-gallery').addEventListener('click', returnToStart);
$('church-return').addEventListener('click', returnToStart);

if (ambientAudio) {
  const audio = new Audio(ambientAudio);
  audio.preload = 'none';
  audio.loop = true;
  const enabled = $('sound-enabled');
  const volume = $('sound-volume');
  const soundStatus = $('sound-status');
  $('sound-settings').hidden = false;
  audio.volume = Number(volume.value);
  enabled.addEventListener('change', async () => {
    soundStatus.textContent = '';
    if (!enabled.checked) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
      if (!enabled.checked) audio.pause();
    } catch {
      if (!enabled.checked) return;
      enabled.checked = false;
      soundStatus.textContent = 'Áudio indisponível.';
    }
  });
  volume.addEventListener('input', () => {
    try { audio.volume = Number(volume.value); } catch { /* Volume controlado pelo dispositivo. */ }
  });
}
