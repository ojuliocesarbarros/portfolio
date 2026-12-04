import { artworkCover } from './catalog.js?v=20261204-couche';

// x mínimo, x máximo, z mínimo, z máximo, em unidades de cena.
export const passages = [
  [-1.45, 1.45, -8.35, 5.7],
  [-1.45, 7.45, -8.35, -5.7],
  [4.65, 7.45, -15.35, -5.7],
  [-.45, 7.45, -15.35, -12.65],
  [-.45, 2.25, -18.2, -12.65],
  [-3.45, 5.25, -24.85, -18.2],
];

export const start = { x: 0, z: 4.65, yaw: -.10 };
export const church = { x: .9, z: -19.25, yaw: 0, pitch: .23 };
export const inChurchSquare = ({ z }) => z < -18.65;
export const stations = [
  { wall: [1.45, .20, -Math.PI / 2], size: [1.66, 1.66], frame: 'ornamentada', pose: { x: -.62, z: .20, yaw: -Math.PI / 2 } },
  { wall: [3.65, -8.35, 0], size: [1.04, 1.38], frame: 'preta', pose: { x: 3.65, z: -6.02, yaw: 0 } },
  { wall: [7.45, -10.65, -Math.PI / 2], size: [1.02, 1.36], frame: 'dourada', pose: { x: 5.02, z: -10.65, yaw: -Math.PI / 2 } },
  { wall: [4.02, -15.35, 0], size: [1.38, 1.08], frame: 'minimalista', pose: { x: 4.02, z: -13.02, yaw: 0 } },
];

// Rotas de visita seguem os eixos das passagens até as curvas.
export const routeNodes = [
  { x: 0, z: -7.02 },
  { x: 6.03, z: -7.02 },
  { x: 6.03, z: -14.00 },
  { x: .92, z: -14.00 },
  { x: .9, z: -17.7 },
];

export function canStand(x, z, radius = .24) {
  const points = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
    [.707, .707], [.707, -.707], [-.707, .707], [-.707, -.707]];
  return points.every(([dx, dz]) => passages.some(([left, right, north, south]) =>
    x + dx * radius >= left && x + dx * radius <= right &&
    z + dz * radius >= north && z + dz * radius <= south));
}

export function clearSegment(a, b) {
  const samples = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .16);
  for (let step = 1; step <= samples; step++) {
    const t = step / samples;
    if (!canStand(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

function randomSource(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

async function makeSprayTexture(THREE) {
  const stencil = new Image();
  stencil.src = new URL('../assets/ilustracao-spray.png', import.meta.url).href;
  await stencil.decode();
  const canvas = document.createElement('canvas');
  const margin = 6;
  canvas.width = stencil.naturalWidth + margin * 2;
  canvas.height = stencil.naturalHeight + margin * 2;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(stencil, margin, margin);
  const mask = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const paint = ctx.createImageData(canvas.width, canvas.height);
  const grain = randomSource(933);
  const offsets = [-3, 3, -3 * canvas.width, 3 * canvas.width,
    -2 * canvas.width - 2, -2 * canvas.width + 2, 2 * canvas.width - 2, 2 * canvas.width + 2];
  for (let y = 3; y < canvas.height - 3; y++) {
    for (let x = 3; x < canvas.width - 3; x++) {
      const pixel = y * canvas.width + x;
      const index = pixel * 4;
      const edge = offsets.reduce((sum, offset) => sum + mask.data[(pixel + offset) * 4 + 3], 0) / offsets.length;
      const density = grain();
      const coverage = density < .08 ? .48 : .73 + density * .27;
      const overspray = edge * (density > .87 ? .33 : .055);
      paint.data[index] = 23;
      paint.data[index + 1] = 20;
      paint.data[index + 2] = 18;
      paint.data[index + 3] = mask.data[index + 3] * coverage + overspray;
    }
  }
  ctx.putImageData(paint, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function surfaceImage(kind, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = randomSource(71);
  ctx.fillStyle = kind === 'brick' ? '#bdb1a1' : '#bdb8ad';
  ctx.fillRect(0, 0, size, size);
  if (kind === 'brick') {
    const rows = 8;
    const cols = 4;
    for (let row = 0; row < rows; row++) {
      for (let col = -1; col < cols; col++) {
        const x = (col + (row % 2) * .5) * size / cols;
        const y = row * size / rows;
        const brightness = 39 + random() * 22;
        ctx.fillStyle = `hsl(${13 + random() * 10} 43% ${brightness}%)`;
        ctx.fillRect(x + 1, y + 2, size / cols - 3, size / rows - 4);
        ctx.strokeStyle = '#49302044';
        ctx.beginPath();
        for (let k = 1; k < 4; k++) {
          ctx.moveTo(x + 5, y + k * size / 40);
          ctx.lineTo(x + size / cols - 4, y + k * size / 40);
        }
        ctx.stroke();
      }
    }
  }
  if (kind !== 'brick') {
    for (let i = 0; i < 58; i++) {
      const x = random() * size;
      const y = random() * size;
      const radius = (random() * .17 + .025) * size;
      const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
      stain.addColorStop(0, i % 2 ? '#5b4e3d24' : '#f5e7cb30');
      stain.addColorStop(1, '#bdb8ad00');
      ctx.fillStyle = stain;
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
  }
  for (let i = 0; i < size * 29; i++) {
    ctx.fillStyle = random() > .5 ? '#ffffff1d' : '#251c1824';
    ctx.fillRect(random() * size, random() * size, .6 + random() * 1.8, .6 + random() * 2.2);
  }
  if (kind === 'ground') {
    ctx.strokeStyle = '#514b413f';
    ctx.lineWidth = size / 115;
    for (let i = -1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-4, i * size / 2 + size / 6);
      ctx.lineTo(size, i * size / 2 + size / 7);
      ctx.stroke();
    }
  }
  return canvas;
}

export async function buildArchitecture(scene, THREE, works, mobile) {
  const world = new THREE.Group();
  const root = new THREE.Group();
  world.add(root);
  const targets = [];
  const sprayTexture = makeSprayTexture(THREE).catch(() => null);
  const cached = new Map();
  const size = mobile ? 128 : 256;
  const maps = new Map();
  for (const kind of ['brick', 'plaster', 'ground']) maps.set(kind, surfaceImage(kind, size));

  function material(color, metalness = 0, map = null) {
    if (map) return new THREE.MeshStandardMaterial({ color, metalness, map, roughness: .83 });
    const key = color + ':' + metalness;
    if (!cached.has(key)) cached.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness: .83 }));
    return cached.get(key);
  }

  function surface(kind, color, repeatX, repeatY) {
    const map = new THREE.CanvasTexture(maps.get(kind));
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.anisotropy = mobile ? 1 : 4;
    return material(color, 0, map);
  }

  function box(parent, at, dimensions, finish, casts = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), finish);
    mesh.position.set(...at);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function facade(x, z, angle, width, height, bottom, end, color, upperColor = '#d0b6a1') {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = angle;
    root.add(group);
    const depth = 1.05;
    box(group, [0, bottom / 2, -depth / 2], [width, bottom, depth],
      surface(end, color, width / 1.4, bottom / 1.3), true);
    const upper = height - bottom;
    if (upper > .05) {
      box(group, [0, bottom + upper / 2, -.49], [width - .018, upper, 1.12],
        surface('brick', upperColor, width / 1.4, upper / 1.3), true);
      box(group, [0, bottom, -.38], [width + .08, .15, 1.37], material('#867e73'), true);
    }
    box(group, [0, height + .055, -.45], [width + .12, .14, 1.48], material('#7e7770'), true);
    return group;
  }

  function gate(parent, at, width, height, color, bars = false) {
    const [x, y] = at;
    const steel = material(color, .22);
    box(parent, [x, y, .022], [width + .13, height + .13, .07], material('#504944'));
    box(parent, [x, y, .065], [width, height, .05], bars ? material('#3e3936') : steel);
    const count = Math.floor(width / .105);
    for (let bar = 0; bar <= count; bar++) {
      const side = x - width / 2 + width * bar / count;
      box(parent, [side, y, .102], [bars ? .022 : .035, height, .036], steel);
    }
    for (const dy of [-.48, 0, .48]) {
      box(parent, [x, y + dy * height, .118], [width, .03, .025], steel);
    }
    box(parent, [x + width * .34, y - .05, .132], [.09, .035, .055], material('#292a26', .36));
  }

  function louver(parent, x, y, width, height, color) {
    box(parent, [x, y, .04], [width, height, .08], material('#303431'));
    const finish = material(color, .1);
    for (let i = 0; i < 12; i++) {
      const slat = box(parent, [x, y + ((i - 5.5) / 12) * height, .10], [width, height / 16, .045], finish);
      slat.rotation.x = -.26;
    }
    for (const dx of [-.49, 0, .49]) box(parent, [x + dx * width, y, .135], [.035, height, .023], finish);
    box(parent, [x, y - height / 2, .12], [width + .13, .055, .23], material('#a8a196'));
  }

  function conduit(parent, x, height, y = 0) {
    const finish = material('#d0c7b6');
    box(parent, [x, y + height / 2, .083], [.072, height, .078], finish);
    for (let i = 1; i < height; i += .79) {
      box(parent, [x, y + i, .104], [.103, .036, .088], material('#6b6b60'));
    }
  }

  function meter(parent, x, y) {
    box(parent, [x, y, .087], [.22, .34, .16], material('#77766b'));
    box(parent, [x, y + .015, .178], [.136, .16, .024], material('#a5a597', .27));
    box(parent, [x, y + 1.16, .060], [.026, 2.1, .06], material('#4b4946'));
  }

  const leftA = facade(-1.45, 3.75, Math.PI / 2, 3.9, 4.85, 3.0, 'plaster', '#c1b8a8');
  const leftB = facade(-1.45, -.47, Math.PI / 2, 4.55, 6.25, 2.95, 'plaster', '#b7aa9d');
  const leftC = facade(-1.45, -5.52, Math.PI / 2, 5.66, 5.55, 2.10, 'brick', '#cab7a2');
  const rightA = facade(1.45, 4.03, -Math.PI / 2, 3.34, 4.85, 3.10, 'plaster', '#bdb3a5');
  const rightB = facade(1.45, .36, -Math.PI / 2, 4, 5.85, 3.2, 'plaster', '#d1c2ae');
  const rightC = facade(1.45, -3.67, -Math.PI / 2, 4.06, 6.75, 2.55, 'brick', '#bcad9d');
  const southB = facade(3.75, -5.7, Math.PI, 4.6, 5.9, 3.05, 'plaster', '#b0afa5');
  const northA = facade(.11, -8.35, 0, 3.12, 5.7, 3.4, 'plaster', '#c5c5b8');
  const northB = facade(3.13, -8.35, 0, 2.92, 6.9, 3.05, 'brick', '#d1c7b7');
  const outerA = facade(7.45, -7.52, -Math.PI / 2, 3.65, 4.9, 3.3, 'plaster', '#9a9288');
  const outerB = facade(7.45, -10.89, -Math.PI / 2, 3.12, 5.75, 3.45, 'plaster', '#c7c1b8');
  const outerC = facade(7.45, -13.9, -Math.PI / 2, 2.9, 6.15, 2.85, 'brick', '#c6b49e');
  const innerA = facade(4.65, -10.5, Math.PI / 2, 4.3, 5.8, 3.0, 'plaster', '#989a8c');
  const southC = facade(2.55, -12.65, Math.PI, 4.2, 5.3, 3.2, 'plaster', '#b6ac9c');
  const northC = facade(4.85, -15.35, 0, 5.2, 4.95, 3.05, 'plaster', '#cfba95');
  const leftD = facade(-.45, -16.78, Math.PI / 2, 2.85, 5.9, 2.75, 'brick', '#c8b59e');
  const rightD = facade(2.25, -16.78, -Math.PI / 2, 2.85, 4.7, 3.3, 'plaster', '#baaf9d');
  const squareLeft = facade(-3.45, -21.53, Math.PI / 2, 6.65, 5.55, 3.1, 'plaster', '#c99d62');
  const squareRight = facade(5.25, -21.53, -Math.PI / 2, 6.65, 6.6, 3.05, 'brick', '#9e8d7b');
  facade(-1.95, -18.2, Math.PI, 3, 4.85, 2.85, 'plaster', '#c4a77d');
  facade(3.75, -18.2, Math.PI, 3, 5.2, 3.15, 'brick', '#bea796');
  gate(squareLeft, [-.5, 1.06], 1.28, 2.12, '#514840');
  conduit(squareRight, .85, 5.7);
  louver(squareRight, -.87, 3.65, .95, .74, '#8f877e');

  gate(leftA, [-.32, 1.05], 1.24, 2.1, '#4f5554', true);
  meter(leftA, 1, 1.45);
  louver(leftB, .4, 2.17, .89, .80, '#65716b');
  conduit(leftB, -1.52, 4.4);
  gate(leftC, [1.05, 1.05], .87, 2.1, '#64645c');
  gate(rightA, [.12, 1.06], 1.4, 2.12, '#875646', true);
  meter(rightA, -.95, 1.26);
  conduit(rightB, 1.65, 4.65);
  louver(rightB, -1.38, 2.10, .42, .53, '#817366');
  gate(rightC, [-.34, 1.02], .91, 2.04, '#805546');
  conduit(rightC, 1.26, 5.51, .22);
  gate(southB, [.61, 1.08], 1.14, 2.16, '#625e57', true);
  louver(northA, .28, 2.08, .8, .7, '#53716d');
  gate(northA, [-.84, 1.05], .65, 2.10, '#663c31');
  meter(northB, -1.13, 1.34);
  gate(outerA, [.43, 1.06], 1.42, 2.12, '#70736d');
  louver(outerB, -.98, 2.79, .50, .43, '#8b8277');
  conduit(outerB, 1.27, 4.87);
  gate(outerC, [.35, 1.04], 1.08, 2.08, '#5c544d', true);
  meter(innerA, .95, 1.31);
  conduit(innerA, -.88, 5.4);
  louver(southC, .3, 2.40, .93, .78, '#5b6c65');
  gate(northC, [1.38, 1.05], .82, 2.1, '#55504a', true);
  conduit(leftD, -1.4, 5.9);
  gate(leftD, [.93, 1.01], .71, 2.02, '#555851');
  gate(rightD, [-.63, 1.02], 1.24, 2.04, '#6a7168', true);
  louver(rightD, .93, 2.27, .70, .61, '#635c51');

  const chapel = facade(.9, -24.85, 0, 5.55, 4.55, 4.55, 'plaster', '#efaa36');
  const brick = surface('brick', '#925743', 1.7, 5);
  box(chapel, [0, .51, .015], [5.53, 1.02, .1], material('#8d513e'), true);
  box(chapel, [0, 2.9, .075], [1.62, 5.8, .29], brick, true);
  const pediment = new THREE.Shape();
  pediment.moveTo(-.81, 5.8);
  pediment.lineTo(0, 6.16);
  pediment.lineTo(.81, 5.8);
  pediment.closePath();
  const towerTop = new THREE.Mesh(new THREE.ExtrudeGeometry(pediment, { depth: .29, bevelEnabled: false }), brick);
  towerTop.position.z = -.07;
  towerTop.castShadow = true;
  chapel.add(towerTop);
  const cross = material('#77716a', .25);
  box(chapel, [0, 6.47, .06], [.075, .66, .09], cross);
  box(chapel, [0, 6.57, .06], [.51, .071, .09], cross);
  const medallion = new THREE.Mesh(new THREE.CircleGeometry(.33, 24), material('#c0a577'));
  medallion.position.set(0, 4.15, .235);
  chapel.add(medallion);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.35, .043, 6, 30), material('#6b4939'));
  ring.position.copy(medallion.position);
  chapel.add(ring);

  function archedOpening(x, base, width, rise, z) {
    const arch = new THREE.Shape();
    const r = width / 2;
    arch.moveTo(-r, 0);
    arch.lineTo(r, 0);
    arch.lineTo(r, rise);
    arch.absarc(0, rise, r, 0, Math.PI, false);
    arch.closePath();
    const recess = new THREE.Mesh(new THREE.ShapeGeometry(arch), material('#50433b'));
    recess.position.set(x, base, z);
    chapel.add(recess);
    const grille = material('#a89681', .18);
    for (const fraction of [-.8, -.53, -.26, 0, .26, .53, .8]) {
      const top = rise + Math.sqrt(1 - fraction ** 2) * r;
      box(chapel, [x + fraction * r, base + top / 2, z + .017], [.029, top, .028], grille);
    }
    for (let height = .12; height < rise; height += .25) {
      box(chapel, [x, base + height, z + .026], [width, .025, .026], grille);
    }
    const curve = new THREE.EllipseCurve(0, rise, r, r, 0, Math.PI);
    const trim = new THREE.CatmullRomCurve3(curve.getPoints(16).map(p => new THREE.Vector3(x + p.x, base + p.y, z + .025)));
    chapel.add(new THREE.Mesh(new THREE.TubeGeometry(trim, 18, .027, 5, false), grille));
  }
  archedOpening(0, .14, 1.19, 1.62, .23);
  for (const side of [-1, 1]) {
    box(chapel, [side * 1.57, 2.06, .04], [.86, 3.02, .18], brick, true);
    archedOpening(side * 1.57, 1.26, .52, 1.48, .143);
  }
  box(chapel, [0, .045, .37], [1.57, .09, .74], material('#9e8371'), true);
  facade(-2.65, -24.85, 0, 1.6, 4.6, 3.3, 'plaster', '#be8f5f');
  facade(4.46, -24.85, 0, 1.58, 5.9, 3.65, 'brick', '#ab9180');
  const closed = facade(0, 5.7, Math.PI, 2.9, 3.85, 2.9, 'plaster', '#aba591');
  gate(closed, [0, 1.1], 1.52, 2.2, '#6e7478');

  const pavement = box(root, [3, -.09, -9.5], [23, .18, 34], surface('ground', '#bfbaaa', 12, 16));
  pavement.receiveShadow = true;
  // Juntas, remendos e tampas mantêm o piso de navegação plano.
  for (const [x, z, w, length] of [[-.53, 2.15, .10, 4.6], [5.95, -9.3, .08, 3.37], [1.03, -16.7, .11, 3.1], [3.87, -7.44, .33, .66]]) {
    box(root, [x, .002, z], [w, .004, length], material('#878175'));
  }

  // Lajes em balanço, marquise metálica e caixas d'água.
  box(leftA, [0, 3.23, .22], [3.6, .14, .73], material('#827975'), true);
  box(rightC, [-.31, 3.01, .22], [2.23, .13, .66], material('#938a7a'), true);
  box(leftD, [1.1, 2.82, .52], [2.65, .07, 1.22], material('#77766b', .18), true);
  for (const x of [-.16, 2.35]) box(leftD, [x, 1.4, .93], [.05, 2.8, .05], material('#535752', .22));
  for (const [x, y, z, shade] of [[-2.04, 6.64, -1.03, '#444a4a'], [7.97, 6.12, -11.3, '#566169'], [1.95, 7.18, -3.1, '#43505c']]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(.37, .44, .61, mobile ? 8 : 16), material(shade));
    tank.position.set(x, y, z);
    root.add(tank);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .065, mobile ? 8 : 16), material('#434542'));
    top.position.set(x, y + .328, z);
    root.add(top);
  }

  function wire(a, b, droop, radius) {
    const first = new THREE.Vector3(...a);
    const last = new THREE.Vector3(...b);
    const middle = first.clone().lerp(last, .5);
    middle.y -= droop;
    const shape = new THREE.QuadraticBezierCurve3(first, middle, last);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(shape, 13, radius, 4, false), material('#3b3831'));
    root.add(cable);
  }
  for (const [a, b, count] of [
    [[-1.42, 4.30, 4.4], [1.43, 3.3, -2.6], 4],
    [[1.41, 4.78, -4.4], [-1.41, 4.36, -6.4], 3],
    [[.4, 4.52, -8.31], [4.01, 3.79, -5.74], 3],
    [[4.7, 3.50, -10.2], [7.40, 4.10, -9.0], 4],
    [[7.4, 4.39, -13.5], [2.55, 4.07, -15.32], 3],
    [[-.39, 3.96, -15.8], [2.2, 4.15, -17.9], 3],
    [[-3.4, 4.5, -19.8], [5.2, 4.9, -21.65], 4],
    [[-3.4, 5, -22.5], [5.2, 4.15, -19.1], 3],
  ]) {
    for (let i = 0; i < count; i++) wire([a[0], a[1] + i * .077, a[2]], [b[0], b[1] + i * .044, b[2] + i * .04], .49 + i * .09, i ? .011 : .018);
  }

  const sky = new THREE.HemisphereLight('#edf1ff', '#8e735a', 2.0);
  world.add(sky);
  const sun = new THREE.DirectionalLight('#fff1d7', 3.05);
  sun.position.set(-4, 13, -6);
  sun.target.position.set(3, 0, -7);
  sun.castShadow = true;
  const extent = 17;
  Object.assign(sun.shadow.camera, { left:-extent, right:extent, top:extent, bottom:-extent, near:.05, far:35 });
  const resolution = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(resolution, resolution);
  sun.shadow.normalBias = .055;
  sun.shadow.bias = -.0003;
  world.add(sun, sun.target);
  scene.object3D.background = new THREE.Color('#cedce0');
  scene.object3D.fog = new THREE.Fog('#c6c6b7', 22, 42);

  if (!mobile) {
    const glow = document.createElement('canvas');
    glow.width = 64;
    glow.height = 128;
    const ctx = glow.getContext('2d');
    const fade = ctx.createLinearGradient(0, 0, 64, 0);
    fade.addColorStop(0, '#fff0cc00');
    fade.addColorStop(.5, '#fff0cc63');
    fade.addColorStop(1, '#fff0cc00');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 128);
    const texture = new THREE.CanvasTexture(glow);
    texture.colorSpace = THREE.SRGBColorSpace;
    for (const [x, y, z, tilt] of [[.21, 4.35, -3.25, -.22], [5.98, 4.25, -12.05, -.23]]) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(.64, 4.6), new THREE.MeshBasicMaterial({
        map: texture, transparent: true, depthWrite: false, opacity: .24, side: THREE.DoubleSide,
      }));
      beam.position.set(x, y, z);
      beam.rotation.z = tilt;
      root.add(beam);
    }
  }

  const loader = new THREE.TextureLoader();
  const textures = await Promise.all(works.map(async (work) => {
    if (!work) return null;
    try {
      const texture = await loader.loadAsync(work.texture || artworkCover(work));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = mobile ? 1 : 4;
      return texture;
    } catch {
      // Mantém a moldura e permite acessar a ficha mesmo com falha da textura.
      return null;
    }
  }));

  const spray = await sprayTexture;
  if (spray) {
    const placements = [
      [leftB, .54, 1.17, .011, .91, .045, .88],
      [southB, -1.32, 1.25, .011, .86, -.09, .81],
      [outerC, -.89, 1.32, .011, .94, .032, .87],
      [rightD, .58, 1.16, .011, .71, -.055, .78],
      [chapel, -2.39, 1.53, .012, .91, -.034, .86],
    ];
    const ratio = spray.image.width / spray.image.height;
    for (const [wall, x, y, z, height, angle, opacity] of placements) {
      const ink = new THREE.MeshStandardMaterial({
        map: spray, transparent: true, opacity, alphaTest: .015, depthWrite: false, roughness: 1,
      });
      const imprint = new THREE.Mesh(new THREE.PlaneGeometry(height * ratio, height), ink);
      imprint.position.set(x, y, z);
      imprint.rotation.z = angle;
      imprint.receiveShadow = true;
      wall.add(imprint);
    }
  }

  for (const [index, station] of stations.entries()) {
    const work = works[index];
    const { wall: [x, z, rotation], size: [maxWidth, maxHeight] } = station;
    const frame = work?.frameType || station.frame;
    const texture = textures[index];
    const ratio = texture ? texture.image.width / texture.image.height : maxWidth / maxHeight;
    const fittedWidth = Math.min(maxWidth, maxHeight * ratio);
    const fittedHeight = Math.min(maxHeight, maxWidth / ratio);
    const width = frame === 'dourada' ? fittedWidth : maxWidth;
    const height = frame === 'dourada' ? fittedHeight : maxHeight;
    const group = new THREE.Group();
    group.position.set(x, 1.68, z);
    group.rotation.y = rotation;
    root.add(group);
    const finish = material(({ ornamentada: '#634521', preta: '#282320', dourada: '#9f7741', minimalista: '#d4bd9d' })[frame], .27);
    const inset = material(frame === 'dourada' ? '#d0a868' : '#574740', .20);
    const bar = frame === 'dourada' ? .07 : .04;
    if (frame === 'ornamentada') {
      box(group, [0, .05, .025], [width * .88, height * .74, .047], finish);
    } else {
      for (const sign of [-1, 1]) {
        box(group, [sign * (width + bar) / 2, 0, .07], [bar, height + bar * 2, .105], finish, true);
        box(group, [0, sign * (height + bar) / 2, .07], [width, bar, .105], finish, true);
        if (frame === 'dourada') {
          box(group, [sign * (width / 2 + .015), 0, .128], [.018, height + .04, .023], inset);
          box(group, [0, sign * (height / 2 + .014), .128], [width, .018, .023], inset);
        }
      }
    }
    const pictureWidth = Math.min(width, height * ratio);
    const pictureHeight = Math.min(height, width / ratio);
    if (frame !== 'ornamentada') box(group, [0, 0, .055], [width, height, .025], material('#312a25'));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(pictureWidth, pictureHeight), new THREE.MeshBasicMaterial({
      color: texture ? '#ffffff' : '#f2c299',
      map: texture, alphaTest: frame === 'ornamentada' ? .48 : 0, toneMapped: false,
    }));
    panel.position.z = .125;
    group.add(panel);
    if (!work) continue;
    panel.userData.work = work;
    targets.push(panel);
    if (work.mediaType === 'video') {
      const disk = new THREE.Mesh(new THREE.CircleGeometry(.145, 20), new THREE.MeshBasicMaterial({ color: '#1f191b' }));
      disk.position.z = .139;
      group.add(disk);
      const shape = new THREE.Shape();
      shape.moveTo(-.039, -.062);
      shape.lineTo(.062, 0);
      shape.lineTo(-.039, .062);
      shape.closePath();
      const icon = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#f8efe7' }));
      icon.position.z = .143;
      group.add(icon);
    }
    const plaque = box(group, [width / 2 - .14, -height / 2 - .16, .044], [.27, .085, .046], material('#d6c1a5', .12));
    plaque.userData.work = work;
    targets.push(plaque);
  }

  scene.object3D.add(world);
  return {
    targets,
    dispose() {
      const resources = new Set();
      world.traverse((node) => {
        if (node.geometry) resources.add(node.geometry);
        if (node.material) {
          resources.add(node.material);
          if (node.material.map) resources.add(node.material.map);
        }
      });
      for (const resource of resources) resource.dispose();
      sun.shadow.dispose();
      world.removeFromParent();
    },
  };
}
