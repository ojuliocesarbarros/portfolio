import { showCover, youtubeEmbed } from './catalog.js?v=20261204-couche';

let youtubeApi;
function loadPlayerApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApi) return youtubeApi;
  youtubeApi = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => fail(), 10000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      youtubeApi = undefined;
      reject(new Error('YouTube indisponível'));
    }
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(window.YT);
    };
    script.onerror = fail;
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.append(script);
  });
  return youtubeApi;
}

export function renderVideo(container, work) {
  container.replaceChildren();
  const embed = youtubeEmbed(work.youtubeVideoId);
  if (!embed) return;
  const screen = document.createElement('div');
  screen.className = 'video-screen';
  const cover = document.createElement('img');
  cover.alt = '';
  showCover(cover, work);
  const button = document.createElement('button');
  button.className = 'button primary';
  button.type = 'button';
  button.textContent = 'Carregar vídeo';
  const note = document.createElement('p');
  note.className = 'video-note';
  note.setAttribute('role', 'status');
  const message = document.createElement('span');
  message.textContent = 'Se o vídeo estiver indisponível aqui, ';
  const link = document.createElement('a');
  link.href = 'https://www.youtube.com/watch?v=' + work.youtubeVideoId;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'abra no YouTube';
  note.append(message, link, '.');
  screen.append(cover, button);
  container.append(screen, note);
  let player;
  button.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = embed + '?enablejsapi=1&playsinline=1&rel=0&origin=' + encodeURIComponent(location.origin);
    iframe.title = work.title;
    iframe.allow = 'encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    screen.replaceChildren(iframe);
    iframe.focus();
    loadPlayerApi().then(YT => {
      if (!iframe.isConnected) return;
      player = new YT.Player(iframe, {
        events: {
          onError: () => {
            message.textContent = 'O YouTube não permitiu reproduzir este vídeo aqui. Se disponível, ';
          },
        },
      });
    }).catch(() => { message.textContent = 'Se a incorporação estiver indisponível, '; });
  }, { once: true });
  return () => {
    try { player?.destroy(); } finally { container.replaceChildren(); }
  };
}
