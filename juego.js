// Gamificación: XP, niveles, racha con comodines y logros.
import { E, sb, hoyISO, sumaDias, misPalabras, estado, esc, iso } from './comun.js';

export const XP = { acierto: 10, facil: 12, fallo: 2, nueva: 5, meta: 20, reto: 50 };

const NIVELES = ['Curioso', 'Lector', 'Hojeador', 'Anotador', 'Glosador', 'Explorador', 'Erudito', 'Lexicógrafo', 'Polígrafo', 'Académico', 'Sabio'];
export const xpNivel = (n) => 50 * n * (n - 1); // xp acumulada para llegar al nivel n
export function nivel(xp = E.ajustes?.xp || 0) {
  let n = 1; while (xp >= xpNivel(n + 1)) n++;
  const desde = xpNivel(n), hasta = xpNivel(n + 1);
  return { n, nombre: NIVELES[Math.min(n - 1, NIVELES.length - 1)], xp, desde, hasta, pct: (xp - desde) / (hasta - desde) };
}

export async function guardarAjustes(cambios) {
  Object.assign(E.ajustes, cambios);
  const { error } = await sb.from('vocab_ajustes').update(cambios).eq('user_id', E.uid);
  if (error) throw error;
}

export async function sumarXP(n) {
  const antes = nivel().n;
  await guardarAjustes({ xp: (E.ajustes.xp || 0) + n });
  const ahora = nivel();
  if (ahora.n > antes) E.celebracion = { titulo: `¡Nivel ${ahora.n}!`, texto: `Ahora eres ${ahora.nombre}.`, emoji: '🎉' };
}

// ---------------------------------------------------------------- racha
export function diasActivos() {
  const s = new Set(E.repasos.map((r) => r.dia));
  for (const p of E.palabras) if (p.origen !== 'dia') s.add(iso(p.creado));
  return s;
}
export function racha() {
  const activos = diasActivos(), prot = new Set(E.ajustes?.dias_protegidos || []);
  const hoy = hoyISO();
  let d = activos.has(hoy) ? hoy : sumaDias(hoy, -1), n = 0;
  while (activos.has(d) || prot.has(d)) { if (activos.has(d)) n++; d = sumaDias(d, -1); }
  return { dias: n, hoyHecho: activos.has(hoy) };
}

// Si ayer no hiciste nada pero tenías racha, se gasta un comodín para salvarla
export async function revisarRacha() {
  const a = E.ajustes; if (!a) return;
  const activos = diasActivos(), prot = new Set(a.dias_protegidos || []);
  const hoy = hoyISO(), ayer = sumaDias(hoy, -1);
  if (activos.has(ayer) || prot.has(ayer) || a.comodines <= 0) return;
  // ¿había racha antes de ayer?
  let d = sumaDias(ayer, -1), previa = 0;
  while (activos.has(d) || prot.has(d)) { if (activos.has(d)) previa++; d = sumaDias(d, -1); }
  if (previa < 2) return;
  await guardarAjustes({ comodines: a.comodines - 1, dias_protegidos: [...(a.dias_protegidos || []), ayer].slice(-60) });
  E.celebracion = { titulo: 'Racha salvada', texto: `Ayer no repasaste y se ha gastado un comodín para que no pierdas tus ${previa} días. Te quedan ${a.comodines}.`, emoji: '🛡️' };
}

// Cada 7 días seguidos ganas un comodín (máximo 2)
export async function premiarRacha() {
  const r = racha().dias;
  if (r > 0 && r % 7 === 0 && E.ajustes.comodines < 2 && !(E.ajustes.logros || []).includes('comodin-' + hoyISO())) {
    await guardarAjustes({ comodines: E.ajustes.comodines + 1, logros: [...E.ajustes.logros, 'comodin-' + hoyISO()] });
    E.celebracion = { titulo: '¡Comodín ganado!', texto: `${r} días seguidos. Si un día fallas, el comodín salva tu racha.`, emoji: '🛡️' };
  }
}

// ---------------------------------------------------------------- meta diaria
export const repasosHoy = () => E.repasos.filter((r) => r.dia === hoyISO()).length;

// ---------------------------------------------------------------- logros
export function listaLogros() {
  const todas = E.palabras, n = todas.length;
  const dom = todas.filter((p) => estado(p) === 'dominada').length;
  const r = racha().dias, maxRacha = Math.max(r, ...(E.ajustes?.logros || []).filter((x) => x.startsWith('racha:')).map((x) => +x.split(':')[1]));
  const L = [
    ['primera', '🌱', 'Primera palabra', 'Añade tu primera palabra', n >= 1],
    ['p50', '📒', 'Cuaderno', '50 palabras guardadas', n >= 50],
    ['p100', '📚', 'Centenario', '100 palabras guardadas', n >= 100],
    ['p500', '🏛️', 'Biblioteca viva', '500 palabras guardadas', n >= 500],
    ['d10', '✅', 'Primeras conquistas', '10 palabras dominadas', dom >= 10],
    ['d50', '🧠', 'Memoria de elefante', '50 palabras dominadas', dom >= 50],
    ['d200', '👑', 'Lexicógrafo', '200 palabras dominadas', dom >= 200],
    ['r7', '🔥', 'Una semana', '7 días seguidos', maxRacha >= 7],
    ['r30', '🌋', 'Un mes', '30 días seguidos', maxRacha >= 30],
    ['r100', '☄️', 'Imparable', '100 días seguidos', maxRacha >= 100],
    ['bilingue', '🌍', 'Bilingüe', 'Palabras en los dos idiomas', misPalabras('es').length > 0 && misPalabras('en').length > 0],
    ['reto', '✍️', 'Escritor', 'Completa un reto semanal', (E.ajustes?.logros || []).includes('reto')],
    ['libro', '🏆', 'Libro dominado', 'Domina todo el vocabulario de una obra (10+ palabras)', E.obras.some(obraDominada)]
  ];
  return L.map(([id, emoji, titulo, texto, ok]) => ({ id, emoji, titulo, texto, ok }));
}
export function obraDominada(o) {
  const ps = E.palabras.filter((p) => p.obra_id === o.id);
  return ps.length >= 10 && ps.every((p) => estado(p) === 'dominada');
}

// Avisa de los logros nuevos y los guarda
export async function revisarLogros() {
  if (!E.ajustes) return;
  const ya = new Set(E.ajustes.logros || []);
  const r = racha().dias;
  const extra = [];
  if (r >= 7 && !ya.has('racha:' + r)) { for (const x of [...ya]) if (x.startsWith('racha:') && +x.split(':')[1] < r) ya.delete(x); extra.push('racha:' + r); }
  const nuevos = listaLogros().filter((l) => l.ok && !ya.has(l.id));
  if (!nuevos.length && !extra.length) return;
  await guardarAjustes({ logros: [...ya, ...nuevos.map((l) => l.id), ...extra] });
  const l = nuevos[0];
  if (l && !E.celebracion) {
    const libro = l.id === 'libro' ? E.obras.find(obraDominada) : null;
    E.celebracion = { titulo: l.titulo, texto: libro ? `Has dominado todo el vocabulario de «${esc(libro.titulo)}».` : l.texto, emoji: l.emoji };
  }
}
