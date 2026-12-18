// Repaso con repetición espaciada y ejercicios que suben de dificultad.
import { E, sb, esc, render, hoyISO, misPalabras, palabraDe, obraDe, pendientes, estado, lema, baraja, azar, distancia, norm, hueco, resaltar, decir, ia, icono, barraTabs, avisoFlotante, cabecera, plural, IDIOMAS } from './comun.js';
import { repasar as fsrs, diasSiguiente } from './fsrs.js';
import { XP, sumarXP, repasosHoy, racha, premiarRacha, revisarLogros, guardarAjustes } from './juego.js';

const NOMBRES = { reconocer: '¿Qué palabra es?', significado: '¿Qué significa?', hueco: 'Completa la frase', escribir: 'Escríbela', dictado: 'Escucha y escribe', frase: 'Úsala en una frase', tarjeta: '¿La recuerdas?' };

const defDe = (p) => (p.idioma === 'en' ? p.ficha?.traduccion || p.ficha?.definicion_corta : p.ficha?.definicion_corta || p.ficha?.acepciones?.[0]) || '';
const frasesDe = (p) => [p.contexto, ...(p.ficha?.ejemplos || [])].filter(Boolean);

// ---------------------------------------------------------------- elegir ejercicio
function opcionesPalabra(p) {
  const otras = baraja(misPalabras(p.idioma).filter((x) => x.id !== p.id && norm(lema(x)) !== norm(lema(p)))).map(lema);
  const pool = [...new Set([...otras.slice(0, 2), ...(p.ficha?.distractores || []), ...otras.slice(2)])].filter((x) => norm(x) !== norm(lema(p)));
  return pool.length >= 3 ? baraja([lema(p), ...pool.slice(0, 3)]) : null;
}
function opcionesDefinicion(p) {
  const otras = baraja(misPalabras(p.idioma).filter((x) => x.id !== p.id && defDe(x) && defDe(x) !== defDe(p))).slice(0, 3).map(defDe);
  return otras.length === 3 ? baraja([defDe(p), ...otras]) : null;
}

function generar(p, s) {
  const r = p.repeticiones || 0, tieneFicha = !!defDe(p);
  const huecoOk = frasesDe(p).map((f) => hueco(f, p.palabra) || hueco(f, lema(p))).find(Boolean);
  let tipos;
  if (!tieneFicha) tipos = ['tarjeta'];
  else if (r === 0) tipos = ['reconocer'];
  else if (r === 1) tipos = ['significado', 'reconocer'];
  else if (r === 2) tipos = [huecoOk ? 'hueco' : 'escribir'];
  else {
    tipos = ['escribir', 'significado'];
    if (huecoOk) tipos.push('hueco', 'hueco');
    if (p.idioma === 'en') tipos.push('dictado');
    if ((p.estabilidad || 0) >= 7 && s.frases < 2 && Math.random() < 0.3) tipos = ['frase'];
  }
  let tipo = azar(tipos), opciones = null;
  if (tipo === 'reconocer' && !(opciones = opcionesPalabra(p))) tipo = r === 0 ? 'tarjeta' : 'escribir';
  if (tipo === 'significado' && !(opciones = opcionesDefinicion(p))) { opciones = opcionesPalabra(p); tipo = opciones ? 'reconocer' : 'escribir'; }
  if (tipo === 'frase') s.frases++;
  return { tipo, opciones, hueco: tipo === 'hueco' ? huecoOk : null };
}

// ---------------------------------------------------------------- sesión
export function empezar(ids, obraId = null) {
  if (!ids.length) return;
  E.sesion = { cola: ids, i: 0, hechas: 0, aciertos: 0, xp: 0, reintentos: new Set(), frases: 0, obraId, fin: false };
  E.vista = 'sesion'; E.f = {}; E.aviso = '';
  siguiente(true);
}
function siguiente(primera = false) {
  const s = E.sesion;
  if (!primera) s.i++;
  if (s.i >= s.cola.length) { s.fin = true; return terminar(); }
  const p = palabraDe(s.cola[s.i]);
  if (!p) return siguiente();
  s.ej = generar(p, s); s.res = null; s.escrito = ''; s.pista = false; s.revelada = false;
  render(); scrollTo(0, 0);
  if (s.ej.tipo === 'dictado') setTimeout(() => decir(lema(p), p.idioma), 300);
  setTimeout(() => document.querySelector('[data-f=escrito]')?.focus(), 50);
}

async function calificar(nota) {
  const s = E.sesion, p = palabraDe(s.cola[s.i]);
  const primera = !p.repeticiones;
  const cambios = fsrs(p, nota);
  Object.assign(p, cambios);
  const fila = { user_id: E.uid, palabra_id: p.id, idioma: p.idioma, dia: hoyISO(), nota, ejercicio: s.ej.tipo, acierto: nota > 1, primera };
  E.repasos.push(fila);
  s.hechas++; if (nota > 1) s.aciertos++;
  if (nota === 1 && !s.reintentos.has(p.id)) { s.reintentos.add(p.id); s.cola.push(p.id); }
  const xp = nota === 1 ? XP.fallo : nota === 4 ? XP.facil : XP.acierto;
  s.xp += xp;
  siguiente();
  // Guardar sin bloquear la pantalla
  const [a, b] = await Promise.all([sb.from('vocab_palabras').update(cambios).eq('id', p.id), sb.from('vocab_repasos').insert(fila)]);
  if (a.error || b.error) console.error(a.error || b.error);
  await sumarXP(xp);
  if (E.celebracion) render();
}

async function terminar() {
  const s = E.sesion, hoy = hoyISO();
  if (repasosHoy() >= E.ajustes.meta_diaria && !(E.ajustes.logros || []).includes('meta-' + hoy)) {
    s.meta = true; s.xp += XP.meta;
    await guardarAjustes({ logros: [...(E.ajustes.logros || []).filter((x) => !x.startsWith('meta-')), 'meta-' + hoy] });
    await sumarXP(XP.meta);
  }
  await premiarRacha(); await revisarLogros();
  render();
}

function comprobar(texto) {
  const s = E.sesion, p = palabraDe(s.cola[s.i]);
  const validas = [lema(p), p.palabra, s.ej.hueco?.respuesta].filter(Boolean);
  const t = texto.trim();
  if (!t) return;
  const exacta = validas.some((v) => norm(v) === norm(t));
  const casi = !exacta && validas.some((v) => norm(v).length > 4 && distancia(v, t) <= 1);
  s.escrito = t;
  s.res = { acierto: exacta || casi, casi };
  if (p.idioma === 'en') decir(lema(p), 'en');
  render();
}

// ---------------------------------------------------------------- pantallas
function vistaRepasar() {
  const pend = pendientes();
  const total = misPalabras().length;
  const proximas = misPalabras().filter((p) => p.repeticiones > 0).sort((a, b) => new Date(a.vence) - new Date(b.vence));
  const prox = proximas[0];
  const dificiles = misPalabras().filter((p) => p.fallos >= 2).sort((a, b) => b.fallos - a.fallos).slice(0, 15);
  return `<div class="pantalla con-barra">
    ${cabecera('Repasar')}
    <section class="tarjeta centrado">
      <p class="grande">${pend.total}</p>
      <p class="texto">${pend.total ? `${plural(pend.vencidas.length, 'palabra toca', 'palabras tocan')} hoy y ${plural(pend.nuevas.length, 'es nueva', 'son nuevas')}.` : total ? `Nada pendiente. ${prox ? 'La próxima toca ' + new Date(prox.vence).toLocaleDateString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '.' : ''}` : 'Añade palabras para empezar a repasar.'}</p>
      ${pend.total ? '<button class="boton" data-a="empezar-repaso">Empezar</button>' : ''}
    </section>
    <h2>Otras formas de practicar</h2>
    <div class="tarjetas">
      ${dificiles.length >= 3 ? `<button class="tarjeta fila-tarjeta" data-a="practicar" data-v="dificiles"><span class="emoji">🎯</span><span class="t"><b>Palabras rebeldes</b><span>Las ${dificiles.length} que más se te resisten</span></span>${icono.flecha}</button>` : ''}
      ${total >= 4 ? `<button class="tarjeta fila-tarjeta" data-a="practicar" data-v="azar"><span class="emoji">🎲</span><span class="t"><b>Ronda rápida</b><span>10 palabras al azar, aunque no toquen</span></span>${icono.flecha}</button>` : ''}
      <button class="tarjeta fila-tarjeta" data-a="ir" data-v="reto"><span class="emoji">✍️</span><span class="t"><b>Reto semanal</b><span>Escribe con tus palabras nuevas y la IA te corrige</span></span>${icono.flecha}</button>
    </div>
    <p class="nota">Cada palabra vuelve justo antes de que la olvides. Primero la reconoces, luego completas tu frase del libro y al final la escribes tú.</p>
  </div>${barraTabs('repasar')}${avisoFlotante()}`;
}

function cabSesion(s) {
  const pct = Math.round((s.i / s.cola.length) * 100);
  return `<div class="sesion-cab"><button class="icono-btn" data-a="salir-sesion" aria-label="Salir del repaso">✕</button>
    <div class="barra grande-barra"><div style="width:${pct}%"></div></div><span class="nota">${s.i + 1}/${s.cola.length}</span></div>`;
}

function botonesNota(p, acierto, casi) {
  if (!acierto) return `<button class="boton" data-a="nota" data-v="1">Continuar</button>`;
  if (casi) return `<p class="nota centrado">Casi: revisa cómo se escribe.</p><button class="boton" data-a="nota" data-v="2">Continuar</button>`;
  return `<div class="notas"><button class="boton sec peq" data-a="nota" data-v="2">Me costó<small>${diasSiguiente(p, 2)} d</small></button>
    <button class="boton peq" data-a="nota" data-v="3">Bien<small>${diasSiguiente(p, 3)} d</small></button>
    <button class="boton sec peq" data-a="nota" data-v="4">Fácil<small>${diasSiguiente(p, 4)} d</small></button></div>`;
}

function solucion(p) {
  const o = obraDe(p.obra_id);
  return `<div class="solucion">
    <div class="dia-cab"><h2 class="palabra-grande">${esc(lema(p))}</h2><button class="icono-btn" data-a="decir" data-v="${esc(lema(p))}" aria-label="Escuchar">${icono.altavoz}</button></div>
    ${p.ficha?.ipa ? `<p class="nota">${esc(p.ficha.ipa)}</p>` : ''}
    ${p.ficha?.traduccion ? `<p class="traduccion">${esc(p.ficha.traduccion)}</p>` : ''}
    <p class="texto">${esc(p.ficha?.definicion_contexto || p.ficha?.definicion_corta || '')}</p>
    ${p.contexto ? `<blockquote class="cita">${resaltar(p.contexto, p.palabra)}${o ? `<cite>${esc(o.titulo)}</cite>` : ''}</blockquote>` : ''}
    ${p.ficha?.truco ? `<p class="nota">💡 ${esc(p.ficha.truco)}</p>` : ''}
  </div>`;
}

function cuerpo(p, s) {
  const ej = s.ej, res = s.res;
  const def = esc(defDe(p));
  const campo = (ph) => `<form data-form="respuesta" class="formulario">
      <label class="caja respuesta ${res ? (res.acierto ? 'bien' : 'mal') : ''}"><input data-f="escrito" value="${esc(s.escrito)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${ph}" ${res ? 'disabled' : ''}></label>
      ${res ? '' : `<div class="par"><button type="button" class="boton sec peq" data-a="pista">${s.pista ? `Empieza por «${esc(lema(p).slice(0, 1))}» · ${lema(p).length} letras` : 'Pista'}</button><button type="button" class="boton sec peq" data-a="no-se">No lo sé</button></div><button class="boton">Comprobar</button>`}
    </form>`;
  switch (ej.tipo) {
    case 'reconocer':
      return `<p class="enunciado">${def}</p>${p.idioma === 'en' && p.ficha?.definicion_corta && p.ficha?.traduccion ? `<p class="nota centrado">${esc(p.ficha.definicion_corta)}</p>` : ''}
        <div class="opciones">${ej.opciones.map((o) => `<button class="opcion-r ${res ? (norm(o) === norm(lema(p)) ? 'bien' : o === s.escrito ? 'mal' : '') : ''}" data-a="elegir" data-v="${esc(o)}" ${res ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`;
    case 'significado':
      return `<div class="dia-cab centrado"><p class="enunciado palabra-grande">${esc(lema(p))}</p><button class="icono-btn" data-a="decir" data-v="${esc(lema(p))}" aria-label="Escuchar">${icono.altavoz}</button></div>
        <div class="opciones">${ej.opciones.map((o) => `<button class="opcion-r larga ${res ? (o === defDe(p) ? 'bien' : o === s.escrito ? 'mal' : '') : ''}" data-a="elegir-def" data-v="${esc(o)}" ${res ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`;
    case 'hueco':
      return `<p class="enunciado frase">${ej.hueco.html}</p><p class="nota centrado">${def}</p>${campo('Escribe la palabra que falta')}`;
    case 'escribir':
      return `<p class="enunciado">${def}</p>${p.idioma === 'en' && p.ficha?.definicion_corta && p.ficha?.traduccion ? `<p class="nota centrado">${esc(p.ficha.definicion_corta)}</p>` : ''}${campo(p.idioma === 'en' ? 'Escríbela en inglés' : 'Escribe la palabra')}`;
    case 'dictado':
      return `<button class="boton sec altavoz-grande" data-a="decir" data-v="${esc(lema(p))}">${icono.altavoz} Escuchar otra vez</button>${campo('Escribe lo que oyes')}`;
    case 'frase':
      return `<div class="dia-cab centrado"><p class="enunciado palabra-grande">${esc(lema(p))}</p></div><p class="nota centrado">${def}</p>
        <form data-form="frase" class="formulario"><textarea data-f="escrito" rows="3" placeholder="Escribe una frase tuya con esta palabra" ${res || s.corrigiendo ? 'disabled' : ''}>${esc(s.escrito)}</textarea>
        ${res ? '' : `<button class="boton" ${s.corrigiendo ? 'disabled' : ''}>${s.corrigiendo ? 'Corrigiendo…' : 'Corregir'}</button><button type="button" class="boton texto-btn" data-a="saltar-frase">Prefiero otro ejercicio</button>`}</form>
        ${res?.ia ? `<div class="aviso-caja ${res.acierto ? '' : 'naranja'}"><b>${res.ia.puntuacion}/10.</b> ${esc(res.ia.comentario)}${res.ia.mejora && norm(res.ia.mejora) !== norm(s.escrito) ? `<br><i>${esc(res.ia.mejora)}</i>` : ''}</div>` : ''}`;
    default: // tarjeta
      return `<div class="dia-cab centrado"><p class="enunciado palabra-grande">${esc(lema(p))}</p><button class="icono-btn" data-a="decir" data-v="${esc(lema(p))}" aria-label="Escuchar">${icono.altavoz}</button></div>
        ${p.contexto ? `<blockquote class="cita">${resaltar(p.contexto, p.palabra)}</blockquote>` : ''}
        ${s.revelada ? '' : '<button class="boton" data-a="revelar">Mostrar significado</button>'}`;
  }
}

function vistaSesion() {
  const s = E.sesion;
  if (!s) return vistaRepasar();
  if (s.fin) return vistaFin(s);
  const p = palabraDe(s.cola[s.i]);
  const ej = s.ej, res = s.res;
  let pie = '';
  if (ej.tipo === 'tarjeta' && s.revelada) {
    pie = `${solucion(p)}<div class="notas cuatro">${[[1, 'No la sabía'], [2, 'Me costó'], [3, 'Bien'], [4, 'Fácil']].map(([n, t]) => `<button class="boton ${n === 3 ? '' : 'sec'} peq" data-a="nota" data-v="${n}">${t}<small>${n === 1 ? '10 min' : diasSiguiente(p, n) + ' d'}</small></button>`).join('')}</div>`;
  } else if (res) {
    pie = `<p class="veredicto ${res.acierto ? 'bien' : 'mal'}">${res.acierto ? azar(['¡Bien!', '¡Eso es!', '¡Perfecto!', '¡Muy bien!']) : 'No pasa nada, la verás otra vez enseguida.'}</p>${solucion(p)}${botonesNota(p, res.acierto, res.casi)}`;
  }
  return `<div class="pantalla sesion">
    ${cabSesion(s)}
    <p class="antetitulo centrado">${NOMBRES[ej.tipo]}${!p.repeticiones ? ' · nueva' : ''}</p>
    ${cuerpo(p, s)}
    ${pie}
  </div>${avisoFlotante()}`;
}

function vistaFin(s) {
  const pct = s.hechas ? Math.round((s.aciertos / s.hechas) * 100) : 0, rc = racha();
  return `<div class="pantalla centrado fin">
    <p class="emoji-grande">${pct >= 80 ? '🌟' : pct >= 50 ? '💪' : '🌱'}</p>
    <h1>¡Repaso terminado!</h1>
    <div class="stats">${[['Repasos', s.hechas], ['Aciertos', pct + '%'], ['XP', '+' + s.xp], ['Racha', rc.dias + ' d']].map(([n, x]) => `<div class="stat"><b>${x}</b><span>${n}</span></div>`).join('')}</div>
    ${s.meta ? `<div class="aviso-caja">🎯 Meta diaria cumplida: +${XP.meta} XP extra.</div>` : `<p class="texto">Llevas ${repasosHoy()} de ${E.ajustes.meta_diaria} repasos de tu meta diaria.</p>`}
    <button class="boton" data-a="ir" data-v="hoy">Volver a Hoy</button>
    ${s.obraId ? `<button class="boton sec" data-a="abrir-obra" data-v="${s.obraId}">Volver a la obra</button>` : ''}
  </div>${avisoFlotante()}`;
}

export function repasarObra(id, practicar = false) {
  if (practicar) {
    const ps = misPalabras().filter((p) => p.obra_id === id).sort((a, b) => (a.estabilidad || 0) - (b.estabilidad || 0)).slice(0, 20);
    return empezar(baraja(ps).map((p) => p.id), id);
  }
  const pend = pendientes(E.idioma, id);
  empezar([...pend.vencidas, ...pend.nuevas].map((p) => p.id), id);
}

export const vistas = { repasar: vistaRepasar, sesion: vistaSesion };
export const entrar = { repasar: () => { E.f = {}; E.sesion = null; } };
export const acciones = {
  'empezar-repaso': () => { const pd = pendientes(); empezar([...baraja(pd.vencidas), ...pd.nuevas].map((p) => p.id)); },
  'repasar-obra': (el) => repasarObra(el.dataset.v),
  'practicar-obra': (el) => repasarObra(el.dataset.v, true),
  practicar: (el) => {
    const ps = el.dataset.v === 'dificiles'
      ? misPalabras().filter((p) => p.fallos >= 2).sort((a, b) => b.fallos - a.fallos).slice(0, 15)
      : baraja(misPalabras()).slice(0, 10);
    empezar(baraja(ps).map((p) => p.id));
  },
  'salir-sesion': () => { const s = E.sesion; E.sesion = null; E.vista = s?.obraId ? 'obra' : 'repasar'; E.f = {}; render(); },
  elegir: (el) => { const s = E.sesion, p = palabraDe(s.cola[s.i]); s.escrito = el.dataset.v; s.res = { acierto: norm(el.dataset.v) === norm(lema(p)) }; if (p.idioma === 'en') decir(lema(p), 'en'); render(); },
  'elegir-def': (el) => { const s = E.sesion, p = palabraDe(s.cola[s.i]); s.escrito = el.dataset.v; s.res = { acierto: el.dataset.v === defDe(p) }; render(); },
  pista: () => { E.sesion.pista = true; render(); document.querySelector('[data-f=escrito]')?.focus(); },
  'no-se': () => { E.sesion.res = { acierto: false }; render(); },
  revelar: () => { E.sesion.revelada = true; const p = palabraDe(E.sesion.cola[E.sesion.i]); if (p.idioma === 'en') decir(lema(p), 'en'); render(); },
  nota: (el) => calificar(+el.dataset.v),
  'saltar-frase': () => { const s = E.sesion, p = palabraDe(s.cola[s.i]); s.ej = { tipo: 'escribir' }; s.frases = 9; render(); }
};
export const formularios = {
  respuesta: () => comprobar(E.sesion.escrito || document.querySelector('[data-f=escrito]')?.value || ''),
  frase: async () => {
    const s = E.sesion, p = palabraDe(s.cola[s.i]);
    if (!(s.escrito || '').trim()) return;
    s.corrigiendo = true; render();
    try {
      const r = await ia('corregir_frase', { idioma: p.idioma, palabra: lema(p), definicion: defDe(p), frase: s.escrito });
      s.res = { acierto: !!r.correcta && r.puntuacion >= 6, ia: r };
    } catch (e) {
      s.res = { acierto: true, ia: { puntuacion: '–', comentario: 'No he podido corregirla (' + e.message + '). Cuenta como hecha.', mejora: '' } };
    }
    s.corrigiendo = false; render();
  }
};
