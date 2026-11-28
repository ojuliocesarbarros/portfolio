import { works, contact, ambientAudio } from './data.js';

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

function displayWork(work) {
  if (workDialog.open) return;
  $('work-title').textContent = work.title;
  $('work-category').textContent = work.category;
  $('work-description').textContent = work.description;
  $('work-img').src = work.image;
  $('work-img').alt = work.alt;
  $('work-details').replaceChildren();
  for (const [label, key] of [['Técnica', 'technique'], ['Ano', 'year']]) {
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

for (const [index, work] of works.entries()) {
  const card = document.createElement('button');
  const image = document.createElement('span');
  const img = document.createElement('img');
  const caption = document.createElement('span');
  const title = document.createElement('strong');
  const category = document.createElement('small');
  card.type = 'button';
  card.className = 'project-card';
  card.dataset.work = work.id;
  card.setAttribute('aria-haspopup', 'dialog');
  image.className = 'project-image';
  img.src = work.thumbnail || work.image;
  img.alt = work.alt;
  img.loading = 'lazy';
  image.append(img);
  caption.className = 'project-caption';
  title.textContent = work.title;
  category.textContent = [work.category, work.year].filter(Boolean).join(' · ');
  caption.append(title, category);
  card.append(image, caption);
  card.addEventListener('click', () => displayWork(work));
  $('project-grid').append(card);
  stop.add(new Option(work.title, String(index)));
}

const contactList = [
  ...(contact.email ? [{ label: 'E-mail', url: 'mailto:' + contact.email }] : []),
  ...(contact.instagram ? [{ label: 'Instagram', url: contact.instagram }] : []),
  ...contact.other,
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
  }
}

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => {
    button.closest('dialog').close();
    gallery?.setSuspended(false);
  });
});
workDialog.addEventListener('close', () => {
  gallery?.setSuspended(false);
  if (gallery && document.activeElement === document.body) host.focus({ preventScroll: true });
});
settings.addEventListener('close', () => gallery?.setSuspended(false));
for (const dialog of [workDialog, settings]) {
  dialog.addEventListener('cancel', () => gallery?.setSuspended(false));
}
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
    await loadAFrame();
    const { openGallery } = await import('./gallery.js');
    host.hidden = false;
    gallery = await openGallery(host, $('move-pad'), works, displayWork, galleryOptions());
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
      $('move-pad').hidden = true;
      confirm.textContent = 'Começar visita';
      status.textContent = 'A conexão gráfica foi interrompida. Tente entrar novamente.';
    }, { once: true });
  } catch (error) {
    console.warn(error);
    host.replaceChildren();
    host.hidden = true;
    status.textContent = 'A visita 3D está indisponível neste navegador. Você pode abrir as quatro obras em Projetos.';
  } finally {
    entry.disabled = false;
    opening = false;
  }
});

stop.addEventListener('change', () => {
  gallery?.go(stop.value);
  host.focus({ preventScroll: true });
});
$('reset-gallery').addEventListener('click', () => {
  stop.value = 'start';
  gallery?.go('start');
  host.focus({ preventScroll: true });
});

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
