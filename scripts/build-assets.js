// Regenera los recursos de terceros que la app sirve ya listos (no hace falta para ejecutar).
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const nm = 'node_modules/';
for (const d of ['vendor', 'flags', 'fonts']) mkdirSync('public/' + d, { recursive: true });

// Three.js: solo lo que usan los modelos
await build({
  stdin: {
    contents: `export { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial,
      IcosahedronGeometry, CylinderGeometry, ConeGeometry, BoxGeometry, TorusGeometry, OctahedronGeometry, SphereGeometry, LatheGeometry, Vector2, DodecahedronGeometry,
      PlaneGeometry, ExtrudeGeometry, Shape, HemisphereLight, DirectionalLight, Box3, Vector3, Color, CanvasTexture,
      Float32BufferAttribute, SRGBColorSpace, DoubleSide,
      BufferGeometry, InstancedMesh, Object3D, Fog, PCFSoftShadowMap, RepeatWrapping } from 'three';`,
    resolveDir: '.',
  },
  bundle: true, minify: true, format: 'esm', legalComments: 'inline', outfile: 'public/vendor/three-2.js',
});

copyFileSync(nm + '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'public/fonts/figtree.woff2');
copyFileSync(nm + '@fontsource/modak/files/modak-latin-400-normal.woff2', 'public/fonts/modak.woff2');

// Iconos Phosphor
const icons = {
  fill: 'house sword ranking user bell trophy medal flag brain math-operations grid-nine fire star play lock microphone lightning crown planet heart heart-break game-controller target clock calendar-blank chart-bar gift hourglass-medium cards flask scroll globe-hemisphere-west palette soccer-ball leaf gear-six dice-five train robot gauge wall snowflake magnet-straight arrows-out-simple',
  bold: 'x check arrow-right arrow-left keyboard backspace lightbulb pencil-simple eraser share-network copy speaker-high speaker-slash list-checks arrow-counter-clockwise download-simple timer target caret-right plus minus divide arrow-up-right hand-swipe-right users-three equals trend-up trend-down user-plus map-trifold',
};
const out = {};
for (const [w, names] of Object.entries(icons)) for (const n of names.split(' ')) {
  const svg = readFileSync(`${nm}@phosphor-icons/core/assets/${w}/${n}-${w}.svg`, 'utf8');
  out[n] = svg.replace(/^.*?<svg[^>]*>/s, '').replace('</svg>', '').trim();
}
writeFileSync('public/js/icons.js', '// Phosphor Icons (MIT). Generado por scripts/build-assets.js\nexport const ICONS = ' + JSON.stringify(out, null, 1) + ';\n');

// Países y banderas
const EASY = 'ES FR IT DE GB US CA MX BR AR JP CN PT CH SE GR TR AU IN RU KR CO CL PE VE UY CU ZA EG MA IE NL BE UA IL JM PL NO DK FI';
const MID = 'AT CR PA EC BO PY GT HN NI SV DO NZ IS CZ HU HR RS RO BG SK SI NG KE ET GH SN CI CM DZ TN SA IQ IR AE QA PK BD TH VN ID MY PH SG KH NP LB JO PS KP AL CY MT LU MC VA TW LT LV EE HT TT LK MN GE AM AZ KZ BY AO MZ MG ZW LY SY AF';
const NAME = { CD: 'República Democrática del Congo', CG: 'República del Congo', SZ: 'Esuatini', ML: 'Malí', DJ: 'Yibuti', SA: 'Arabia Saudita', KG: 'Kirguistán', BH: 'Baréin', LS: 'Lesoto', PW: 'Palaos', BD: 'Bangladés', IR: 'Irán', BW: 'Botsuana', MW: 'Malaui' };
const ALIAS = { US: ['EE UU', 'Estados Unidos de América', 'USA'], GB: ['Gran Bretaña', 'Inglaterra'], NL: ['Holanda'], CZ: ['República Checa'], SZ: ['Suazilandia', 'Swazilandia'], CD: ['Congo', 'RD Congo', 'Congo Kinshasa'], CG: ['Congo', 'Congo Brazzaville'], MM: ['Birmania'], SA: ['Arabia Saudí', 'Arabia'], AE: ['Emiratos', 'Emiratos Árabes'], KP: ['Norcorea'], KR: ['Surcorea', 'Corea'], VA: ['Vaticano', 'El Vaticano'], MK: ['Macedonia'], BA: ['Bosnia'], DO: ['Dominicana'], PG: ['Papúa'], CI: ['Côte d’Ivoire'], TL: ['Timor'], BY: ['Belarús'], QA: ['Qatar'], CF: ['Centroáfrica'], KN: ['San Cristóbal'], VC: ['San Vicente'], ST: ['Santo Tomé'], AG: ['Antigua'], TT: ['Trinidad'], DJ: ['Djibouti'], CV: ['Cabo Verde'], SB: ['Salomón'], MH: ['Marshall'], RW: ['Rwanda'], KE: ['Kenya'], ZW: ['Zimbabwe'], MD: ['Moldova'], MY: ['Malaysia'], BW: ['Botswana'], KZ: ['Kazajstán'], FJ: ['Fiji'], BH: ['Bahréin'], NZ: ['Nueva Zelandia'] };
const REG = { Europe: 'Europa', Americas: 'América', Asia: 'Asia', Africa: 'África', Oceania: 'Oceanía' };
const list = require('world-countries').filter(c => c.unMember || ['TW', 'PS', 'XK', 'VA'].includes(c.cca2));
const rows = list.map(c => {
  const k = c.cca2;
  let svg = readFileSync(`${nm}flag-icons/flags/4x3/${k.toLowerCase()}.svg`, 'utf8');
  // Firefox no dibuja en canvas un SVG sin medidas propias
  svg = svg.replace('<svg ', '<svg width="640" height="480" ');
  writeFileSync(`public/flags/${k.toLowerCase()}.svg`, svg);
  return [k, NAME[k] || c.translations.spa.common, EASY.split(' ').includes(k) ? 1 : MID.split(' ').includes(k) ? 2 : 3, REG[c.region], ...(ALIAS[k] || [])];
}).sort((a, b) => a[1].localeCompare(b[1], 'es'));
writeFileSync('public/js/countries.js', `// Generado por scripts/build-assets.js: [código, nombre, dificultad 1-3, región, ...otros nombres aceptados]
export const COUNTRIES = [
${rows.map(r => ' ' + JSON.stringify(r)).join(',\n')}
].map(([code, name, tier, region, ...alias]) => ({ code, name, tier, region, alias }));
`);
console.log(rows.length, 'países;', [1, 2, 3].map(t => rows.filter(r => r[2] === t).length).join('/'));
