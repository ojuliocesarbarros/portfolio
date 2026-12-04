export const works = [
  {
    id: 'guia-de-frente',
    title: 'Guia de frente',
    technique: 'Nanquim sobre papel couché 180 g/m²',
    dimensions: '21 × 29,7 cm (A4)',
    alt: 'Desenho em nanquim de uma figura com adereços de penas, segurando um maracá e cercada por pássaros.',
  },
  {
    id: 'o-ultimo-transe',
    title: 'O último transe',
    technique: 'Carvão sobre papel couché 180 g/m²',
    dimensions: '21 × 29,7 cm (A4)',
    alt: 'Desenho em carvão de uma figura de chapéu com charuto, garrafa e bengala.',
  },
  {
    id: 'ori-prospero',
    title: 'Orí próspero',
    technique: 'Aquarela sobre papel couché 180 g/m²',
    dimensions: '21 × 29,7 cm (A4)',
    alt: 'Aquarela com um rosto azul sob uma forma amarela e verde.',
  },
  {
    id: 'provisoria',
    title: 'Funk psicodélico. JCDAVP',
    mediaType: 'video',
    youtubeVideoId: 'L3WFaYNu1Bo',
    category: 'Vídeo',
  },
].map((work, index) => ({
  artist: 'Júlio César de Barros',
  mediaType: 'image',
  published: true,
  displayOrder: index + 1,
  gallerySlot: index + 1,
  frameType: 'dourada',
  ...(work.mediaType === 'video' ? {} : {
    image: 'assets/' + work.id + '.jpg',
    thumbnail: 'assets/' + work.id + '-mini.jpg',
    category: work.technique.split(' sobre ')[0],
  }),
  ...work,
}));

export const contact = {
  email: 'contatojcdavp@gmail.com',
  instagram: 'https://www.instagram.com/ojcdavp/',
  instagramHandle: '@ojcdavp',
};

// Caminho para um arquivo de áudio autorizado e incluído em assets/.
export const ambientAudio = '';
