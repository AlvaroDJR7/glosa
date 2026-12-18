// Biblioteca: libros y series, con el vocabulario de cada obra.
import { E, sb, esc, render, misObras, obraDe, estado, TIPOS, icono, barraTabs, avisoFlotante, cabecera, volver, plural, pulsado, aviso, pendientes } from './comun.js';
import { filaPalabra } from './palabras.js';
import { obraDominada } from './juego.js';

const EMOJI = { libro: '📖', serie: '📺', otro: '📝' };
const ESTADO_OBRA = { leyendo: 'Leyendo', pausa: 'En pausa', terminado: 'Terminada' };
const verbo = (o) => (o.tipo === 'serie' ? { leyendo: 'Viendo', pausa: 'En pausa', terminado: 'Terminada' } : ESTADO_OBRA);

function cuentas(o) {
  const ps = E.palabras.filter((p) => p.obra_id === o.id);
  const c = { total: ps.length, nueva: 0, aprendiendo: 0, dominada: 0 };
  ps.forEach((p) => c[estado(p)]++);
  return { ps, ...c };
}

function tarjetaObra(o) {
  const c = cuentas(o), pct = c.total ? Math.round((c.dominada / c.total) * 100) : 0;
  return `<button class="tarjeta obra" data-a="abrir-obra" data-v="${o.id}">
    <span class="portada" style="--h:${tono(o.titulo)}">${EMOJI[o.tipo]}</span>
    <span class="t"><b>${esc(o.titulo)}${obraDominada(o) ? ' 🏆' : ''}</b><span>${esc(o.autor || TIPOS[o.tipo])} · ${plural(c.total, 'palabra', 'palabras')}</span>
      <span class="barra"><span style="width:${pct}%"></span></span><span class="mini">${c.dominada} dominadas · ${c.aprendiendo} aprendiendo · ${c.nueva} nuevas</span></span>
  </button>`;
}
const tono = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

function formObra(f, editar) {
  return `<form class="tarjeta formulario" data-form="${editar ? 'editar-obra' : 'nueva-obra'}">
    <div class="segmento">${Object.entries(TIPOS).map(([k, n]) => `<button type="button" data-a="f-set" data-c="tipo" data-v="${k}" ${pulsado((f.tipo || 'libro') === k)}>${EMOJI[k]} ${n}</button>`).join('')}</div>
    <label class="campo"><span>Título</span><span class="caja"><input data-f="titulo" value="${esc(f.titulo || '')}" required></span></label>
    <label class="campo"><span>${(f.tipo || 'libro') === 'serie' ? 'Plataforma o año (opcional)' : 'Autor (opcional)'}</span><span class="caja"><input data-f="autor" value="${esc(f.autor || '')}"></span></label>
    <div class="par"><button type="button" class="boton sec peq" data-a="${editar ? 'cancelar-obra' : 'f-set'}" data-c="nueva" data-v="">Cancelar</button><button class="boton peq">${editar ? 'Guardar' : 'Crear'}</button></div>
  </form>`;
}

function vistaBiblioteca() {
  const os = misObras(), f = E.f;
  const grupos = ['leyendo', 'pausa', 'terminado'].map((k) => [k, os.filter((o) => o.estado === k)]).filter(([, l]) => l.length);
  const sueltas = E.palabras.filter((p) => p.idioma === E.idioma && !p.obra_id).length;
  return `<div class="pantalla con-barra">
    ${cabecera('Biblioteca')}
    ${f.nueva ? formObra(f) : `<button class="boton sec" data-a="f-set" data-c="nueva" data-v="1">${icono.mas} Nuevo ${E.idioma === 'en' ? 'libro o serie' : 'libro'}</button>`}
    ${grupos.map(([k, l]) => `<h2>${ESTADO_OBRA[k]}</h2><div class="tarjetas">${l.map(tarjetaObra).join('')}</div>`).join('')}
    ${!os.length && !f.nueva ? `<p class="texto vacio">Añade el ${E.idioma === 'en' ? 'libro o la serie' : 'libro'} que estás ${E.idioma === 'en' ? 'leyendo o viendo' : 'leyendo'} para ir guardando su vocabulario.</p>` : ''}
    ${sueltas ? `<p class="nota">${plural(sueltas, 'palabra no está', 'palabras no están')} en ninguna obra (palabras del día o sueltas).</p>` : ''}
  </div>${barraTabs('biblioteca')}${avisoFlotante()}`;
}

function vistaObra() {
  const o = obraDe(E.obraActual);
  if (!o) return `<div class="pantalla">${volver('biblioteca')}<p class="texto">Esta obra ya no existe.</p></div>`;
  if (E.f.editando) return `<div class="pantalla">${volver('obra', 'Volver')}<h1>Editar</h1>${formObra(E.f, true)}</div>`;
  const c = cuentas(o), pend = pendientes(E.idioma, o.id), v = verbo(o);
  const orden = [...c.ps].sort((a, b) => new Date(b.creado) - new Date(a.creado));
  return `<div class="pantalla">
    ${volver('biblioteca', 'Biblioteca')}
    <div class="obra-cab"><span class="portada grande" style="--h:${tono(o.titulo)}">${EMOJI[o.tipo]}</span>
      <div><h1>${esc(o.titulo)}</h1><p class="nota">${esc([o.autor, TIPOS[o.tipo]].filter(Boolean).join(' · '))}</p></div></div>
    <div class="segmento">${Object.keys(ESTADO_OBRA).map((k) => `<button data-a="estado-obra" data-v="${k}" ${pulsado(o.estado === k)}>${v[k]}</button>`).join('')}</div>
    <div class="stats">${[['Total', c.total], ['Dominadas', c.dominada], ['Aprendiendo', c.aprendiendo], ['Nuevas', c.nueva]].map(([n, x]) => `<div class="stat"><b>${x}</b><span>${n}</span></div>`).join('')}</div>
    ${obraDominada(o) ? '<div class="aviso-caja">🏆 Has dominado todo el vocabulario de esta obra.</div>' : ''}
    <div class="par">
      <button class="boton sec peq" data-a="anadir-en" data-v="${o.id}">${icono.mas} Añadir palabra</button>
      ${pend.total ? `<button class="boton peq" data-a="repasar-obra" data-v="${o.id}">Repasar ${pend.total}</button>`
        : c.total ? `<button class="boton peq" data-a="practicar-obra" data-v="${o.id}">Practicar igualmente</button>` : ''}
    </div>
    ${c.total ? `<div class="lista">${orden.map((p) => filaPalabra(p, false)).join('')}</div>` : '<p class="texto vacio">Todavía no hay palabras de esta obra.</p>'}
    <div class="par"><button class="boton texto-btn" data-a="editar-obra">${icono.lapiz} Editar</button><button class="boton texto-btn rojo-txt" data-a="borrar-obra">Borrar obra</button></div>
  </div>${avisoFlotante()}`;
}

async function guardarObra(cambios) {
  const o = obraDe(E.obraActual);
  const { error } = await sb.from('vocab_obras').update(cambios).eq('id', o.id);
  if (error) throw error;
  Object.assign(o, cambios);
}

export const vistas = { biblioteca: vistaBiblioteca, obra: vistaObra };
export const entrar = { biblioteca: () => { E.f = {}; }, obra: (v) => { if (v && v !== 'obra') E.obraActual = v; E.f = {}; } };
export const acciones = {
  'abrir-obra': (el) => { E.obraActual = el.dataset.v; E.vista = 'obra'; E.f = {}; render(); scrollTo(0, 0); },
  'estado-obra': async (el) => { await guardarObra({ estado: el.dataset.v }); render(); },
  'editar-obra': () => { const o = obraDe(E.obraActual); E.f = { editando: true, tipo: o.tipo, titulo: o.titulo, autor: o.autor || '' }; render(); },
  'cancelar-obra': () => { E.f = {}; render(); },
  'borrar-obra': async () => {
    const o = obraDe(E.obraActual);
    if (!confirm(`¿Borrar «${o.titulo}»? Sus palabras no se borran: se quedan sin obra.`)) return;
    const { error } = await sb.from('vocab_obras').delete().eq('id', o.id);
    if (error) throw error;
    E.obras = E.obras.filter((x) => x.id !== o.id);
    E.palabras.forEach((p) => { if (p.obra_id === o.id) p.obra_id = null; });
    E.vista = 'biblioteca'; E.f = {}; aviso('Obra borrada.');
  }
};
export const formularios = {
  'nueva-obra': async () => {
    const f = E.f, titulo = (f.titulo || '').trim(); if (!titulo) return;
    const { data, error } = await sb.from('vocab_obras').insert({ user_id: E.uid, idioma: E.idioma, tipo: f.tipo || 'libro', titulo, autor: (f.autor || '').trim() || null }).select().single();
    if (error) throw error;
    E.obras.unshift(data); E.obraActual = data.id; E.vista = 'obra'; E.f = {}; render();
  },
  'editar-obra': async () => {
    const f = E.f, titulo = (f.titulo || '').trim(); if (!titulo) return;
    await guardarObra({ tipo: f.tipo || 'libro', titulo, autor: (f.autor || '').trim() || null });
    E.f = {}; render();
  }
};
