// Progreso: nivel, estadísticas, actividad, previsión de repasos, logros y ajustes.
import { E, sb, esc, render, hoyISO, sumaDias, iso, misPalabras, misObras, estado, lema, icono, barraTabs, avisoFlotante, cabecera, selectorIdioma, volver, plural, pulsado, ESTADOS } from './comun.js';
import { nivel, racha, listaLogros, guardarAjustes } from './juego.js';
import { filaPalabra } from './palabras.js';

function mapaCalor() {
  const cuenta = {};
  E.repasos.forEach((r) => { cuenta[r.dia] = (cuenta[r.dia] || 0) + 1; });
  const prot = new Set(E.ajustes.dias_protegidos || []);
  const hoy = hoyISO(), semanas = 18;
  const d0 = new Date(hoy + 'T12:00:00'); const lunes = sumaDias(hoy, -((d0.getDay() + 6) % 7));
  const inicio = sumaDias(lunes, -7 * (semanas - 1));
  const max = Math.max(5, ...Object.values(cuenta));
  let celdas = '';
  for (let w = 0; w < semanas; w++) for (let d = 0; d < 7; d++) {
    const dia = sumaDias(inicio, w * 7 + d);
    if (dia > hoy) { celdas += '<i class="vacia"></i>'; continue; }
    const n = cuenta[dia] || 0, k = n ? 0.25 + 0.75 * Math.min(1, n / max) : 0;
    const titulo = `${new Date(dia + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}: ${n ? plural(n, 'repaso', 'repasos') : prot.has(dia) ? 'comodín usado' : 'sin actividad'}`;
    celdas += `<i style="grid-column:${w + 1};grid-row:${d + 1};${n ? `background:color-mix(in srgb, var(--acento) ${Math.round(k * 100)}%, var(--pista))` : ''}" class="${prot.has(dia) ? 'prot' : ''}" title="${titulo}"></i>`;
  }
  return `<div class="calor" role="img" aria-label="Actividad de las últimas ${semanas} semanas">${celdas}</div>
    <div class="leyenda-calor"><span>Menos</span>${[0, .35, .6, .85, 1].map((k) => `<i style="${k ? `background:color-mix(in srgb, var(--acento) ${k * 100}%, var(--pista))` : ''}"></i>`).join('')}<span>Más</span><span class="sep">🛡️ comodín</span></div>`;
}

function prevision() {
  const ps = misPalabras().filter((p) => p.repeticiones > 0), hoy = hoyISO();
  const dias = Array.from({ length: 7 }, (_, i) => sumaDias(hoy, i));
  const n = dias.map((d, i) => ps.filter((p) => { const v = iso(p.vence); return i === 0 ? v <= d : v === d; }).length);
  const max = Math.max(1, ...n);
  return `<div class="barras-v">${dias.map((d, i) => `<div class="col" title="${n[i]} repasos"><span class="valor">${n[i] || ''}</span><div class="bar" style="height:${Math.max(2, (n[i] / max) * 80)}px"></div><span>${i === 0 ? 'Hoy' : new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</span></div>`).join('')}</div>`;
}

function vistaProgreso() {
  const nv = nivel(), rc = racha(), ps = misPalabras();
  const c = { nueva: 0, aprendiendo: 0, dominada: 0 }; ps.forEach((p) => c[estado(p)]++);
  const hace30 = sumaDias(hoyISO(), -30);
  const rep = E.repasos.filter((r) => r.idioma === E.idioma && r.dia > hace30);
  const ret = rep.length ? Math.round((rep.filter((r) => r.acierto).length / rep.length) * 100) : null;
  const rebeldes = ps.filter((p) => p.fallos >= 2).sort((a, b) => b.fallos - a.fallos).slice(0, 5);
  const obras = misObras().map((o) => ({ o, n: ps.filter((p) => p.obra_id === o.id).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 6);
  const maxO = Math.max(1, ...obras.map((x) => x.n));
  const logros = listaLogros();
  return `<div class="pantalla con-barra">
    <header class="cabecera"><div><p class="fecha">${esc(E.idioma === 'en' ? 'Inglés' : 'Español')}</p><h1>Progreso</h1></div><div class="cab-der">${selectorIdioma()}<button class="icono-btn caja-btn" data-a="ir" data-v="ajustes" aria-label="Ajustes">${icono.ajustes}</button></div></header>
    <section class="tarjeta nivel">
      <div class="nivel-cab"><span class="medalla">${nv.n}</span><div><b>${esc(nv.nombre)}</b><span class="nota">${nv.xp} XP · faltan ${nv.hasta - nv.xp} para el nivel ${nv.n + 1}</span></div></div>
      <div class="barra"><div style="width:${Math.round(nv.pct * 100)}%"></div></div>
      <p class="nota">🔥 ${plural(rc.dias, 'día', 'días')} de racha · 🛡️ ${E.ajustes.comodines} ${E.ajustes.comodines === 1 ? 'comodín' : 'comodines'} (ganas uno cada 7 días seguidos, máx. 2)</p>
    </section>
    <div class="stats">${[['Palabras', ps.length], [ESTADOS.dominada + 's', c.dominada], [ESTADOS.aprendiendo, c.aprendiendo], [ESTADOS.nueva + 's', c.nueva]].map(([n, x]) => `<div class="stat"><b>${x}</b><span>${n}</span></div>`).join('')}</div>
    <section class="tarjeta"><h2>Retención</h2>
      <p class="texto">${ret == null ? 'Aún no hay repasos en los últimos 30 días.' : `Has acertado el <b>${ret}%</b> de ${plural(rep.length, 'repaso', 'repasos')} en los últimos 30 días. ${ret >= 85 ? 'Excelente.' : ret >= 70 ? 'Vas bien: lo ideal es rondar el 90%.' : 'Repasar a diario sube mucho este número.'}`}</p></section>
    <section class="tarjeta"><h2>Actividad</h2>${mapaCalor()}</section>
    <section class="tarjeta"><h2>Repasos de los próximos 7 días</h2>${prevision()}</section>
    ${obras.length ? `<section class="tarjeta"><h2>Palabras por obra</h2><div class="barras-h">${obras.map(({ o, n }) => `<div class="fila-h" title="${n} palabras"><span class="t">${esc(o.titulo)}</span><div class="bar-h"><div style="width:${(n / maxO) * 100}%"></div></div><b>${n}</b></div>`).join('')}</div></section>` : ''}
    ${rebeldes.length ? `<h2>Palabras rebeldes</h2><div class="lista">${rebeldes.map((p) => filaPalabra(p)).join('')}</div>` : ''}
    <h2>Logros · ${logros.filter((l) => l.ok).length}/${logros.length}</h2>
    <div class="logros">${logros.map((l) => `<div class="logro ${l.ok ? 'ok' : ''}" title="${esc(l.texto)}"><span>${l.ok ? l.emoji : '🔒'}</span><b>${esc(l.titulo)}</b><small>${esc(l.texto)}</small></div>`).join('')}</div>
  </div>${barraTabs('progreso')}${avisoFlotante()}`;
}

function vistaAjustes() {
  const a = E.ajustes;
  const opciones = (campo, valores, fmt = (v) => v) => `<div class="segmento">${valores.map((v) => `<button data-a="ajuste" data-c="${campo}" data-v="${v}" ${pulsado(a[campo] == v)}>${fmt(v)}</button>`).join('')}</div>`;
  return `<div class="pantalla">
    ${volver('progreso', 'Progreso')}
    <h1>Ajustes</h1>
    <p class="etiqueta">Meta diaria de repasos</p>${opciones('meta_diaria', [5, 10, 15, 20, 30])}
    <p class="etiqueta">Palabras nuevas por día, como máximo</p>${opciones('nuevas_dia', [5, 10, 15, 20, 30])}
    <p class="nota">Si añades muchas palabras de golpe, entran poco a poco en los repasos para que no se acumulen.</p>
    <p class="etiqueta">Tu nivel de inglés</p>${opciones('nivel_en', ['B1', 'B2', 'C1', 'C2'])}
    <p class="nota">Sirve para elegir la palabra del día y las palabras que te propongo en las fotos.</p>
    <div class="tarjeta"><p class="texto"><b>Instálala en el móvil:</b> en el iPhone, abre la app en Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».</p></div>
    <button class="boton sec" data-a="salir">Cerrar sesión</button>
  </div>${avisoFlotante()}`;
}

export const vistas = { progreso: vistaProgreso, ajustes: vistaAjustes };
export const entrar = { progreso: () => { E.f = {}; }, ajustes: () => { E.f = {}; } };
export const acciones = {
  ajuste: async (el) => { const v = el.dataset.c === 'nivel_en' ? el.dataset.v : +el.dataset.v; await guardarAjustes({ [el.dataset.c]: v }); render(); }
};
