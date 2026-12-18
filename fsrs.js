// Repetición espaciada con FSRS (el algoritmo que usa Anki): calcula cuándo
// volver a preguntarte cada palabra para que la repases justo antes de olvidarla.
const W = [0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466];
const DECAY = -0.5, FACTOR = 19 / 81, RETENCION = 0.9, MAX_DIAS = 3650;
const DIA = 86400000;

const limitaD = (d) => Math.min(10, Math.max(1, d));
const d0 = (g) => limitaD(W[4] - (g - 3) * W[5]);
export const recuerdo = (dias, s) => Math.pow(1 + FACTOR * dias / s, DECAY);
const intervalo = (s) => Math.min(MAX_DIAS, Math.max(1, Math.round(s / FACTOR * (Math.pow(RETENCION, 1 / DECAY) - 1))));

// nota: 1 = no la sabía, 2 = me costó, 3 = bien, 4 = fácil
export function repasar(p, nota, ahora = new Date()) {
  let s, d;
  if (!p.repeticiones || p.estabilidad == null) {
    s = W[nota - 1]; d = d0(nota);
  } else {
    const dias = Math.max(0, (ahora - new Date(p.ultimo_repaso || p.creado)) / DIA);
    const r = recuerdo(dias, p.estabilidad);
    d = limitaD(W[7] * d0(3) + (1 - W[7]) * (p.dificultad - W[6] * (nota - 3)));
    if (nota === 1) {
      s = Math.min(p.estabilidad, W[11] * Math.pow(d, -W[12]) * (Math.pow(p.estabilidad + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
    } else {
      const extra = nota === 2 ? W[15] : nota === 4 ? W[16] : 1;
      s = p.estabilidad * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(p.estabilidad, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * extra);
    }
  }
  s = Math.max(0.1, s);
  // Un fallo vuelve a salir en 10 minutos; si no, el intervalo que toque
  const vence = nota === 1 ? new Date(+ahora + 10 * 60000) : new Date(+ahora + intervalo(s) * DIA);
  return {
    estabilidad: +s.toFixed(3), dificultad: +d.toFixed(3), vence: vence.toISOString(), ultimo_repaso: ahora.toISOString(),
    repeticiones: (p.repeticiones || 0) + 1, fallos: (p.fallos || 0) + (nota === 1 ? 1 : 0)
  };
}

// Días hasta la próxima vez para cada nota (para enseñarlo en los botones)
export const diasSiguiente = (p, nota) => Math.max(0, Math.round((new Date(repasar(p, nota).vence) - Date.now()) / DIA));

// Estado visible de una palabra
export const DOMINADA = 21; // días de estabilidad
export function estado(p) {
  if (!p.repeticiones) return 'nueva';
  if ((p.estabilidad || 0) >= DOMINADA) return 'dominada';
  return 'aprendiendo';
}
