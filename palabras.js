// Lista de palabras, ficha de cada una y edición.
import { E, sb, esc, render, norm, misPalabras, misObras, obraDe, palabraDe, estado, ESTADOS, TIPOS, icono, barraTabs, avisoFlotante, cabecera, volver, resaltar, pedirFicha, aviso, plural, lema, pulsado } from './comun.js';

const lista = (t, xs) => (xs?.length ? `<div class="ficha-sec"><h3>${t}</h3><div class="chips">${xs.map((x) => `<span class="chip quieto">${esc(x)}</span>`).join('')}</div></div>` : '');
const bloque = (t, x) => (x ? `<div class="ficha-sec"><h3>${t}</h3><p class="texto">${esc(x)}</p></div>` : '');

export function fichaHTML(f, palabra) {
  if (!f) return '';
  return `<div class="ficha">
    ${f.traduccion ? bloque('Traducción', f.traduccion) : ''}
    ${f.definicion_contexto ? `<div class="ficha-sec destacada"><h3>En tu frase</h3><p class="texto">${esc(f.definicion_contexto)}</p></div>` : ''}
    ${f.acepciones?.length ? `<div class="ficha-sec"><h3>${f.traduccion ? 'Definición' : 'Acepciones'}</h3><ol class="acepciones">${f.acepciones.map((a) => `<li>${esc(a)}</li>`).join('')}</ol></div>` : bloque('Definición', f.definicion_corta)}
    ${f.falso_amigo ? `<div class="aviso-caja naranja"><b>Falso amigo:</b> ${esc(f.falso_amigo)}</div>` : ''}
    ${f.ejemplos?.length ? `<div class="ficha-sec"><h3>Ejemplos</h3>${f.ejemplos.map((e) => `<p class="ejemplo">${resaltar(e, f.lema || palabra)}</p>`).join('')}</div>` : ''}
    ${lista('Sinónimos', f.sinonimos)}${lista('Antónimos', f.antonimos)}${lista('Combinaciones frecuentes', f.collocations)}${lista('Familia', f.familia)}
    ${bloque('Registro', f.registro)}${bloque('Etimología', f.etimologia)}
    ${f.truco ? `<div class="ficha-sec truco"><h3>💡 Para recordarla</h3><p class="texto">${esc(f.truco)}</p></div>` : ''}
    ${f.fuente === 'diccionario' ? '<p class="nota">Definición del diccionario libre (la IA no respondió).</p>' : ''}
  </div>`;
}

export const pastillaEstado = (p) => `<span class="pastilla ${estado(p)}">${ESTADOS[estado(p)]}</span>`;

function cuando(fecha) {
  const d = Math.round((new Date(fecha) - Date.now()) / 86400000);
  if (d <= 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d < 30) return `en ${d} días`;
  if (d < 365) return `en ${Math.round(d / 30)} ${Math.round(d / 30) === 1 ? 'mes' : 'meses'}`;
  return 'en más de un año';
}

export function filaPalabra(p, conObra = true) {
  const o = conObra ? obraDe(p.obra_id) : null;
  const sub = [p.ficha?.traduccion || p.ficha?.definicion_corta, o?.titulo].filter(Boolean).join(' · ');
  return `<button class="fila" data-a="abrir-palabra" data-v="${p.id}"><span class="t"><b>${esc(lema(p))}</b><span>${esc(sub || 'Sin definición todavía')}</span></span>${pastillaEstado(p)}</button>`;
}

// ---------------------------------------------------------------- lista
function vistaPalabras() {
  const f = E.f, q = norm(f.buscar || ''), filtro = f.filtro || 'todas';
  let ps = misPalabras();
  const cuenta = { todas: ps.length, nueva: 0, aprendiendo: 0, dominada: 0 };
  ps.forEach((p) => cuenta[estado(p)]++);
  if (filtro !== 'todas') ps = ps.filter((p) => estado(p) === filtro);
  if (q) ps = ps.filter((p) => norm(p.palabra + ' ' + lema(p) + ' ' + (p.ficha?.traduccion || '') + ' ' + (p.ficha?.definicion_corta || '')).includes(q));
  ps = f.orden === 'az' ? [...ps].sort((a, b) => lema(a).localeCompare(lema(b), 'es')) : f.orden === 'dificiles' ? [...ps].sort((a, b) => b.fallos - a.fallos) : ps;
  return `<div class="pantalla con-barra">
    ${cabecera('Palabras')}
    <label class="caja"><input type="search" data-f="buscar" data-vivo value="${esc(f.buscar || '')}" placeholder="Buscar palabra o significado" aria-label="Buscar"></label>
    <div class="chips desliza">${['todas', 'nueva', 'aprendiendo', 'dominada'].map((k) => `<button class="chip" data-a="f-set" data-c="filtro" data-v="${k}" ${pulsado(filtro === k)}>${{ todas: 'Todas', nueva: 'Nuevas', aprendiendo: 'Aprendiendo', dominada: 'Dominadas' }[k]} · ${cuenta[k]}</button>`).join('')}</div>
    <div class="segmento">${[['recientes', 'Recientes'], ['az', 'A-Z'], ['dificiles', 'Más difíciles']].map(([k, n]) => `<button data-a="f-set" data-c="orden" data-v="${k}" ${pulsado((f.orden || 'recientes') === k)}>${n}</button>`).join('')}</div>
    ${ps.length ? `<div class="lista">${ps.slice(0, 300).map((p) => filaPalabra(p)).join('')}</div>` : `<p class="texto vacio">${cuenta.todas ? 'Nada coincide con la búsqueda.' : 'Aún no tienes palabras en este idioma. Pulsa + para añadir la primera.'}</p>`}
  </div>${barraTabs('palabras')}${avisoFlotante()}`;
}

// ---------------------------------------------------------------- detalle
function vistaPalabra() {
  const p = palabraDe(E.f.id);
  if (!p) return `<div class="pantalla">${volver(E.f.volverA || 'palabras')}<p class="texto">Esta palabra ya no existe.</p></div>`;
  if (E.f.editando) return vistaEditar(p);
  const o = obraDe(p.obra_id), f = p.ficha;
  return `<div class="pantalla">
    ${volver(E.f.volverA || 'palabras')}
    <div class="dia-cab"><h1 class="palabra-grande">${esc(lema(p))}</h1><button class="icono-btn" data-a="decir" data-v="${esc(lema(p))}" aria-label="Escuchar">${icono.altavoz}</button></div>
    <p class="nota">${esc([f?.categoria, f?.ipa, f?.nivel].filter(Boolean).join(' · '))}${lema(p) !== p.palabra ? ` · la anotaste como «${esc(p.palabra)}»` : ''}</p>
    <div class="chips">${pastillaEstado(p)}<span class="pastilla neutra">Próximo repaso ${cuando(p.vence)}</span>${p.fallos ? `<span class="pastilla neutra">${plural(p.fallos, 'fallo', 'fallos')}</span>` : ''}</div>
    ${p.contexto ? `<blockquote class="cita">${resaltar(p.contexto, p.palabra)}<cite>${esc([o?.titulo, p.ubicacion].filter(Boolean).join(' · '))}</cite></blockquote>` : o ? `<p class="nota">De ${esc(o.titulo)}${p.ubicacion ? ' · ' + esc(p.ubicacion) : ''}</p>` : ''}
    ${p.nota ? `<p class="texto"><b>Tu nota:</b> ${esc(p.nota)}</p>` : ''}
    ${f ? fichaHTML(f, p.palabra) : `<div class="tarjeta"><p class="texto">${E.f.buscando ? 'Buscando la definición…' : 'Esta palabra aún no tiene ficha.'}</p>${E.f.buscando ? '' : '<button class="boton peq" data-a="regenerar">Buscar definición</button>'}</div>`}
    <div class="par">
      <button class="boton sec peq" data-a="editar-palabra">${icono.lapiz} Editar</button>
      ${f ? `<button class="boton sec peq" data-a="regenerar" ${E.f.buscando ? 'disabled' : ''}>${icono.chispa} ${E.f.buscando ? 'Buscando…' : 'Rehacer ficha'}</button>` : ''}
    </div>
    <button class="boton texto-btn rojo-txt" data-a="borrar-palabra">Borrar palabra</button>
  </div>${avisoFlotante()}`;
}

export function selectorObra(valor, nombre = 'obra_id') {
  return `<select class="caja" data-f="${nombre}"><option value="">Sin obra</option>${misObras().map((o) => `<option value="${o.id}" ${valor === o.id ? 'selected' : ''}>${esc(o.titulo)} (${TIPOS[o.tipo].toLowerCase()})</option>`).join('')}</select>`;
}

function vistaEditar(p) {
  const f = E.f;
  return `<div class="pantalla">
    <button class="atras" data-a="cancelar-edicion">${icono.atras} Cancelar</button>
    <h1>Editar palabra</h1>
    <form class="formulario" data-form="editar-palabra">
      <label class="campo"><span>Palabra</span><span class="caja"><input data-f="palabra" value="${esc(f.palabra)}" required autocapitalize="off"></span></label>
      <label class="campo"><span>Frase donde apareció</span><textarea data-f="contexto" rows="3">${esc(f.contexto)}</textarea></label>
      <div class="par">
        <label class="campo"><span>Obra</span>${selectorObra(f.obra_id)}</label>
        <label class="campo"><span>${E.idioma === 'en' ? 'Página / capítulo' : 'Página'}</span><span class="caja"><input data-f="ubicacion" value="${esc(f.ubicacion)}"></span></label>
      </div>
      <label class="campo"><span>Nota personal</span><textarea data-f="nota" rows="2">${esc(f.nota)}</textarea></label>
      <label class="interruptor"><span>Rehacer la ficha con la IA al guardar</span><input type="checkbox" data-f="rehacer" ${f.rehacer ? 'checked' : ''}></label>
      <button class="boton" ${E.guardando ? 'disabled' : ''}>${E.guardando ? 'Guardando…' : 'Guardar'}</button>
    </form>
  </div>`;
}

export async function completarFicha(p) {
  const ficha = await pedirFicha(p);
  const { error } = await sb.from('vocab_palabras').update({ ficha }).eq('id', p.id);
  if (error) throw error;
  p.ficha = ficha;
}

async function regenerar() {
  const p = palabraDe(E.f.id); if (!p) return;
  E.f.buscando = true; render();
  try { await completarFicha(p); } catch (e) { aviso('No he podido buscar la definición: ' + e.message); }
  E.f.buscando = false; render();
}

export function abrirPalabra(id, volverA) { const v = volverA || E.vista; E.vista = 'palabra'; E.f = { id, volverA: v }; render(); scrollTo(0, 0); }

export const vistas = { palabras: vistaPalabras, palabra: vistaPalabra };
export const entrar = { palabras: () => { E.f = {}; } };
export const acciones = {
  'abrir-palabra': (el) => abrirPalabra(el.dataset.v, E.vista === 'palabra' ? E.f.volverA : E.vista),
  regenerar,
  'editar-palabra': () => { const p = palabraDe(E.f.id); Object.assign(E.f, { editando: true, palabra: p.palabra, contexto: p.contexto || '', ubicacion: p.ubicacion || '', nota: p.nota || '', obra_id: p.obra_id || '', rehacer: false }); render(); },
  'cancelar-edicion': () => { E.f.editando = false; render(); },
  'borrar-palabra': async () => {
    const p = palabraDe(E.f.id);
    if (!confirm(`¿Borrar «${lema(p)}» y su historial de repasos?`)) return;
    const { error } = await sb.from('vocab_palabras').delete().eq('id', p.id);
    if (error) throw error;
    E.palabras = E.palabras.filter((x) => x.id !== p.id);
    E.repasos = E.repasos.filter((r) => r.palabra_id !== p.id);
    const destino = E.f.volverA || 'palabras';
    E.vista = destino; E.f = {}; aviso('Palabra borrada.');
  }
};
export const formularios = {
  'editar-palabra': async () => {
    const p = palabraDe(E.f.id), f = E.f;
    const cambios = { palabra: f.palabra.trim(), contexto: f.contexto.trim() || null, ubicacion: f.ubicacion.trim() || null, nota: f.nota.trim() || null, obra_id: f.obra_id || null };
    if (!cambios.palabra) return;
    E.guardando = true; render();
    try {
      const { error } = await sb.from('vocab_palabras').update(cambios).eq('id', p.id);
      if (error) throw error;
      const cambioPalabra = cambios.palabra !== p.palabra || cambios.contexto !== p.contexto;
      Object.assign(p, cambios);
      E.guardando = false; E.f = { id: p.id, volverA: f.volverA };
      if (f.rehacer || (cambioPalabra && !p.ficha)) await regenerar(); else render();
    } finally { E.guardando = false; }
  }
};
