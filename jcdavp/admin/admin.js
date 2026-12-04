import {
  api, configured, json, listWorks, resolveWork, storagePath, youtubeId,
} from '../js/catalog.js';
import { renderVideo } from '../js/video.js';
import { cleanUploads, prepareImage, uploadImage } from './uploads.js';

const $ = id => document.getElementById(id);
const login = $('login');
const editor = $('editor');
const field = name => editor.elements.namedItem(name);
const notice = $('notice');
const status = $('editor-status');
const preview = $('preview-dialog');
const deleteDialog = $('delete-dialog');
const defaults = { artist: 'Júlio César de Barros', media_type: 'image', display_order: 1 };
const values = ['title', 'artist', 'year', 'technique', 'dimensions', 'category', 'description', 'alt',
  'media_type', 'display_order', 'gallery_slot', 'frame_type'];
let session;
let rows = [];
let editing;
let revokePreview;
let disposePlayer;

notice.textContent = configured ? '' : 'O painel precisa ser conectado ao Supabase antes de aceitar acessos.';
login.hidden = !configured;

function authenticate(grant, payload) {
  return api('/auth/v1/token?grant_type=' + grant, { method: 'POST', ...json(payload) });
}

async function accessToken() {
  if (!session) throw new Error('Entre para continuar.');
  if (Date.now() + 45000 >= (session.expires_at * 1000)) {
    try {
      session = await authenticate('refresh_token', { refresh_token: session.refresh_token });
    } catch {
      closeSession('A sessão expirou. Entre novamente.');
      throw new Error('A sessão expirou.');
    }
  }
  return session.access_token;
}

function closeSession(message = '') {
  session = undefined;
  rows = [];
  if (preview.open) preview.close();
  if (deleteDialog.open) deleteDialog.close();
  $('list').replaceChildren();
  fillEditor();
  $('workspace').hidden = true;
  login.hidden = !configured;
  notice.textContent = message;
}

function showMediaFields() {
  const video = field('media_type').value === 'video';
  $('youtube-field').hidden = !video;
  field('youtube').required = video;
  field('media').required = !video && !(editing?.media_type === 'image' && editing.image_url);
  $('upload-label').textContent = video ? 'Imagem de capa (opcional)' : 'Imagem da obra';
  $('remove-cover').hidden = !(video && editing?.media_type === 'video' && editing.thumbnail_url);
}

function fillEditor(row) {
  editing = row;
  editor.reset();
  const data = row || { ...defaults, display_order: Math.min(99999, Math.max(0, ...rows.map(item => item.display_order)) + 1) };
  for (const key of values) field(key).value = data[key] ?? '';
  field('published').checked = row?.published ?? false;
  field('youtube').value = row?.youtube_video_id ? 'https://youtu.be/' + row.youtube_video_id : '';
  $('editor-title').textContent = row ? 'Editar obra' : 'Nova obra';
  $('delete').hidden = !row;
  status.textContent = '';
  showMediaFields();
  for (const button of $('list').querySelectorAll('button')) {
    button.setAttribute('aria-current', String(button.dataset.id === row?.id));
  }
}

function renderList() {
  const list = $('list');
  list.replaceChildren();
  for (const row of rows) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = row.id;
    const title = document.createElement('strong');
    title.textContent = row.title;
    const caption = document.createElement('span');
    caption.textContent = [row.published ? 'Publicada' : 'Rascunho',
      row.gallery_slot ? 'Posição ' + row.gallery_slot : 'Somente Projetos',
      'Ordem ' + row.display_order].join(' · ');
    button.append(title, caption);
    button.addEventListener('click', () => {
      fillEditor(row);
      $('editor-title').scrollIntoView({ block: 'nearest' });
      field('title').focus({ preventScroll: true });
    });
    item.append(button);
    list.append(item);
  }
  if (!rows.length) {
    const empty = document.createElement('li');
    empty.textContent = 'Nenhuma obra no catálogo.';
    list.append(empty);
  }
}

function readWork() {
  const work = Object.fromEntries(values.map(key => [key, field(key).value.trim() || null]));
  if (!work.title) throw new Error('Informe o título da obra.');
  work.display_order = Number(work.display_order);
  work.gallery_slot = work.gallery_slot ? Number(work.gallery_slot) : null;
  const occupied = rows.find(row => row.gallery_slot === work.gallery_slot && row.id !== editing?.id);
  if (work.gallery_slot && occupied) throw new Error('Esta posição está ocupada por “' + occupied.title + '”. Libere-a antes de atribuí-la.');
  work.published = field('published').checked;
  work.youtube_video_id = work.media_type === 'video' ? youtubeId(field('youtube').value) : null;
  if (work.media_type === 'video' && !work.youtube_video_id) throw new Error('Informe um link válido de vídeo do YouTube.');
  const sameType = editing?.media_type === work.media_type;
  work.image_url = sameType ? editing.image_url : null;
  work.thumbnail_url = sameType && !(work.media_type === 'video' && field('clear_cover').checked)
    ? editing.thumbnail_url : null;
  work.provisional = Boolean(editing?.provisional && editing.description === work.description);
  return work;
}

async function whileBusy(label, action) {
  status.textContent = label;
  $('fields').disabled = true;
  $('new').disabled = true;
  $('logout').disabled = true;
  const list = $('list');
  list.inert = true;
  try {
    await action();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    $('fields').disabled = false;
    $('new').disabled = false;
    $('logout').disabled = false;
    list.inert = false;
  }
}

function rowPath(row) {
  return '/rest/v1/jcdavp_works' + (row
    ? '?id=eq.' + encodeURIComponent(row.id) + '&updated_at=eq.' + encodeURIComponent(row.updated_at)
    : '');
}

async function removeUnused(paths, token) {
  const rejects = paths.filter(storagePath);
  if (!rejects.length) return true;
  // Consulte o estado persistido antes de remover arquivos. Uma gravação pode ter
  // sido concluída mesmo se a resposta anterior não chegou ao navegador.
  try {
    const latest = await listWorks(token);
    const used = new Set(latest.flatMap(row => [row.image_url, row.thumbnail_url]));
    await cleanUploads(rejects.filter(path => !used.has(path)), token);
    return true;
  } catch {
    return false;
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = login.querySelector('button');
  submit.disabled = true;
  notice.textContent = 'Verificando o acesso…';
  const data = new FormData(login);
  login.elements.password.value = '';
  try {
    session = await authenticate('password', { email: data.get('email'), password: data.get('password') });
    const allowed = await api('/rest/v1/rpc/jcdavp_is_admin', {
      token: session.access_token, method: 'POST', ...json({}),
    });
    if (allowed !== true) throw new Error('Acesso restrito');
    rows = await listWorks(session.access_token);
    renderList();
    fillEditor();
    login.reset();
    login.hidden = true;
    $('workspace').hidden = false;
    notice.textContent = '';
    $('new').focus();
  } catch {
    closeSession('Não foi possível entrar. Confira os dados e a autorização no Supabase.');
  } finally {
    submit.disabled = false;
  }
});

$('logout').addEventListener('click', async () => {
  const token = session?.access_token;
  closeSession('Sessão encerrada.');
  if (token) await api('/auth/v1/logout?scope=local', { token, method: 'POST' }).catch(() => {});
});
$('new').addEventListener('click', () => { fillEditor(); field('title').focus(); });
field('media_type').addEventListener('change', showMediaFields);

editor.addEventListener('submit', event => {
  event.preventDefault();
  const file = field('media').files[0];
  whileBusy('Salvando…', async () => {
    const work = readWork();
    const token = await accessToken();
    const original = editing;
    const uploaded = [];
    let saved;
    try {
      if (file) {
        const [image, thumbnail] = await uploadImage(file, token, uploaded);
        work.image_url = work.media_type === 'image' ? image : null;
        work.thumbnail_url = thumbnail;
      }
      const request = json(work);
      saved = await api(rowPath(original), {
        ...request, token, method: original ? 'PATCH' : 'POST',
        headers: { ...request.headers, Prefer: 'return=representation' },
      });
      if (saved?.length !== 1) throw new Error('Houve uma alteração em outra sessão. Recarregue o painel antes de salvar.');
    } catch (error) {
      await removeUnused(uploaded, token);
      throw error;
    }
    const files = [original?.image_url, original?.thumbnail_url, ...uploaded];
    const cleaned = await removeUnused(files, token);
    const updated = saved[0];
    rows = [...rows.filter(row => row.id !== updated.id), updated].sort((a, b) =>
      a.display_order - b.display_order || a.id.localeCompare(b.id));
    renderList();
    fillEditor(updated);
    status.textContent = cleaned ? 'Obra salva.' : 'Obra salva. O Storage ainda pode conter arquivos antigos.';
  });
});

$('delete').addEventListener('click', () => {
  deleteDialog.returnValue = 'cancel';
  deleteDialog.showModal();
});
deleteDialog.addEventListener('close', () => {
  if (deleteDialog.returnValue !== 'delete' || !editing) return;
  whileBusy('Excluindo…', async () => {
    const token = await accessToken();
    const row = editing;
    const deleted = await api(rowPath(row), { token, method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (deleted?.length !== 1) throw new Error('A obra mudou em outra sessão. Recarregue o painel.');
    const cleaned = await removeUnused([row.image_url, row.thumbnail_url], token);
    rows = rows.filter(item => item.id !== row.id);
    renderList();
    fillEditor();
    status.textContent = cleaned ? 'Obra excluída.' : 'Obra excluída. O Storage ainda pode conter arquivos antigos.';
  });
});

$('preview').addEventListener('click', () => {
  if (!editor.reportValidity()) return;
  const file = field('media').files[0];
  whileBusy('Preparando prévia…', async () => {
    const data = readWork();
    const work = await resolveWork(data, await accessToken());
    if (file) {
      const { original } = await prepareImage(file);
      const url = URL.createObjectURL(original);
      revokePreview = () => URL.revokeObjectURL(url);
      work.image = url;
      work.thumbnail = url;
    }
    $('preview-title').textContent = work.title;
    $('preview-details').textContent = [work.artist, work.category, work.technique, work.year, work.dimensions].filter(Boolean).join(' · ');
    $('preview-description').textContent = work.description || '';
    const media = $('preview-media');
    if (work.mediaType === 'video') {
      const holder = document.createElement('div');
      holder.className = 'work-video';
      media.replaceChildren(holder);
      disposePlayer = renderVideo(holder, work);
    } else {
      const img = document.createElement('img');
      img.alt = work.alt;
      img.src = work.image;
      media.replaceChildren(img);
    }
    preview.showModal();
    status.textContent = '';
  });
});
$('close-preview').addEventListener('click', () => preview.close());
preview.addEventListener('close', () => {
  disposePlayer?.();
  revokePreview?.();
  disposePlayer = undefined;
  revokePreview = undefined;
  $('preview-media').replaceChildren();
});
