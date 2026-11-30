// Confere as rotas do mapa: npm run test:map
import { routeTo, zoneById } from '../../src/lib/venue.ts';
const z = (id: string) => zoneById(id)!;
const assert = (c: boolean, m: string) => { if (!c) throw new Error(m); };
assert(routeTo(z('trios')).startsWith('M316 540'), 'sem origem sai da entrada');
assert(routeTo(z('trios'), z('trios')).split('L').length === 1, 'mesma área: um ponto');
const r = routeTo(z('trios'), z('sala40'));
assert(r.startsWith('M379 363') && r.includes('276 300') && !r.includes('316 540'), 'sala40→mentorias pelo corredor: ' + r);
const t = routeTo(z('plenaria'), z('aberto'));
assert(!t.includes('470 300'), 'mesmo corredor sem voltar: ' + t);
assert(routeTo(z('trucks'), z('sala40')).includes('316 540'), 'para fora passa pela entrada');
console.log('ok', r, '|', t);
