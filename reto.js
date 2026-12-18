// Reto semanal: un microtexto con 3 palabras que estás aprendiendo, corregido por la IA.
import { E, sb, esc, render, hoyISO, lunesDe, ia, aviso, volver, avisoFlotante, IDIOMAS, norm, resaltar } from './comun.js';
import { palabrasReto } from './hoy.js';
import { XP, sumarXP, guardarAjustes, revisarLogros } from './juego.js';

export async function cargarReto(idioma = E.idioma) {
  const semana = lunesDe(hoyISO()), k = idioma + semana;
  if (E.reto[k]) return;
  const { data } = await sb.from('vocab_retos').select('*').eq('idioma', idioma).eq('semana', semana).maybeSingle();
  if (data) { E.reto[k] = data; render(); }
}

function vistaReto() {
  const semana = lunesDe(hoyISO()), r = E.reto[E.idioma + semana];
  const ps = palabrasReto();
  if (r?.resultado) {
    const x = r.resultado;
    return `<div class="pantalla">
      ${volver('hoy', 'Hoy')}
      <p class="antetitulo">Reto semanal · ${IDIOMAS[E.idioma].nombre}</p>
      <h1>${r.puntuacion}/100</h1>
      <p class="texto">${esc(x.comentario)}</p>
      <div class="lista">${(x.usos || []).map((u) => `<div class="fila-sim"><span><b>${esc(u.palabra)}</b> · ${esc(u.nota)}</span><span>${u.bien ? '✅' : '⚠️'}</span></div>`).join('')}</div>
      <h2>Tu texto</h2><blockquote class="cita">${esc(r.texto)}</blockquote>
      ${x.mejora && norm(x.mejora) !== norm(r.texto) ? `<h2>Versión pulida</h2><blockquote class="cita">${esc(x.mejora)}</blockquote>` : ''}
      <p class="nota">El lunes tendrás un reto nuevo.</p>
    </div>${avisoFlotante()}`;
  }
  if (ps.length < 3) return `<div class="pantalla">${volver('hoy', 'Hoy')}<h1>Reto semanal</h1><p class="texto">Se desbloquea cuando tengas al menos 3 palabras en aprendizaje (palabras que ya has repasado alguna vez). ¡Sigue repasando!</p></div>`;
  return `<div class="pantalla">
    ${volver('hoy', 'Hoy')}
    <p class="antetitulo">Reto semanal · +${XP.reto} XP</p>
    <h1>Escribe con tus palabras</h1>
    <p class="texto">Escribe un microtexto ${E.idioma === 'en' ? 'en inglés ' : ''}(3 a 6 frases) que use estas palabras. Puede ser sobre tu día, sobre lo que estás leyendo o una pequeña historia.</p>
    <div class="chips">${ps.map((w) => `<span class="chip quieto ${norm(E.f.texto || '').includes(norm(w).slice(0, Math.max(4, norm(w).length - 2))) ? 'usada' : ''}">${esc(w)}</span>`).join('')}</div>
    <form class="formulario" data-form="reto">
      <textarea data-f="texto" rows="8" placeholder="Empieza a escribir…">${esc(E.f.texto || '')}</textarea>
      <button class="boton" ${E.guardando ? 'disabled' : ''}>${E.guardando ? 'Corrigiendo…' : 'Enviar y corregir'}</button>
    </form>
  </div>${avisoFlotante()}`;
}

export const vistas = { reto: vistaReto };
export const entrar = { reto: () => { E.f = {}; cargarReto(); } };
export const formularios = {
  reto: async () => {
    const texto = (E.f.texto || '').trim();
    if (texto.length < 20) return aviso('Escribe un poco más.');
    const palabras = palabrasReto(), semana = lunesDe(hoyISO());
    E.guardando = true; render();
    try {
      const resultado = await ia('reto', { palabras, texto });
      const fila = { user_id: E.uid, idioma: E.idioma, semana, palabras, texto, resultado, puntuacion: Math.round(resultado.puntuacion || 0) };
      const { data, error } = await sb.from('vocab_retos').upsert(fila, { onConflict: 'user_id,idioma,semana' }).select().single();
      if (error) throw error;
      E.reto[E.idioma + semana] = data;
      await sumarXP(XP.reto + Math.round(fila.puntuacion / 2));
      if (!(E.ajustes.logros || []).includes('reto')) await guardarAjustes({ logros: [...E.ajustes.logros, 'reto'] });
      await revisarLogros();
    } catch (e) { aviso('No he podido corregirlo: ' + e.message); }
    E.guardando = false; render(); scrollTo(0, 0);
  }
};
