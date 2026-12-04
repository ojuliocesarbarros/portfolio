export const works = [
  {
    id: 'beco',
    title: 'Beco urbano em moldura dourada',
    thumbnail: 'assets/beco.png',
    image: 'assets/beco-original.png',
    texture: 'assets/beco.png',
    category: 'Imagem artística',
    alt: 'Viela de fachadas coloridas e figura sentada em moldura dourada ornamentada',
    description: 'Olhando de dentro da viela, o quadro reúne o emaranhado de fios, os vãos entre as casas e a pausa de uma figura sentada. A moldura dourada dá escala de retrato a uma cena cotidiana.',
  },
  {
    id: 'retrato',
    title: 'Retrato em carvão com pingente estelar',
    image: 'assets/retrato.png',
    category: 'Retrato',
    alt: 'Figura de cartola sorri com um charuto, uma garrafa, uma bengala e um pingente estrelado',
    description: 'Sobre o fundo escuro, o riso e o gesto dos braços dão movimento ao retrato. A luz se concentra na fumaça, no pingente e nas mãos.',
  },
  {
    id: 'couro',
    title: 'Couro e sombra',
    image: 'assets/couro.jpg',
    category: 'Fotografia · título provisório',
    alt: 'Peça de couro com medalhas e crucifixo pendurada diante de uma parede pintada',
    description: 'A luz recorta as costuras do couro e prolonga a forma do objeto na parede. Medalhas, sombra e pintura dividem o mesmo plano.',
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
  provisional: Boolean(work.description),
  ...work,
}));

export const contact = {
  email: 'contatojcdavp@gmail.com',
  instagram: 'https://www.instagram.com/ojcdavp/',
  instagramHandle: '@ojcdavp',
};

// Caminho para um arquivo de áudio autorizado e incluído em assets/.
export const ambientAudio = '';
