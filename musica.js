/* «¡Los Pays de Cristi!»: suena con el primer toque del cliente (los celulares no dejan que suene sola) */
(() => {
  'use strict';
  const audio = document.getElementById('musica'), boton = document.getElementById('boton-musica');
  if (!audio || !boton) return;
  audio.volume = 0.55;
  let quiere = true;          // el cliente no la ha apagado
  let reanudar = false;       // sonaba antes de salir de la página

  function pintar() {
    const suena = !audio.paused;
    boton.classList.toggle('suena', suena);
    boton.setAttribute('aria-pressed', suena);
    boton.setAttribute('aria-label', suena ? 'Pausar la canción' : 'Poner la canción');
  }
  const tocar = () => audio.play().then(pintar).catch(pintar);

  /* En el celular, solo un toque completo (al soltar el dedo) o un clic da permiso para sonar.
     Se intenta en cada toque hasta que de verdad suene. */
  function primerToque(e) {
    if (!quiere || !audio.paused || (e.target.closest && e.target.closest('#boton-musica'))) return;
    audio.play().then(() => { quitar(); pintar(); }).catch(() => {});
  }
  const eventos = ['touchend', 'pointerup', 'click', 'keydown'];
  const quitar = () => eventos.forEach(ev => document.removeEventListener(ev, primerToque, true));
  eventos.forEach(ev => document.addEventListener(ev, primerToque, { capture: true, passive: true }));

  boton.addEventListener('click', () => {
    quitar();
    if (audio.paused) { quiere = true; tocar(); } else { quiere = false; audio.pause(); }
  });
  audio.addEventListener('play', pintar);
  audio.addEventListener('pause', pintar);

  /* Se pausa al ir a WhatsApp u otra app, y vuelve al regresar */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { reanudar = !audio.paused; audio.pause(); }
    else if (reanudar && quiere) tocar();
  });
  tocar(); // por si el navegador sí deja que suene sola
})();
