// Añadir palabras: a mano (botón +) o desde una foto de la página.
import { E, sb, esc, render, norm, misPalabras, misObras, obraDe, ia, fotoABase64, aviso, icono, volver, avisoFlotante, IDIOMAS, TIPOS, pulsado, lema, plural } from './comun.js';
import { fichaHTML, abrirPalabra, completarFicha } from './palabras.js';
import { XP, sumarXP, revisarLogros } from './juego.js';

const ultimaObra = () => { const id = localStorage.getItem('glosa-obra-' + E.idioma); return misObras().some((o) => o.id === id) ? id : (misObras().find((o) => o.estado === 'leyendo')?.id || ''); };

function selector(valor) {
  return `<select class="caja" data-f="obra_id" data-render>
    <option value="">Sin obra</option>
    ${misObras().filter((o) => o.estado !== 'terminado' || o.id === valor).map((o) => `<option value="${o.id}" ${valor === o.id ? 'selected' : ''}>${esc(o.titulo)}</option>`).join('')}
    <option value="__nueva" ${valor === '__nueva' ? 'selected' : ''}>+ Nueva ${E.idioma === 'en' ? 'obra (libro o serie)' : 'obra'}…</option>
  </select>`;
}

function camposNuevaObra(f) {
  return `<div class="tarjeta sub">
    <div class="segmento">${Object.entries(TIPOS).map(([k, n]) => `<button type="button" data-a="f-set" data-c="tipo" data-v="${k}" ${pulsado((f.tipo || 'libro') === k)}>${n}</button>`).join('')}</div>
    <label class="campo"><span>Título</span><span class="caja"><input data-f="titulo" value="${esc(f.titulo || '')}" placeholder="${E.idioma === 'en' ? 'The Bear' : 'Cien años de soledad'}"></span></label>
    <label class="campo"><span>${(f.tipo || 'libro') === 'serie' ? 'Plataforma o año (opcional)' : 'Autor (opcional)'}</span><span class="caja"><input data-f="autor" value="${esc(f.autor || '')}"></span></label>
  </div>`;
}

function vistaAnadir() {
  const f = E.f;
  if (f.resultado) return vistaResultado();
  const esSerie = obraDe(f.obra_id)?.tipo === 'serie' || (f.obra_id === '__nueva' && f.tipo === 'serie');
  const dup = f.duplicada ? E.palabras.find((p) => p.id === f.duplicada) : null;
  return `<div class="pantalla">
    ${volver(f.volverA || 'hoy')}
    <h1>Nueva palabra</h1>
    <p class="nota">${IDIOMAS[E.idioma].bandera} Se guardará en ${IDIOMAS[E.idioma].nombre.toLowerCase()}. Cambia de idioma arriba en cualquier pantalla.</p>

    <label class="boton sec foto-btn">${icono.camara} ${f.leyendo ? 'Leyendo la página…' : 'Foto de la página'}
      <input type="file" accept="image/*" capture="environment" data-a="foto" hidden ${f.leyendo ? 'disabled' : ''}></label>
    ${f.candidatas ? vistaCandidatas() : '<p class="nota centrado">Subraya o señala con el dedo las palabras que no conozcas y haz la foto.</p>'}

    <form class="formulario" data-form="anadir">
      <label class="campo"><span>Obra</span>${selector(f.obra_id)}</label>
      ${f.obra_id === '__nueva' ? camposNuevaObra(f) : ''}
      <label class="campo"><span>Palabra</span><span class="caja"><input data-f="palabra" value="${esc(f.palabra || '')}" required autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="${E.idioma === 'en' ? 'p. ej. wistful' : 'p. ej. inefable'}"></span></label>
      <label class="campo"><span>Frase donde apareció <i>(muy recomendable)</i></span><textarea data-f="contexto" rows="3" placeholder="Copia la frase: ayuda a entender el significado exacto y a recordarla">${esc(f.contexto || '')}</textarea></label>
      <label class="campo"><span>${esSerie ? 'Temporada y episodio' : 'Página'} <i>(opcional)</i></span><span class="caja"><input data-f="ubicacion" value="${esc(f.ubicacion || '')}" placeholder="${esSerie ? 'T2 E5' : '123'}"></span></label>
      ${dup ? `<div class="aviso-caja naranja">Ya tienes «${esc(lema(dup))}» en tus palabras.
        <div class="par"><button type="button" class="boton sec peq" data-a="abrir-palabra" data-v="${dup.id}">Verla</button><button type="button" class="boton peq" data-a="forzar">Añadirla igualmente</button></div></div>` : ''}
      ${E.error ? `<p class="error">${esc(E.error)}</p>` : ''}
      <button class="boton" ${E.guardando ? 'disabled' : ''}>${E.guardando ? 'Guardando…' : 'Guardar y buscar definición'}</button>
    </form>
  </div>${avisoFlotante()}`;
}

function vistaCandidatas() {
  const f = E.f, c = f.candidatas;
  if (!c.length) return '<p class="nota centrado">No he encontrado palabras en la foto. Prueba con más luz o más cerca.</p>';
  const n = f.marcadas.length;
  return `<section class="tarjeta">
    <p class="antetitulo">${f.marcadasEnFoto ? 'Palabras que has marcado' : 'No veo marcas: te propongo estas'}${f.pagina ? ' · pág. ' + esc(f.pagina) : ''}</p>
    <div class="candidatas">${c.map((x, i) => `<button type="button" class="candidata" data-a="marcar" data-v="${i}" ${pulsado(f.marcadas.includes(i))}><b>${esc(x.palabra)}</b><span>${esc(x.frase)}</span></button>`).join('')}</div>
    <button class="boton" data-a="guardar-candidatas" ${n && !E.guardando ? '' : 'disabled'}>${E.guardando ? 'Guardando…' : n ? `Añadir ${plural(n, 'palabra', 'palabras')}` : 'Marca las que quieras añadir'}</button>
  </section>`;
}

function vistaResultado() {
  const ids = E.f.resultado, ps = ids.map((id) => E.palabras.find((p) => p.id === id)).filter(Boolean);
  return `<div class="pantalla">
    <h1>${ps.length === 1 ? '¡Guardada!' : `¡${ps.length} guardadas!`}</h1>
    ${ps.map((p) => `<section class="tarjeta">
      <div class="dia-cab"><h2 class="palabra-grande">${esc(lema(p))}</h2><button class="icono-btn" data-a="decir" data-v="${esc(lema(p))}" aria-label="Escuchar">${icono.altavoz}</button></div>
      ${p.ficha ? `<p class="nota">${esc([p.ficha.categoria, p.ficha.ipa].filter(Boolean).join(' · '))}</p>${ps.length === 1 ? fichaHTML(p.ficha, p.palabra) : `<p class="texto">${esc(p.ficha.traduccion || p.ficha.definicion_corta || '')}</p>`}`
        : E.f.fallo?.[p.id] ? `<p class="texto">No he podido traer la definición: ${esc(E.f.fallo[p.id])}. Puedes pedirla otra vez desde la palabra.</p>` : '<p class="texto cargando-t">Buscando la definición…</p>'}
      ${ps.length > 1 ? `<button class="boton texto-btn" data-a="abrir-palabra" data-v="${p.id}">Ver ficha</button>` : ''}
    </section>`).join('')}
    <div class="par">
      <button class="boton sec" data-a="otra">Añadir otra</button>
      <button class="boton" data-a="ir" data-v="${E.f.volverA || 'hoy'}">Hecho</button>
    </div>
  </div>${avisoFlotante()}`;
}

async function obraElegida() {
  const f = E.f;
  if (f.obra_id !== '__nueva') return f.obra_id || null;
  const titulo = (f.titulo || '').trim();
  if (!titulo) throw new Error('Escribe el título de la obra.');
  const { data, error } = await sb.from('vocab_obras').insert({ user_id: E.uid, idioma: E.idioma, tipo: f.tipo || 'libro', titulo, autor: (f.autor || '').trim() || null }).select().single();
  if (error) throw error;
  E.obras.unshift(data); f.obra_id = data.id;
  return data.id;
}

async function guardar(filas) {
  const obra_id = await obraElegida();
  localStorage.setItem('glosa-obra-' + E.idioma, obra_id || '');
  const { data, error } = await sb.from('vocab_palabras').insert(filas.map((x) => ({ user_id: E.uid, idioma: E.idioma, obra_id, ...x }))).select();
  if (error) throw error;
  E.palabras.unshift(...data);
  await sumarXP(XP.nueva * data.length);
  E.f = { resultado: data.map((p) => p.id), obra_id, volverA: E.f.volverA, fallo: {} };
  E.guardando = false; render(); scrollTo(0, 0);
  // Las fichas, de una en una
  for (const p of data) {
    try { await completarFicha(p); } catch (e) { E.f.fallo && (E.f.fallo[p.id] = e.message); }
    render();
  }
  await revisarLogros(); render();
}

export const vistas = { anadir: vistaAnadir };
export const entrar = {
  anadir: (v, extra) => { E.error = ''; E.f = { obra_id: extra?.obra || ultimaObra(), volverA: extra?.volverA || (['anadir', 'cargando'].includes(E.vista) ? 'hoy' : E.vista) }; }
};
export const acciones = {
  marcar: (el) => { const i = +el.dataset.v, m = E.f.marcadas; E.f.marcadas = m.includes(i) ? m.filter((x) => x !== i) : [...m, i]; render(); },
  'guardar-candidatas': async () => {
    const f = E.f, ub = f.pagina ? 'p. ' + f.pagina : (f.ubicacion || null);
    E.guardando = true; E.error = ''; render();
    try { await guardar(f.marcadas.map((i) => ({ palabra: f.candidatas[i].palabra, contexto: f.candidatas[i].frase || null, ubicacion: ub, origen: 'foto' }))); }
    catch (e) { E.guardando = false; E.error = e.message; render(); }
  },
  forzar: () => { E.f.forzar = true; E.f.duplicada = null; app().querySelector('form[data-form=anadir]').requestSubmit(); },
  otra: () => { const { obra_id, volverA } = E.f; const ub = E.palabras.find((p) => p.id === E.f.resultado?.[0])?.ubicacion; E.f = { obra_id, volverA, ubicacion: ub || '' }; render(); app().querySelector('[data-f=palabra]')?.focus(); }
};
const app = () => document.getElementById('app');

export const cambios = {
  foto: async (input) => {
    const archivo = input.files?.[0]; if (!archivo) return;
    E.f.leyendo = true; E.f.candidatas = null; render();
    try {
      const imagen = await fotoABase64(archivo);
      const r = await ia('foto', { imagen, tipo: 'image/jpeg', nivel: E.ajustes?.nivel_en });
      const yaTengo = new Set(misPalabras().map((p) => norm(p.palabra)));
      E.f.candidatas = (r.candidatas || []).filter((c) => c.palabra && !yaTengo.has(norm(c.palabra))).slice(0, 12);
      E.f.marcadasEnFoto = !!r.marcadas; E.f.pagina = r.pagina || '';
      E.f.marcadas = r.marcadas ? E.f.candidatas.map((_, i) => i) : [];
    } catch (e) { aviso('No he podido leer la foto: ' + e.message); }
    E.f.leyendo = false; render();
  }
};
export const formularios = {
  anadir: async () => {
    const f = E.f, palabra = (f.palabra || '').trim();
    if (!palabra) return;
    const dup = misPalabras().find((p) => norm(p.palabra) === norm(palabra) || norm(lema(p)) === norm(palabra));
    if (dup && !f.forzar) { f.duplicada = dup.id; return render(); }
    E.guardando = true; E.error = ''; render();
    try { await guardar([{ palabra, contexto: (f.contexto || '').trim() || null, ubicacion: (f.ubicacion || '').trim() || null }]); }
    catch (e) { E.guardando = false; E.error = e.message; render(); }
  }
};
