/* Las canciones de Cristi: una nota por canción. Suenan en orden (al acabar una sigue la otra)
   y el cliente puede elegir cuál escuchar. Empieza con el primer toque (los celulares no dejan que suene sola). */
(() => {
  'use strict';
  const audio = document.getElementById('musica');
  const botones = [...document.querySelectorAll('.boton-musica[data-src]')];
  if (!audio || !botones.length) return;
  audio.volume = 0.55;
  let actual = 0;             // la canción que toca (o tocaría)
  let quiere = true;          // el cliente no la ha apagado
  let reanudar = false;       // sonaba antes de salir de la página
  let mostrarTimer;

  function cargar(i) {
    actual = (i + botones.length) % botones.length;
    audio.src = botones[actual].dataset.src;
  }

  function pintar() {
    const suena = !audio.paused;
    botones.forEach((b, i) => {
      const esta = suena && i === actual;
      b.classList.toggle('suena', esta);
      b.setAttribute('aria-pressed', esta);
      b.setAttribute('aria-label', (esta ? 'Pausar «' : 'Poner «') + b.dataset.nombre + '»');
    });
  }

  /* El nombre de la canción se asoma un momento al empezar (en el celular no hay «pasar encima») */
  function anunciar() {
    clearTimeout(mostrarTimer);
    botones.forEach((b, i) => b.classList.toggle('muestra', i === actual));
    mostrarTimer = setTimeout(() => botones.forEach(b => b.classList.remove('muestra')), 2600);
  }

  const tocar = () => audio.play().then(pintar).catch(pintar);

  /* En el celular, solo un toque completo (al soltar el dedo) o un clic da permiso para sonar.
     Se intenta en cada toque hasta que de verdad suene. */
  function primerToque(e) {
    if (!quiere || !audio.paused || (e.target.closest && e.target.closest('.boton-musica'))) return;
    audio.play().then(() => { quitar(); pintar(); }).catch(() => {});
  }
  const eventos = ['touchend', 'pointerup', 'click', 'keydown'];
  const quitar = () => eventos.forEach(ev => document.removeEventListener(ev, primerToque, true));
  eventos.forEach(ev => document.addEventListener(ev, primerToque, { capture: true, passive: true }));

  botones.forEach((b, i) => b.addEventListener('click', () => {
    quitar();
    if (i !== actual) { quiere = true; cargar(i); tocar(); }          // cambia de canción
    else if (audio.paused) { quiere = true; tocar(); }                // la misma: play
    else { quiere = false; audio.pause(); }                           // la misma: pausa
  }));

  audio.addEventListener('play', () => { pintar(); anunciar(); });
  audio.addEventListener('pause', pintar);
  audio.addEventListener('ended', () => { cargar(actual + 1); tocar(); }); // sigue la otra

  /* Se pausa al ir a WhatsApp u otra app, y vuelve al regresar */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { reanudar = !audio.paused; audio.pause(); }
    else if (reanudar && quiere) tocar();
  });

  cargar(0);
  tocar(); // por si el navegador sí deja que suene sola
})();
