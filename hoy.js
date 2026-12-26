// Pantalla "Hoy": racha, meta diaria, repasos pendientes, palabra del día y reto semanal.
import { E, sb, esc, render, hoyISO, sumaDias, diaLargo, lunesDe, misPalabras, misObras, pendientes, ia, aviso, decir, icono, barraTabs, avisoFlotante, cabecera, plural, lema, azar, estado, IDIOMAS } from './comun.js';
import { racha, nivel, repasosHoy, XP, sumarXP, revisarLogros } from './juego.js';
import { fichaHTML } from './palabras.js';
import { cargarReto } from './reto.js';

// ---------------------------------------------------------------- palabra del día
async function generarPalabraDia(idioma, dia) {
  const f = await ia('palabra_dia', {
    idioma, dia, nivel: E.ajustes?.nivel_en,
    obras: misObras(idioma).filter((o) => o.estado === 'leyendo').map((o) => o.titulo + (o.autor ? ' (' + o.autor + ')' : '')),
    evitar: misPalabras(idioma).map(lema)
  });
  const fila = { user_id: E.uid, idioma, dia, palabra: f.palabra || f.lema, ficha: f };
  const { data } = await sb.from('vocab_palabra_dia').upsert(fila, { onConflict: 'user_id,idioma,dia' }).select().single();
  return data || fila;
}

// Deja preparada la palabra de mañana, para que al abrir la app salga al instante
async function prepararManana(idioma) {
  const manana = sumaDias(hoyISO(), 1), k = 'prep' + idioma + manana;
  if (sessionStorage.getItem(k)) return;
  sessionStorage.setItem(k, '1');
  const { data } = await sb.from('vocab_palabra_dia').select('dia').eq('idioma', idioma).eq('dia', manana).maybeSingle();
  if (!data) generarPalabraDia(idioma, manana).catch(() => sessionStorage.removeItem(k));
}

async function cargarPalabraDia(idioma = E.idioma) {
  const dia = hoyISO(), clave = idioma + dia;
  if (E.palabraDia[clave]) return;
  E.palabraDia[clave] = { cargando: true }; render();
  const { data } = await sb.from('vocab_palabra_dia').select('*').eq('idioma', idioma).eq('dia', dia).maybeSingle();
  if (data) { E.palabraDia[clave] = data; render(); return setTimeout(() => prepararManana(idioma), 2000); }
  try {
    E.palabraDia[clave] = await generarPalabraDia(idioma, dia);
    setTimeout(() => prepararManana(idioma), 2000);
  } catch (e) {
    // Sin IA: una de tus palabras nuevas pendientes
    const p = azar(misPalabras(idioma).filter((x) => !x.repeticiones && x.ficha));
    if (!p) { E.palabraDia[clave] = { error: e.message }; return render(); }
    const fila = { user_id: E.uid, idioma, dia, palabra: p.palabra, ficha: { ...p.ficha, por_que: 'De tus palabras pendientes (la IA estaba saturada).' }, palabra_id: p.id };
    const { data: g } = await sb.from('vocab_palabra_dia').upsert(fila, { onConflict: 'user_id,idioma,dia' }).select().single();
    E.palabraDia[clave] = g || fila;
  }
  render();
}

async function anadirPalabraDia() {
  const pd = E.palabraDia[E.idioma + hoyISO()];
  if (!pd || pd.palabra_id) return;
  const ya = misPalabras().find((p) => p.palabra.toLowerCase() === pd.palabra.toLowerCase());
  if (ya) { pd.palabra_id = ya.id; aviso('Ya la tenías en tus palabras.'); return; }
  const { data, error } = await sb.from('vocab_palabras').insert({ user_id: E.uid, idioma: E.idioma, palabra: pd.palabra, ficha: pd.ficha, origen: 'dia', contexto: pd.ficha?.ejemplos?.[0] || null }).select().single();
  if (error) throw error;
  E.palabras.unshift(data); pd.palabra_id = data.id;
  await sb.from('vocab_palabra_dia').update({ palabra_id: data.id }).eq('idioma', E.idioma).eq('dia', hoyISO());
  await sumarXP(XP.nueva); await revisarLogros();
  aviso('Añadida. Te la preguntaré en los repasos.');
}

function tarjetaPalabraDia() {
  const pd = E.palabraDia[E.idioma + hoyISO()];
  if (!pd || pd.cargando) return `<section class="tarjeta dia"><p class="antetitulo">${icono.chispa} Palabra del día</p><p class="texto">Buscando una palabra para ti…</p></section>`;
  if (pd.error) return `<section class="tarjeta dia"><p class="antetitulo">${icono.chispa} Palabra del día</p><p class="texto">No he podido traer la palabra de hoy (${esc(pd.error)}).</p><button class="boton sec peq" data-a="reintentar-dia">Volver a intentarlo</button></section>`;
  const f = pd.ficha || {};
  const abierta = E.f.diaAbierta;
  return `<section class="tarjeta dia">
    <p class="antetitulo">${icono.chispa} Palabra del día</p>
    <div class="dia-cab"><h2 class="palabra-grande">${esc(f.lema || pd.palabra)}</h2><button class="icono-btn" data-a="decir" data-v="${esc(f.lema || pd.palabra)}" aria-label="Escuchar">${icono.altavoz}</button></div>
    <p class="nota">${esc([f.categoria, f.ipa, f.nivel].filter(Boolean).join(' · '))}</p>
    ${f.traduccion ? `<p class="traduccion">${esc(f.traduccion)}</p>` : ''}
    <p class="texto">${esc(f.definicion_corta || f.acepciones?.[0] || '')}</p>
    ${f.por_que ? `<p class="nota">${esc(f.por_que)}</p>` : ''}
    ${abierta ? `<div class="ficha-dia">${fichaHTML(f, pd.palabra)}</div>` : ''}
    <div class="par">
      <button class="boton sec peq" data-a="abrir-dia">${abierta ? 'Ver menos' : 'Ver ficha'}</button>
      ${pd.palabra_id ? '<button class="boton peq" disabled>Ya está en tus palabras</button>' : '<button class="boton peq" data-a="anadir-dia">Añadir a mis palabras</button>'}
    </div>
  </section>`;
}

// ---------------------------------------------------------------- reto semanal
export function palabrasReto(idioma = E.idioma) {
  const semana = lunesDe(hoyISO());
  const guardado = E.reto[idioma + semana];
  if (guardado?.palabras) return guardado.palabras;
  // Las 3 palabras en aprendizaje repasadas más recientemente
  const ps = misPalabras(idioma).filter((p) => estado(p) === 'aprendiendo').sort((a, b) => new Date(b.ultimo_repaso) - new Date(a.ultimo_repaso));
  return ps.slice(0, 3).map(lema);
}

function tarjetaReto() {
  const semana = lunesDe(hoyISO());
  const r = E.reto[E.idioma + semana];
  if (r?.puntuacion != null) return `<button class="tarjeta fila-tarjeta" data-a="ir" data-v="reto"><span class="emoji">✍️</span><span class="t"><b>Reto semanal hecho · ${r.puntuacion}/100</b><span>Vuelve el lunes para el siguiente</span></span>${icono.flecha}</button>`;
  const ps = palabrasReto();
  if (ps.length < 3) return `<div class="tarjeta fila-tarjeta apagada"><span class="emoji">✍️</span><span class="t"><b>Reto semanal</b><span>Se desbloquea cuando tengas 3 palabras en aprendizaje</span></span></div>`;
  return `<button class="tarjeta fila-tarjeta" data-a="ir" data-v="reto"><span class="emoji">✍️</span><span class="t"><b>Reto semanal · +${XP.reto} XP</b><span>Escribe un microtexto con: ${ps.map(esc).join(', ')}</span></span>${icono.flecha}</button>`;
}

// ---------------------------------------------------------------- pantalla
function anillo(hechos, meta) {
  const r = 34, c = 2 * Math.PI * r, p = Math.min(1, hechos / Math.max(1, meta));
  return `<div class="anillo" role="img" aria-label="${hechos} de ${meta} repasos hoy">
    <svg width="84" height="84" viewBox="0 0 84 84"><defs><linearGradient id="grad-anillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--g1)"/><stop offset=".5" stop-color="var(--g2)"/><stop offset="1" stop-color="var(--g3)"/></linearGradient></defs><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--pista)" stroke-width="9"/>
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="url(#grad-anillo)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 42 42)"/></svg>
    <div class="centro"><b>${hechos}</b><span>de ${meta}</span></div></div>`;
}

function vistaHoy() {
  const rc = racha(), nv = nivel(), pend = pendientes(), hechos = repasosHoy(), meta = E.ajustes.meta_diaria;
  const leyendo = misObras().filter((o) => o.estado === 'leyendo');
  const total = misPalabras().length;
  return `<div class="pantalla con-barra">
    ${cabecera('Hoy', diaLargo(hoyISO()))}
    <section class="tarjeta resumen">
      ${anillo(hechos, meta)}
      <div class="resumen-t">
        <div class="racha ${rc.hoyHecho ? 'viva' : ''}">${icono.fuego}<b>${plural(rc.dias, 'día', 'días')}</b><span>de racha</span></div>
        <div class="comodines" title="Comodines">${icono.escudo} ${E.ajustes.comodines} ${E.ajustes.comodines === 1 ? 'comodín' : 'comodines'}</div>
        <div class="nivel-t"><span>Nivel ${nv.n} · ${esc(nv.nombre)}</span><span>${nv.xp - nv.desde}/${nv.hasta - nv.desde} XP</span></div>
        <div class="barra"><div style="width:${Math.round(nv.pct * 100)}%"></div></div>
      </div>
    </section>
    ${pend.total
      ? `<button class="boton grande-btn" data-a="empezar-repaso">Repasar ${plural(pend.total, 'palabra', 'palabras')}<small>${pend.vencidas.length} de repaso · ${pend.nuevas.length} nuevas</small></button>`
      : `<div class="aviso-caja">${total ? '¡Al día! No tienes repasos pendientes en ' + IDIOMAS[E.idioma].nombre.toLowerCase() + '.' : 'Empieza añadiendo una palabra que no conozcas con el botón +.'}</div>`}
    ${tarjetaPalabraDia()}
    ${tarjetaReto()}
    ${leyendo.length ? `<h2>${E.idioma === 'en' ? 'Leyendo y viendo' : 'Leyendo ahora'}</h2>
      <div class="chips desliza">${leyendo.map((o) => `<button class="chip" data-a="anadir-en" data-v="${o.id}">+ ${esc(o.titulo)}</button>`).join('')}</div>` : ''}
  </div>${barraTabs('hoy')}${avisoFlotante()}`;
}

export const vistas = { hoy: vistaHoy };
export const entrar = { hoy: () => { E.f = {}; cargarPalabraDia(); cargarReto(); } };
export const acciones = {
  'abrir-dia': () => { E.f.diaAbierta = !E.f.diaAbierta; render(); },
  'anadir-dia': async () => { await anadirPalabraDia(); render(); },
  'reintentar-dia': () => { delete E.palabraDia[E.idioma + hoyISO()]; cargarPalabraDia(); },
  decir: (el) => decir(el.dataset.v)
};
export { cargarPalabraDia };
