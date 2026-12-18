// Piezas compartidas: conexión, estado, utilidades, IA y datos.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { estado } from './fsrs.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

export const E = {
  vista: 'cargando', uid: null, error: '', guardando: false, aviso: '',
  idioma: localStorage.getItem('glosa-idioma') === 'en' ? 'en' : 'es',
  ajustes: null, obras: [], palabras: [], repasos: [], palabraDia: {}, reto: {},
  f: {}, sesion: null, celebracion: null
};

let _render = () => {};
export const fijarRender = (fn) => { _render = fn; };
export const render = () => _render();

// ---------------------------------------------------------------- utilidades
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const hoyISO = () => iso(new Date());
export const sumaDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const lunesDe = (f) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
export const diaLargo = (f) => { const s = new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); };
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}' -]/gu, '').trim();
export const pulsado = (b) => `aria-pressed="${b ? 'true' : 'false'}"`;
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const azar = (l) => l[Math.floor(Math.random() * l.length)];
export const baraja = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function distancia(a, b) {
  a = norm(a); b = norm(b);
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}

export function aviso(texto) {
  E.aviso = texto; render();
  clearTimeout(aviso.t); aviso.t = setTimeout(() => { E.aviso = ''; render(); }, 3500);
}
export const avisoFlotante = () => (E.aviso ? `<div class="toast" role="status">${esc(E.aviso)}</div>` : '');

export const IDIOMAS = { es: { nombre: 'Español', bandera: '🇪🇸', voz: 'es-ES' }, en: { nombre: 'Inglés', bandera: '🇬🇧', voz: 'en-GB' } };
export const TIPOS = { libro: 'Libro', serie: 'Serie', otro: 'Otro' };
export const ESTADOS = { nueva: 'Nueva', aprendiendo: 'Aprendiendo', dominada: 'Dominada' };

// ---------------------------------------------------------------- iconos
const svg = (d, t = 22, w = 2) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icono = {
  hoy: svg('<path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/><circle cx="12" cy="12" r="4"/>'),
  repasar: svg('<path d="M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5"/>'),
  biblioteca: svg('<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-.8 2.5 15.6-3.5.8z"/>'),
  palabras: svg('<path d="M4 6h16M4 12h10M4 18h13"/>'),
  progreso: svg('<path d="M3 20h18M6 16v-4M11 16V8M16 16v-6M21 16V5"/>'),
  mas: svg('<path d="M12 5v14M5 12h14"/>', 24, 2.4),
  atras: svg('<path d="M15 5l-7 7 7 7"/>', 18, 2.2),
  flecha: svg('<path d="M9 5l7 7-7 7"/>', 16, 2.2),
  altavoz: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>', 18),
  camara: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 20),
  chispa: svg('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/>', 16),
  fuego: svg('<path d="M12 21c-4 0-7-2.8-7-6.6 0-3.6 2.6-5.6 4-8.4.8 1.8 1.4 2.8 2.6 3.6C12 6.8 13 4.6 15 3c.4 3.4 4 6 4 11.2 0 4-3 6.8-7 6.8z"/>', 18),
  ajustes: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>', 20, 1.8),
  borrar: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', 18),
  lapiz: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 18),
  escudo: svg('<path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/>', 16)
};

// ---------------------------------------------------------------- barra inferior y cabecera
export function barraTabs(actual) {
  const t = [['hoy', 'Hoy'], ['repasar', 'Repasar'], ['palabras', 'Palabras'], ['biblioteca', 'Biblioteca'], ['progreso', 'Progreso']];
  return `<nav class="barra-tabs" aria-label="Secciones">${t.map(([v, n]) => `<button data-a="ir" data-v="${v}" ${actual === v ? 'aria-current="page"' : ''}>${icono[v]}<span>${n}</span></button>`).join('')}</nav>`;
}

export function selectorIdioma() {
  return `<div class="idiomas" role="group" aria-label="Idioma">${['es', 'en'].map((i) =>
    `<button data-a="idioma" data-v="${i}" ${pulsado(E.idioma === i)}>${IDIOMAS[i].bandera} ${i.toUpperCase()}</button>`).join('')}</div>`;
}

export function cabecera(titulo, ante = '') {
  return `<header class="cabecera"><div><p class="fecha">${esc(ante || IDIOMAS[E.idioma].nombre)}</p><h1>${esc(titulo)}</h1></div>${selectorIdioma()}</header>`;
}

export const volver = (destino, texto = 'Volver') => `<button class="atras" data-a="ir" data-v="${destino}">${icono.atras} ${esc(texto)}</button>`;

// ---------------------------------------------------------------- datos de la sesión
export const misPalabras = (idioma = E.idioma) => E.palabras.filter((p) => p.idioma === idioma);
export const misObras = (idioma = E.idioma) => E.obras.filter((o) => o.idioma === idioma);
export const obraDe = (id) => E.obras.find((o) => o.id === id);
export const palabraDe = (id) => E.palabras.find((p) => p.id === id);
export const lema = (p) => p.ficha?.lema || p.palabra;
export { estado };

export function pendientes(idioma = E.idioma, obraId = null) {
  const ahora = Date.now();
  const lista = misPalabras(idioma).filter((p) => (!obraId || p.obra_id === obraId));
  const vencidas = lista.filter((p) => p.repeticiones > 0 && new Date(p.vence) <= ahora).sort((a, b) => new Date(a.vence) - new Date(b.vence));
  const hoy = hoyISO();
  const nuevasHoy = new Set(E.repasos.filter((r) => r.dia === hoy && r.idioma === idioma && r.primera).map((r) => r.palabra_id)).size;
  const cupo = Math.max(0, (E.ajustes?.nuevas_dia ?? 10) - nuevasHoy);
  const nuevas = lista.filter((p) => !p.repeticiones).sort((a, b) => new Date(a.creado) - new Date(b.creado)).slice(0, obraId ? 999 : cupo);
  return { vencidas, nuevas, total: vencidas.length + nuevas.length };
}

// ---------------------------------------------------------------- IA (función de Supabase)
export async function ia(accion, datos) {
  const { data, error } = await sb.functions.invoke('vocabulario', { body: { accion, idioma: E.idioma, ...datos } });
  if (error) {
    let msg = error.message;
    try { const c = await error.context?.json?.(); if (c?.error) msg = c.error; } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

// Diccionario gratuito de respaldo para inglés, por si la IA falla
async function diccionarioIngles(palabra) {
  const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(palabra.trim().toLowerCase()));
  if (!r.ok) return null;
  const [e] = await r.json();
  const sentidos = (e.meanings || []).flatMap((m) => m.definitions.map((d) => ({ cat: m.partOfSpeech, ...d })));
  if (!sentidos.length) return null;
  return {
    lema: e.word, categoria: sentidos[0].cat, traduccion: '', definicion_corta: sentidos[0].definition,
    acepciones: sentidos.slice(0, 3).map((s) => s.definition), ipa: e.phonetic || e.phonetics?.find((p) => p.text)?.text || '',
    sinonimos: [...new Set(e.meanings.flatMap((m) => m.synonyms || []))].slice(0, 5),
    antonimos: [...new Set(e.meanings.flatMap((m) => m.antonyms || []))].slice(0, 3),
    ejemplos: sentidos.map((s) => s.example).filter(Boolean).slice(0, 2), fuente: 'diccionario'
  };
}

export async function pedirFicha(p) {
  const obra = obraDe(p.obra_id);
  try {
    return await ia('ficha', { idioma: p.idioma, palabra: p.palabra, contexto: p.contexto || '', obra: obra ? `${obra.titulo}${obra.autor ? ' · ' + obra.autor : ''}` : '' });
  } catch (e) {
    if (p.idioma === 'en') { const d = await diccionarioIngles(p.palabra).catch(() => null); if (d) return d; }
    throw e;
  }
}

// Reduce una foto a un tamaño razonable antes de enviarla
export async function fotoABase64(archivo, max = 1600) {
  const img = await createImageBitmap(archivo);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

// ---------------------------------------------------------------- pronunciación (voz del sistema, gratis)
export function decir(texto, idioma = E.idioma) {
  if (!('speechSynthesis' in window) || !texto) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = IDIOMAS[idioma].voz; u.rate = 0.92;
  const v = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith(u.lang)) || speechSynthesis.getVoices().find((x) => x.lang.startsWith(idioma));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// Resalta la palabra dentro de su frase
export function resaltar(frase, palabra, clase = 'resalte') {
  const f = esc(frase || '');
  const raiz = norm(palabra).slice(0, Math.max(4, norm(palabra).length - 2));
  if (!raiz) return f;
  return f.replace(/[\p{L}'’-]+/gu, (w) => (norm(w).startsWith(raiz) || norm(w) === norm(palabra) ? `<mark class="${clase}">${w}</mark>` : w));
}
// Sustituye la palabra por un hueco
export function hueco(frase, palabra) {
  const raiz = norm(palabra).slice(0, Math.max(4, norm(palabra).length - 2));
  let encontrada = null;
  const texto = String(frase || '').replace(/[\p{L}'’-]+/gu, (w) => {
    if (!encontrada && (norm(w).startsWith(raiz) || norm(w) === norm(palabra))) { encontrada = w; return '\u0000'; }
    return w;
  });
  if (!encontrada) return null;
  return { html: esc(texto).replace('\u0000', '<span class="hueco">＿＿＿＿</span>'), respuesta: encontrada };
}
