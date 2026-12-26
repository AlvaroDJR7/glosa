// Glosa: arranque, navegación y eventos.
import { sb, E, fijarRender, render, esc, aviso, avisoFlotante, decir, IDIOMAS } from './comun.js';
import { revisarRacha, revisarLogros } from './juego.js';
import { completarFicha } from './palabras.js';
import * as hoy from './hoy.js';
import * as anadir from './anadir.js';
import * as palabras from './palabras.js';
import * as biblioteca from './biblioteca.js';
import * as repasar from './repasar.js';
import * as progreso from './progreso.js';
import * as reto from './reto.js';

const app = document.getElementById('app');
const MODULOS = [hoy, anadir, palabras, biblioteca, repasar, progreso, reto];
const junta = (k) => Object.assign({}, ...MODULOS.map((m) => m[k] || {}));
const VISTAS = junta('vistas'), ENTRAR = junta('entrar'), ACCIONES = junta('acciones'), FORMULARIOS = junta('formularios'), CAMBIOS = junta('cambios');

// ---------------------------------------------------------------- carga
async function todas(tabla, consulta = (q) => q) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await consulta(sb.from(tabla).select('*')).range(desde, desde + 999);
    if (error) throw error;
    filas.push(...data);
    if (data.length < 1000) break;
  }
  return filas;
}

async function cargar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { E.vista = 'login'; return render(); }
  E.uid = session.user.id;
  try {
    let { data: aj, error } = await sb.from('vocab_ajustes').select('*').eq('user_id', E.uid).maybeSingle();
    if (error) throw error;
    if (!aj) {
      const r = await sb.from('vocab_ajustes').insert({ user_id: E.uid }).select().single();
      if (r.error) throw r.error;
      aj = r.data;
    }
    E.ajustes = aj;
    const desde = new Date(); desde.setDate(desde.getDate() - 400);
    [E.obras, E.palabras, E.repasos] = await Promise.all([
      todas('vocab_obras', (q) => q.order('creado', { ascending: false })),
      todas('vocab_palabras', (q) => q.order('creado', { ascending: false })),
      todas('vocab_repasos', (q) => q.gte('dia', desde.toISOString().slice(0, 10)).order('creado'))
    ]);
  } catch (e) {
    E.vista = 'error'; E.error = e.message || String(e); return render();
  }
  await revisarRacha(); await revisarLogros();
  setTimeout(completarPendientes, 4000);
  ir(new URLSearchParams(location.search).get('accion') === 'anadir' ? 'anadir' : 'hoy');
}

// Si alguna palabra se quedó sin definición porque la IA falló, se rellena sola en segundo plano
async function completarPendientes() {
  for (const p of E.palabras.filter((x) => !x.ficha).slice(0, 5)) {
    try { await completarFicha(p); if (['palabra', 'palabras', 'obra'].includes(E.vista)) render(); } catch { return; }
  }
}

export function ir(v, extra) {
  if (ENTRAR[v]) ENTRAR[v](v, extra);
  else E.f = {};
  E.vista = v; E.error = '';
  render(); scrollTo(0, 0);
}

// ---------------------------------------------------------------- pintar
function vistaLogin() {
  return `<div class="pantalla login">
    <div class="marca"><span class="logo">G</span><h1>Glosa</h1><p class="texto">Tu vocabulario, de los libros a la memoria.</p></div>
    <form class="formulario" data-form="login">
      <label class="campo"><span>Correo</span><span class="caja"><input name="email" type="email" autocomplete="username" required></span></label>
      <label class="campo"><span>Contraseña</span><span class="caja"><input name="password" type="password" autocomplete="current-password" required></span></label>
      ${E.error ? `<p class="error">${esc(E.error)}</p>` : ''}
      <button class="boton" ${E.guardando ? 'disabled' : ''}>${E.guardando ? 'Entrando…' : 'Entrar'}</button>
    </form>
    <p class="nota centrado">Usa la misma cuenta que en Plato.</p>
  </div>`;
}
function vistaError() {
  return `<div class="pantalla"><h1>Algo no va bien</h1><p class="texto">No he podido leer tus datos. ${/vocab_|relation|does not exist|schema cache/i.test(E.error) ? 'Parece que falta ejecutar el script <b>01_vocabulario.sql</b> en Supabase.' : ''}</p><p class="error">${esc(E.error)}</p><button class="boton" data-a="reintentar">Volver a intentarlo</button><button class="boton sec" data-a="salir">Cerrar sesión</button></div>`;
}
function celebracion() {
  const c = E.celebracion; if (!c) return '';
  return `<div class="velo" data-a="cerrar-celebracion"><div class="celebra" role="dialog" aria-modal="true"><span class="emoji-grande">${c.emoji}</span><h2>${esc(c.titulo)}</h2><p class="texto">${c.texto}</p><button class="boton" data-a="cerrar-celebracion">¡Genial!</button></div></div>`;
}

fijarRender(() => {
  document.body.dataset.idioma = E.idioma;
  const enfocado = document.activeElement?.dataset?.f, cursor = document.activeElement?.selectionStart;
  let html;
  if (E.vista === 'cargando') html = '<p class="cargando">Cargando…</p>';
  else if (E.vista === 'login') html = vistaLogin();
  else if (E.vista === 'error') html = vistaError();
  else html = (VISTAS[E.vista] || VISTAS.hoy)();
  const fab = ['hoy', 'repasar', 'palabras', 'biblioteca', 'progreso'].includes(E.vista) ? `<button class="fab" data-a="ir" data-v="anadir" aria-label="Añadir palabra">+</button>` : '';
  app.innerHTML = html + fab + celebracion();
  if (enfocado) { const el = app.querySelector(`[data-f="${enfocado}"]`); if (el && !el.disabled) { el.focus(); try { el.setSelectionRange(cursor, cursor); } catch { /* no aplica */ } } }
});

// ---------------------------------------------------------------- eventos
function fijar(clave, valor) {
  if (E.vista === 'sesion' && E.sesion && clave === 'escrito') E.sesion.escrito = valor;
  else E.f[clave] = valor;
}
app.addEventListener('input', (e) => {
  const t = e.target; if (!t.dataset.f || t.type === 'file') return;
  fijar(t.dataset.f, t.type === 'checkbox' ? t.checked : t.value);
  if (t.hasAttribute('data-vivo')) render();
});
app.addEventListener('change', async (e) => {
  const t = e.target;
  try {
    if (t.dataset.a && CAMBIOS[t.dataset.a]) return await CAMBIOS[t.dataset.a](t, e);
    if (t.dataset.f && t.tagName === 'SELECT') { fijar(t.dataset.f, t.value); render(); }
  } catch (err) { console.error(err); aviso('Algo ha fallado: ' + (err.message || err)); }
});
app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target.dataset.form;
  try {
    if (form === 'login') {
      const d = new FormData(e.target);
      E.guardando = true; E.error = ''; render();
      const { error } = await sb.auth.signInWithPassword({ email: String(d.get('email')).trim(), password: String(d.get('password')) });
      E.guardando = false;
      if (error) { E.error = 'Correo o contraseña incorrectos.'; return render(); }
      E.vista = 'cargando'; render(); return cargar();
    }
    if (FORMULARIOS[form]) await FORMULARIOS[form](e.target, e);
  } catch (err) { E.guardando = false; console.error(err); aviso('Algo ha fallado: ' + (err.message || err)); render(); }
});
app.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || ['INPUT', 'SELECT'].includes(el.tagName)) return;
  const a = el.dataset.a, c = el.dataset.c, v = el.dataset.v;
  if (a === 'cerrar-celebracion') { if (el.classList.contains('velo') && e.target !== el) return; E.celebracion = null; return render(); }
  try {
    if (a === 'ir') return ir(v);
    if (a === 'idioma') { E.idioma = v; localStorage.setItem('glosa-idioma', v); aviso(`${IDIOMAS[v].bandera} ${IDIOMAS[v].nombre}`); return ir(['palabra', 'obra', 'sesion'].includes(E.vista) ? 'hoy' : E.vista); }
    if (a === 'f-set') { E.f[c] = v; return render(); }
    if (a === 'anadir-en') return ir('anadir', { obra: v, volverA: E.vista });
    if (a === 'decir') return decir(v);
    if (a === 'reintentar') { E.vista = 'cargando'; render(); return cargar(); }
    if (a === 'salir') { await sb.auth.signOut(); Object.assign(E, { vista: 'login', ajustes: null, obras: [], palabras: [], repasos: [], palabraDia: {}, reto: {} }); return render(); }
    if (ACCIONES[a]) return await ACCIONES[a](el, e);
  } catch (err) {
    E.guardando = false; console.error(err);
    aviso('Algo ha fallado: ' + (err.message || err));
  }
});

sb.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT') { E.vista = 'login'; render(); } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
cargar();
