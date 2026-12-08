(() => {
  'use strict';
  const P = window.PAYS, $ = s => document.querySelector(s);
  const cantidades = Object.fromEntries(P.SABORES.map(s => [s.id, 0]));
  const MAX = 60;

  /* ---------- Tarjetas de sabores ---------- */
  const cont = $('#sabores');
  P.SABORES.forEach(s => {
    const el = document.createElement('div');
    el.className = 'sabor';
    el.dataset.id = s.id;
    el.innerHTML = `
      <img src="${s.img}" alt="" width="300" height="250" loading="lazy">
      <div class="sabor-info">
        <h3>${s.nombre}</h3>
        <p>${s.desc}</p>
      </div>
      <div class="contador" role="group" aria-label="Cantidad de ${s.nombre}">
        <button type="button" class="menos" aria-label="Quitar uno de ${s.nombre}">−</button>
        <output aria-live="polite">0</output>
        <button type="button" class="mas" aria-label="Agregar uno de ${s.nombre}">+</button>
      </div>`;
    el.querySelector('.menos').addEventListener('click', () => cambiar(s.id, -1));
    el.querySelector('.mas').addEventListener('click', () => cambiar(s.id, +1));
    cont.append(el);
  });

  function cambiar(id, d) {
    cantidades[id] = Math.max(0, Math.min(MAX, cantidades[id] + d));
    const el = cont.querySelector(`[data-id="${id}"]`);
    el.querySelector('output').textContent = cantidades[id];
    el.classList.toggle('activo', cantidades[id] > 0);
    if (d > 0) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    actualizar();
  }

  const totalPays = () => Object.values(cantidades).reduce((a, b) => a + b, 0);

  function actualizar() {
    const n = totalPays();
    $('#barra-total').textContent = P.dinero(P.total(n));
    $('#barra-detalle').textContent = n === 0 ? 'Elige tus pays'
      : `${n} ${n === 1 ? 'pay' : 'pays'} · ${P.bolsitas(n)} ${P.bolsitas(n) === 1 ? 'bolsita' : 'bolsitas'}`;
    $('#barra').classList.toggle('lista', n > 0);
    if (n > 0) ocultarError();
  }

  /* ---------- Opciones que muestran campos ---------- */
  const valorRadio = name => (document.querySelector(`input[name="${name}"]:checked`) || {}).value || '';
  document.querySelectorAll('input[name="entrega"]').forEach(r => r.addEventListener('change', () => {
    const v = valorRadio('entrega');
    $('#campo-direccion').hidden = v !== 'domicilio';
    $('#campo-otra').hidden = v !== 'otra';
    (v === 'domicilio' ? $('#direccion') : v === 'otra' ? $('#otra') : null)?.focus();
    ocultarError();
  }));
  document.querySelectorAll('input[name="vendedor"]').forEach(r => r.addEventListener('change', () => {
    document.querySelectorAll('.vend-nombre').forEach(e => e.textContent = P.VENDEDORES[valorRadio('vendedor')].nombre);
    ocultarError();
  }));
  document.querySelectorAll('input[name="pago"]').forEach(r => r.addEventListener('change', () => {
    $('#nota-transferencia').hidden = valorRadio('pago') !== 'transferencia';
    ocultarError();
  }));

  /* Datos guardados de pedidos anteriores en este celular */
  try {
    const g = JSON.parse(localStorage.getItem('pays-cliente') || '{}');
    if (g.nombre) $('#nombre').value = g.nombre;
    if (g.telefono) $('#telefono').value = g.telefono;
    if (g.direccion) $('#direccion').value = g.direccion;
  } catch (e) {}

  /* ---------- Validación ---------- */
  /* Si falta algo: esa sección late en rojo hasta que se completa */
  function mostrarError(msg, foco) {
    ocultarError();
    const tarjeta = foco.closest('.tarjeta');
    const aviso = document.createElement('p');
    aviso.className = 'aviso';
    aviso.setAttribute('role', 'alert');
    aviso.textContent = msg;
    tarjeta.querySelector('h2').after(aviso);
    tarjeta.classList.remove('falta'); void tarjeta.offsetWidth; tarjeta.classList.add('falta');
    tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (foco.matches('input[type=text], input[type=tel], input:not([type]), textarea')) setTimeout(() => foco.focus({ preventScroll: true }), 450);
  }
  function ocultarError() {
    document.querySelectorAll('.tarjeta.falta').forEach(t => t.classList.remove('falta'));
    document.querySelectorAll('.aviso').forEach(a => a.remove());
  }
  ['#nombre', '#telefono', '#direccion', '#otra'].forEach(s => $(s).addEventListener('input', ocultarError));

  const soloDigitos = t => t.replace(/\D/g, '').replace(/^(52|521)(?=\d{10}$)/, '');
  const telBonito = t => t.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');

  function leer() {
    const n = totalPays();
    const d = {
      nombre: $('#nombre').value.trim().replace(/\s+/g, ' '),
      telefono: soloDigitos($('#telefono').value),
      entrega: valorRadio('entrega'),
      direccion: $('#direccion').value.trim(),
      otra: $('#otra').value.trim(),
      pago: valorRadio('pago'),
      notas: $('#notas').value.trim(),
      vendedor: valorRadio('vendedor'),
      cantidades: { ...cantidades },
      pays: n
    };
    if (n === 0) return mostrarError('Elige al menos un pay', cont);
    if (!P.VENDEDORES[d.vendedor]) return mostrarError('Elige con quién haces tu pedido: Cristi u Omar.', document.querySelector('input[name="vendedor"]'));
    if (d.nombre.length < 2) return mostrarError('Escribe tu nombre para tu pedido.', $('#nombre'));
    if (d.telefono.length !== 10) return mostrarError('Escribe tu WhatsApp a 10 dígitos.', $('#telefono'));
    if (!d.entrega) return mostrarError('Elige cómo te los hacemos llegar.', document.querySelector('input[name="entrega"]'));
    if (d.entrega === 'domicilio' && d.direccion.length < 6) return mostrarError('Escribe tu dirección para llevarte los pays.', $('#direccion'));
    if (d.entrega === 'otra' && d.otra.length < 3) return mostrarError('Cuéntanos cuál alternativa prefieres.', $('#otra'));
    if (!d.pago) return mostrarError('Elige cómo vas a pagar.', document.querySelector('input[name="pago"]'));
    return d;
  }

  const primerNombre = n => n.split(' ')[0];
  const detalleEntrega = d => d.entrega === 'domicilio' ? `${P.ENTREGAS.domicilio}: ${d.direccion}`
    : d.entrega === 'otra' ? `${P.ENTREGAS.otra}: ${d.otra}` : `${P.ENTREGAS.recoger} con ${P.VENDEDORES[d.vendedor].nombre}`;

  /* ---------- Revisar y confirmar ---------- */
  const dlg = $('#confirmar');
  let datos = null;

  $('#pedido').addEventListener('submit', e => {
    e.preventDefault();
    const d = leer();
    if (!d) return;
    datos = d;
    const n = d.pays, b = P.bolsitas(n);
    $('#conf-titulo').textContent = `¡Hola, ${primerNombre(d.nombre)}! 💗`;
    $('#conf-texto').textContent = `Gracias por antojarte de nuestros pays. Revisa que todo esté bien antes de confirmar:`;
    const ul = $('#conf-lista'); ul.innerHTML = '';
    P.SABORES.filter(s => d.cantidades[s.id] > 0).forEach(s => {
      const li = document.createElement('li');
      li.innerHTML = `<img src="${s.img}" alt="" width="48" height="40"><span></span><b></b>`;
      li.querySelector('span').textContent = s.nombre;
      li.querySelector('b').textContent = '× ' + d.cantidades[s.id];
      ul.append(li);
    });
    $('#conf-bolsitas').textContent = `${n} ${n === 1 ? 'pay' : 'pays'} en ${b} ${b === 1 ? 'bolsita' : 'bolsitas'}`;
    $('#conf-total').textContent = P.dinero(P.total(n));
    const dl = $('#conf-datos'); dl.innerHTML = '';
    [['Pedido con', P.VENDEDORES[d.vendedor].nombre], ['Nombre', d.nombre], ['WhatsApp', telBonito(d.telefono)], ['Entrega', detalleEntrega(d)], ['Pago', P.PAGOS[d.pago]], ...(d.notas ? [['Notas', d.notas]] : [])]
      .forEach(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); });
    $('#conf-error').hidden = true;
    $('#si-confirmo').disabled = false;
    $('#si-confirmo').textContent = 'Sí, confirmo mi pedido';
    dlg.showModal();
    dlg.scrollTop = 0;
  });

  $('#cambiar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  $('#si-confirmo').addEventListener('click', async () => {
    const btn = $('#si-confirmo');
    btn.disabled = true; btn.textContent = 'Guardando tu pedido…';
    const envio = {
      vendedor: datos.vendedor, nombre: datos.nombre, telefono: datos.telefono,
      queso: datos.cantidades.queso, zarzamora: datos.cantidades.zarzamora,
      chocolate: datos.cantidades.chocolate, elote: datos.cantidades.elote,
      entrega: datos.entrega, detalle: datos.entrega === 'domicilio' ? datos.direccion : datos.entrega === 'otra' ? datos.otra : '',
      pago: datos.pago, notas: datos.notas
    };
    let folio = '';
    try {
      if (P.RECEPTOR) {
        const r = await fetch(P.RECEPTOR, { method: 'POST', body: JSON.stringify(envio) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || 'No se pudo guardar');
        folio = j.folio;
      } else {
        await new Promise(r => setTimeout(r, 600)); // modo prueba: no guarda nada
        folio = 'PRUEBA-' + Math.floor(100 + Math.random() * 900);
      }
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Intentar de nuevo';
      const ce = $('#conf-error');
      ce.textContent = 'No se pudo guardar tu pedido. Revisa tu internet e inténtalo de nuevo, o mándanos tu pedido por WhatsApp.';
      ce.hidden = false;
      return;
    }
    try { localStorage.setItem('pays-cliente', JSON.stringify({ nombre: datos.nombre, telefono: datos.telefono, direccion: datos.direccion })); } catch (e) {}
    dlg.close();
    mostrarGracias(folio);
  });

  function mensajeWhatsApp(folio, para) {
    const d = datos, n = d.pays;
    const lineas = P.SABORES.filter(s => d.cantidades[s.id] > 0).map(s => `• ${d.cantidades[s.id]} de ${s.nombre}`);
    return [
      `¡Hola, ${para}! 💗 Soy ${d.nombre} y te hice mi pedido de pays (folio ${folio}). Quiero:`,
      '',
      ...lineas,
      '',
      `Total: ${n} ${n === 1 ? 'pay' : 'pays'} (${P.bolsitas(n)} ${P.bolsitas(n) === 1 ? 'bolsita' : 'bolsitas'}) = ${P.dinero(P.total(n))}`,
      `Entrega: ${detalleEntrega(d)}`,
      `Pago: ${P.PAGOS[d.pago]}`,
      ...(d.notas ? [`Notas: ${d.notas}`] : []),
      '',
      '¿Me confirmas, por favor? ¡Gracias!'
    ].join('\n');
  }

  function mostrarGracias(folio) {
    const d = datos;
    $('#formulario-vista').hidden = true;
    $('#barra').hidden = true;
    $('.portada').hidden = true;
    $('#gracias-vista').hidden = false;
    $('#gracias-titulo').textContent = `¡Gracias, ${primerNombre(d.nombre)}!`;
    $('#gracias-texto').textContent = `Ya tenemos tu pedido de ${d.pays} ${d.pays === 1 ? 'pay' : 'pays'} por ${P.dinero(P.total(d.pays))}. Solo falta que nos lo mandes por WhatsApp 👇`;
    $('#folio').textContent = folio;
    const V = P.VENDEDORES[d.vendedor];
    $('#wa-1').textContent = `Enviar mi pedido a ${V.nombre}`;
    $('#wa-1').href = `https://wa.me/${V.numero}?text=${encodeURIComponent(mensajeWhatsApp(folio, V.nombre))}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  $('#otro').addEventListener('click', () => {
    P.SABORES.forEach(s => { cantidades[s.id] = 0; const el = cont.querySelector(`[data-id="${s.id}"]`); el.querySelector('output').textContent = '0'; el.classList.remove('activo'); });
    $('#notas').value = '';
    actualizar();
    $('#gracias-vista').hidden = true;
    $('#formulario-vista').hidden = false;
    $('#barra').hidden = false;
    $('.portada').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  actualizar();

  /* Contador de visitas: una visita por carga; «visitante» = primera vez en el día desde este celular */
  if (P.RECEPTOR && !/[?&]nocontar/.test(location.search)) {
    let nuevo = 1;
    try { const hoy = new Date().toDateString(); nuevo = localStorage.getItem('pays-visita') === hoy ? 0 : 1; localStorage.setItem('pays-visita', hoy); } catch (e) {}
    fetch(P.RECEPTOR, { method: 'POST', body: JSON.stringify({ accion: 'visita', nuevo }), keepalive: true }).catch(() => {});
  }
})();
