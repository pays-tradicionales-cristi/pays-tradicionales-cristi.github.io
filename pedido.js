(() => {
  'use strict';
  const P = window.PAYS, $ = s => document.querySelector(s);
  const ESTADOS = ['Pendiente', 'Pedido', 'Entregado', 'Cancelado'];
  let clave = sessionStorage.getItem('panel-pays') || '';
  let filas = [], visitas = [], compras = [], actualizado = null, filtro = 'Pendiente', quien = 'todos', periodo = 'mes', vista = 'pedidos';

  /* ---------- Modo prueba (sin receptor): datos de ejemplo ---------- */
  const hoy = Date.now(), h = n => new Date(hoy - n * 3600e3).toISOString();
  let demo = [
    { folio: 'P-0001', fecha: h(30), vendedor: 'Cristi', nombre: 'Ana López', telefono: '7341234567', queso: 2, zarzamora: 2, chocolate: 0, elote: 0, entrega: 'Me los traes a mi domicilio', detalle: 'Calle Morelos 12, Centro', pago: 'transferencia', notas: '', estado: 'Pendiente' },
    { folio: 'P-0002', fecha: h(20), vendedor: 'Omar', nombre: 'Luis Pérez', telefono: '7349876543', queso: 0, zarzamora: 1, chocolate: 2, elote: 1, entrega: 'Paso a recogerlos con Omar', detalle: '', pago: 'efectivo', notas: 'Es para un regalo', estado: 'Pendiente' },
    { folio: 'P-0003', fecha: h(6), vendedor: 'Omar', nombre: 'María Torres', telefono: '7345551234', queso: 1, zarzamora: 0, chocolate: 0, elote: 4, entrega: 'Otra alternativa', detalle: 'Nos vemos en la escuela a la 1', pago: 'efectivo', notas: '', estado: 'Pendiente' },
    { folio: 'P-0004', fecha: h(70), vendedor: 'Cristi', nombre: 'Jorge Díaz', telefono: '7341112233', queso: 4, zarzamora: 0, chocolate: 0, elote: 0, entrega: 'Paso a recogerlos con Cristi', detalle: '', pago: 'transferencia', notas: '', estado: 'Entregado' }
  ];

  async function llamar(cuerpo) {
    if (!P.RECEPTOR) {
      await new Promise(r => setTimeout(r, 300));
      if (cuerpo.accion === 'eliminar') demo = demo.filter(f => f.folio !== cuerpo.folio);
      if (cuerpo.accion === 'editar') demo = demo.map(f => f.folio !== cuerpo.folio ? f : { ...f, ...cuerpo, vendedor: P.VENDEDORES[cuerpo.vendedor].nombre, entrega: cuerpo.entrega === 'recoger' ? 'Paso a recogerlos con ' + P.VENDEDORES[cuerpo.vendedor].nombre : P.ENTREGAS[cuerpo.entrega] });
      if (cuerpo.accion === 'estado') demo.forEach(f => { if (cuerpo.folios.includes(f.folio)) { f.estado = cuerpo.estado; if (cuerpo.estado === 'Pedido') f.pedidoMicro = new Date().toISOString(); } });
      return { ok: true, prueba: true, filas: demo.map(f => ({ ...f })), visitas: [], compras: [], actualizado: new Date().toISOString() };
    }
    const r = await fetch(P.RECEPTOR, { method: 'POST', body: JSON.stringify({ ...cuerpo, clave }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'error');
    return j;
  }

  /* ---------- Acceso ---------- */
  const inputClave = $('#clave'), errorClave = $('#error-clave'), entrar = $('#entrar');
  $('#ver-clave').addEventListener('click', e => {
    const ver = inputClave.type === 'password';
    inputClave.type = ver ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-label', ver ? 'Ocultar la clave' : 'Mostrar la clave');
  });
  $('#form-clave').addEventListener('submit', async e => {
    e.preventDefault();
    errorClave.hidden = true;
    clave = inputClave.value.trim();
    if (!clave) return;
    entrar.disabled = true; entrar.textContent = 'Entrando…';
    try {
      const j = await llamar({ accion: 'lista' });
      sessionStorage.setItem('panel-pays', clave);
      abrir(j);
    } catch (err) {
      errorClave.textContent = err.message === 'clave' ? 'Esa clave no es correcta. Revísala e inténtalo de nuevo.' : 'No se pudo conectar. Revisa tu internet e inténtalo de nuevo.';
      errorClave.hidden = false;
    } finally { entrar.disabled = false; entrar.textContent = 'Entrar'; }
  });

  function abrir(j) {
    cargarImagenes();
    recibir(j);
    $('#acceso').hidden = true;
    $('#panel').hidden = false;
    if (j.prueba) $('#estado').textContent = 'Modo prueba: estos pedidos son de ejemplo.';
  }
  function recibir(j) {
    filas = (j.filas || []).map(f => ({ ...f, pays: (+f.queso || 0) + (+f.zarzamora || 0) + (+f.chocolate || 0) + (+f.elote || 0) }));
    filas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    visitas = j.visitas || [];
    compras = j.compras || [];
    actualizado = j.actualizado;
    pintar();
    if (vista === 'numeros') pintarNumeros();
  }
  function salir() {
    sessionStorage.removeItem('panel-pays'); clave = ''; filas = [];
    $('#panel').hidden = true; $('#acceso').hidden = false; inputClave.value = ''; inputClave.focus();
  }
  $('#salir').addEventListener('click', salir);
  $('#recargar').addEventListener('click', async e => {
    const b = e.currentTarget; b.classList.add('gira');
    try { recibir(await llamar({ accion: 'lista' })); $('#estado').textContent = 'Lista actualizada.'; }
    catch (err) { if (err.message === 'clave') return salir(); $('#estado').textContent = 'No se pudo actualizar. Revisa tu internet.'; }
    finally { b.classList.remove('gira'); }
  });

  /* ---------- Fechas ---------- */
  const fmt = (d, o) => new Intl.DateTimeFormat('es-MX', { timeZone: P.ZONA, ...o }).format(new Date(d));
  const fechaCorta = d => d ? fmt(d, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  function proximoDia() {
    const dias = $('#dias').value.split(',').map(Number);
    const ahora = new Date();
    for (let i = 0; i < 8; i++) {
      const d = new Date(ahora.getTime() + i * 864e5);
      const wd = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'].indexOf(fmt(d, { weekday: 'short' }).replace('.', '').toLowerCase());
      if (dias.includes(wd)) return d;
    }
    return ahora;
  }
  const textoDia = d => { const t = fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); };
  try { const g = localStorage.getItem('dias-micro'); if (g) $('#dias').value = g; } catch (e) {}
  $('#dias').addEventListener('change', () => { try { localStorage.setItem('dias-micro', $('#dias').value); } catch (e) {} pintar(); });

  /* ---------- Pintar ---------- */
  const visibles = () => filtro === 'todos' ? filas.filter(f => f.estado !== 'Cancelado') : filas.filter(f => f.estado === filtro);
  const sumar = v => Object.fromEntries(P.SABORES.map(s => [s.id, v.reduce((a, f) => a + (+f[s.id] || 0), 0)]));
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  document.querySelectorAll('.pestanas button').forEach(b => b.addEventListener('click', () => {
    filtro = b.dataset.f;
    document.querySelectorAll('.pestanas button').forEach(x => x.setAttribute('aria-selected', x === b));
    pintar();
  }));

  document.querySelectorAll('.quien button').forEach(b => b.addEventListener('click', () => {
    quien = b.dataset.q;
    document.querySelectorAll('.quien button').forEach(x => x.setAttribute('aria-pressed', x === b));
    pintar();
  }));

  function pintar() {
    $('#actualizado').textContent = actualizado ? 'Actualizado ' + fechaCorta(actualizado) : '';
    $('#proximo').textContent = textoDia(proximoDia());
    document.querySelectorAll('.pestanas button').forEach(b => {
      const f = b.dataset.f, n = f === 'todos' ? filas.filter(x => x.estado !== 'Cancelado').length : filas.filter(x => x.estado === f).length;
      b.querySelector('b').textContent = n;
    });
    const v = visibles(), t = sumar(v), n = v.reduce((a, f) => a + f.pays, 0);
    $('#totales').innerHTML = P.SABORES.map(s => `
      <div class="total-sabor${t[s.id] ? '' : ' cero'}">
        <img src="${s.img}" alt="" width="60" height="50">
        <b>${t[s.id]}</b><span>${s.corto}</span>
      </div>`).join('');
    $('#res-pays').textContent = plural(n, 'pay', 'pays');
    $('#res-bolsitas').textContent = plural(v.reduce((a, f) => a + P.bolsitas(f.pays), 0), 'bolsita', 'bolsitas');
    $('#res-dinero').textContent = P.dinero(v.reduce((a, f) => a + P.total(f.pays), 0));
    const porV = nombre => v.filter(f => f.vendedor === nombre).reduce((a, f) => a + f.pays, 0);
    $('#por-vendedor').textContent = `De Cristi: ${plural(porV('Cristi'), 'pay', 'pays')} · De Omar: ${plural(porV('Omar'), 'pay', 'pays')}`;
    $('#marcar-pedido').hidden = filtro !== 'Pendiente' || !(v.length || totalCalle());
    pintarLotes();
    pintarCuenta();
    const titulos = { Pendiente: 'Pedidos por pedir', Pedido: 'Ya pedidos a El Vergel', Entregado: 'Entregados', todos: 'Todos los pedidos' };
    $('#lista-tit').textContent = titulos[filtro];
    pintarLista(quien === 'todos' ? v : v.filter(f => f.vendedor === quien));
  }

  function textoMicro(t, n) {
    const tv = tartasValidas(), hora = horaTxt();
    return [
      `Hola, buen día 😊 Este es el pedido de Pays Tradicionales Cristi para el ${textoDia(proximoDia()).toLowerCase()}:`,
      '',
      ...P.SABORES.filter(s => t[s.id]).map(s => `• ${s.nombre}: ${t[s.id]}`),
      `Total: ${plural(n, 'pay', 'pays')}`,
      ...(tv.length ? ['', ...tv.map(x => `• ${nombreTarta(x)}: ${x.cantidad}`)] : []),
      '',
      `Pide: ${$('#pide').value}`,
      ...(hora ? [`Paso por ellos a las ${hora}`] : []),
      '¡Gracias!'
    ].join('\n');
  }

  const telBonito = t => String(t).replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const entregaTxt = f => (P.ENTREGAS[f.entrega] || f.entrega) + (f.detalle ? ': ' + f.detalle : '');

  /* ---------- Pedido a El Vergel: quién pide, a qué hora pasa y tartas ---------- */
  const NUM_PIDE = { 'Omar Carmona': '734 129 6565', Cristi: '734 158 4752' };
  const guardarLocal = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let tartas = [];
  try {
    tartas = JSON.parse(localStorage.getItem('tartas') || '[]');
    const pi = localStorage.getItem('pide'); if (pi && NUM_PIDE[pi]) $('#pide').value = pi;
    const ho = localStorage.getItem('hora'); if (ho) $('#hora').value = ho;
  } catch (e) { tartas = []; }
  $('#pide').addEventListener('change', () => { guardarLocal('pide', $('#pide').value); pintarCuenta(); });
  $('#hora').addEventListener('change', () => { guardarLocal('hora', $('#hora').value); pintarCuenta(); });
  function horaTxt() {
    const [h, m] = String($('#hora').value || '').split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return '';
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`;
  }
  const tartasValidas = () => tartas.filter(x => +x.cantidad > 0).map(x => ({ sabor: String(x.sabor || '').trim(), cantidad: +x.cantidad, costo: +x.costo || 0 }));
  const nombreTarta = x => (x.cantidad === 1 ? 'Tarta' : 'Tartas') + (x.sabor ? ' de ' + x.sabor : '');
  const guardarTartas = () => guardarLocal('tartas', JSON.stringify(tartas));
  function pintarTartas() {
    $('#tartas').innerHTML = tartas.map((x, i) => `
      <div class="tarta" data-i="${i}">
        <label><span>Sabor</span><input data-k="sabor" value="${esc(x.sabor)}" placeholder="piña" maxlength="40"></label>
        <label><span>Cuántas</span><input data-k="cantidad" type="number" inputmode="numeric" min="0" max="500" value="${esc(x.cantidad)}"></label>
        <label><span>Costo c/u</span><input data-k="costo" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(x.costo)}" placeholder="$"></label>
        <button type="button" class="quitar" aria-label="Quitar estas tartas">✕</button>
      </div>`).join('');
  }
  $('#mas-tarta').addEventListener('click', () => {
    tartas.push({ sabor: tartas.length ? '' : 'piña', cantidad: 1, costo: '' });
    guardarTartas(); pintarTartas(); pintarCuenta();
    const ult = $('#tartas .tarta:last-child input'); if (ult) ult.focus();
  });
  $('#tartas').addEventListener('input', e => {
    const fila = e.target.closest('.tarta');
    if (!fila || !e.target.dataset.k) return;
    tartas[+fila.dataset.i][e.target.dataset.k] = e.target.value;
    guardarTartas(); pintarCuenta();
  });
  $('#tartas').addEventListener('click', e => {
    const b = e.target.closest('.quitar');
    if (!b) return;
    tartas.splice(+b.closest('.tarta').dataset.i, 1);
    guardarTartas(); pintarTartas(); pintarCuenta();
  });
  function cuenta(n) {
    const tv = tartasValidas(), costoPays = n * P.COSTO_PAY;
    const costoTartas = tv.reduce((a, x) => a + x.cantidad * x.costo, 0);
    return { tv, costoPays, costoTartas, total: costoPays + costoTartas };
  }
  function pintarCuenta() {
    const { t, n } = pedidoVergel(), c = cuenta(n), partes = [];
    if (n) partes.push(`${plural(n, 'pay', 'pays')} × ${P.dinero(P.COSTO_PAY)} = ${P.dinero(c.costoPays)}`);
    c.tv.forEach(x => partes.push(`${x.cantidad} ${nombreTarta(x).toLowerCase()}` + (x.costo ? ` × ${P.dinero(x.costo)} = ${P.dinero(x.cantidad * x.costo)}` : '')));
    $('#cuenta').innerHTML = partes.length ? `<span>Cuenta para El Vergel</span>${partes.map(x => `<i>${esc(x)}</i>`).join('')}<b>Total ${P.dinero(c.total)}</b>` : '';
    $('#cuenta').hidden = !partes.length;
    $('#wa-micro').href = 'https://wa.me/?text=' + encodeURIComponent(textoMicro(t, n));
  }
  pintarTartas();

  /* ---------- Pays para vender en la calle ---------- */
  const vacio = () => Object.fromEntries(P.SABORES.map(s => [s.id, 0]));
  let calle = vacio();
  try { calle = { ...vacio(), ...JSON.parse(localStorage.getItem('calle') || '{}') }; } catch (e) {}
  const totalCalle = (o = calle) => P.SABORES.reduce((a, s) => a + (+o[s.id] || 0), 0);
  // Lo que se le encarga a El Vergel: pedidos de la pestaña + los de la calle
  function pedidoVergel() {
    const v = visibles(), tc = sumar(v), np = v.reduce((a, f) => a + f.pays, 0), nc = totalCalle();
    const t = Object.fromEntries(P.SABORES.map(s => [s.id, tc[s.id] + (+calle[s.id] || 0)]));
    return { v, t, n: np + nc, np, nc };
  }
  function pintarCalle() {
    $('#calle').innerHTML = P.SABORES.map(s => `
      <div class="ed-sabor"><img src="${s.img}" alt=""><span>${esc(s.corto)}</span>
        <button type="button" data-c="${s.id}" data-d="-1" aria-label="Uno menos de ${esc(s.corto)} para la calle">−</button>
        <b>${+calle[s.id] || 0}</b>
        <button type="button" data-c="${s.id}" data-d="1" aria-label="Uno más de ${esc(s.corto)} para la calle">+</button></div>`).join('');
    const { np, nc } = pedidoVergel();
    $('#calle-total').textContent = nc ? `Se encargan ${plural(np + nc, 'pay', 'pays')}: ${np} de pedidos + ${nc} para la calle` : '';
  }
  $('#calle').addEventListener('click', e => {
    const b = e.target.closest('button[data-c]');
    if (!b) return;
    calle[b.dataset.c] = Math.max(0, Math.min(500, (+calle[b.dataset.c] || 0) + +b.dataset.d));
    guardarLocal('calle', JSON.stringify(calle));
    pintarCalle(); pintarCuenta();
    $('#marcar-pedido').hidden = filtro !== 'Pendiente' || !(visibles().length || totalCalle());
  });

  // Ventas en la calle que falta registrar
  const lotesAbiertos = () => compras.filter(c => totalCalle(c.calle || {}) > 0 && !c.registrada && c.id);
  const sabTxt = o => P.SABORES.filter(s => +o[s.id]).map(s => `${s.corto} ${o[s.id]}`).join(' · ');
  function pintarLotes() {
    pintarCalle();
    const l = lotesAbiertos();
    $('#calle-pend').hidden = !l.length;
    $('#lotes').innerHTML = l.map(c => `
      <div class="lote"><div><b>${plural(totalCalle(c.calle), 'pay', 'pays')} · ${esc(fechaCorta(c.fecha))}</b><span>${esc(sabTxt(c.calle))}</span></div>
        <button class="mini" data-lote="${esc(c.id)}">Registrar venta</button></div>`).join('');
  }
  const dlgC = $('#dlg-calle');
  let lote = null, sob = {}, dineroEscrito = false;
  function pintarSob() {
    $('#calle-sob').innerHTML = P.SABORES.filter(s => +lote.calle[s.id]).map(s => `
      <div class="ed-sabor"><img src="${s.img}" alt=""><span>${esc(s.corto)} <small>de ${lote.calle[s.id]}</small></span>
        <button type="button" data-s="${s.id}" data-d="-1" aria-label="Sobró uno menos de ${esc(s.corto)}">−</button>
        <b>${sob[s.id]}</b>
        <button type="button" data-s="${s.id}" data-d="1" aria-label="Sobró uno más de ${esc(s.corto)}">+</button></div>`).join('');
    const enc = totalCalle(lote.calle), vend = enc - totalCalle(sob);
    $('#calle-vend').textContent = `Se vendieron ${plural(vend, 'pay', 'pays')} de ${enc}`;
    if (!dineroEscrito) $('#calle-dinero').value = P.total(vend);
    pintarGanCalle();
  }
  function pintarGanCalle() {
    const g = (+$('#calle-dinero').value || 0) - totalCalle(lote.calle) * P.COSTO_PAY;
    $('#calle-gan').textContent = `Ganancia: ${g < 0 ? '−' : ''}${P.dinero(Math.abs(g))} (dinero − ${totalCalle(lote.calle)} pays × ${P.dinero(P.COSTO_PAY)})`;
  }
  $('#lotes').addEventListener('click', e => {
    const b = e.target.closest('button[data-lote]');
    if (!b) return;
    lote = compras.find(c => c.id === b.dataset.lote);
    if (!lote) return;
    sob = vacio(); dineroEscrito = false;
    $('#calle-sub').textContent = `Encargados el ${fechaCorta(lote.fecha)}: ${sabTxt(lote.calle)}`;
    $('#calle-error').hidden = true;
    pintarSob();
    dlgC.showModal();
  });
  $('#calle-sob').addEventListener('click', e => {
    const b = e.target.closest('button[data-s]');
    if (!b) return;
    sob[b.dataset.s] = Math.max(0, Math.min(+lote.calle[b.dataset.s] || 0, sob[b.dataset.s] + +b.dataset.d));
    pintarSob();
  });
  $('#calle-dinero').addEventListener('input', () => { dineroEscrito = true; pintarGanCalle(); });
  $('#calle-cancelar').addEventListener('click', () => dlgC.close());
  $('#form-calle').addEventListener('submit', async e => {
    e.preventDefault();
    const g = $('#calle-guardar'), err = $('#calle-error');
    g.disabled = true; g.textContent = 'Guardando…'; err.hidden = true;
    try {
      recibir(await llamar({ accion: 'calle', id: lote.id, sobraron: sob, dinero: +$('#calle-dinero').value || 0 }));
      dlgC.close();
      $('#estado').textContent = 'Venta en la calle registrada.';
    } catch (x) {
      if (x.message === 'clave') { dlgC.close(); return salir(); }
      err.textContent = 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.'; err.hidden = false;
    } finally { g.disabled = false; g.textContent = 'Guardar la venta'; }
  });

  function pintarLista(v) {
    const cont = $('#lista');
    if (!v.length) { cont.innerHTML = '<p class="vacio">No hay pedidos aquí todavía.</p>'; return; }
    cont.innerHTML = v.map(f => {
      const items = P.SABORES.filter(s => +f[s.id] > 0).map(s => `<li><img src="${s.img}" alt="" width="34" height="28">${esc(s.corto)} <b>× ${+f[s.id]}</b></li>`).join('');
      const botones = {
        Pendiente: [['Entregado', '✔ Entregado'], ['Cancelado', '✕ Cancelar']],
        Pedido: [['Entregado', '✔ Entregado'], ['Pendiente', '↺ Volver a por pedir']],
        Entregado: [['Pedido', '↺ No entregado']],
        Cancelado: [['Pendiente', '↺ Recuperar']]
      }[f.estado] || [];
      const saludo = `Hola ${String(f.nombre).split(' ')[0]} 💗, te escribimos de Pays Tradicionales Cristi por tu pedido ${f.folio}.`;
      return `
      <article class="pedido estado-${esc(String(f.estado).toLowerCase())}">
        <div class="pedido-cab">
          <div><b class="p-nombre">${esc(f.nombre)}</b><span class="p-folio">${esc(f.folio)} · ${esc(fechaCorta(f.fecha))}</span><span class="p-de de-${esc(String(f.vendedor).toLowerCase())}">Cliente de ${esc(f.vendedor || 'Cristi')}</span></div>
          <span class="p-estado">${esc(f.estado)}</span>
        </div>
        <ul class="p-items">${items}</ul>
        <p class="p-total">${plural(f.pays, 'pay', 'pays')} · ${plural(P.bolsitas(f.pays), 'bolsita', 'bolsitas')} · <b>${P.dinero(P.total(f.pays))}</b> · ${esc(P.PAGOS[f.pago] || f.pago)}</p>
        <p class="p-entrega">📍 ${esc(entregaTxt(f))}</p>
        ${f.notas ? `<p class="p-notas">📝 ${esc(f.notas)}</p>` : ''}
        <div class="p-acciones">
          ${/^\d{10}$/.test(f.telefono) ? `<a class="mini wa" target="_blank" rel="noopener" href="https://wa.me/52${esc(f.telefono)}?text=${encodeURIComponent(saludo)}">WhatsApp ${esc(telBonito(f.telefono))}</a>` : ''}
          ${botones.map(([e, t]) => `<button class="mini" data-folio="${esc(f.folio)}" data-estado="${e}">${t}</button>`).join('')}
          <button class="mini" data-folio="${esc(f.folio)}" data-accion="editar">✎ Editar</button>
          <button class="mini borrar" data-folio="${esc(f.folio)}" data-accion="eliminar">🗑 Eliminar</button>
        </div>
      </article>`;
    }).join('');
  }

  async function cambiarEstado(folios, estado, msg, compra) {
    $('#estado').textContent = 'Guardando…';
    try { recibir(await llamar({ accion: 'estado', folios, estado, compra })); $('#estado').textContent = msg; return true; }
    catch (err) { if (err.message === 'clave') { salir(); return false; } $('#estado').textContent = 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.'; return false; }
  }
  $('#lista').addEventListener('click', e => {
    const a = e.target.closest('button[data-accion]');
    if (a) {
      const f = filas.find(x => x.folio === a.dataset.folio);
      if (!f) return;
      if (a.dataset.accion === 'editar') return abrirEditar(f);
      if (!confirm(`¿Eliminar por completo el pedido ${f.folio} de ${f.nombre}?

Se borra de la lista y de la hoja, y no se puede recuperar.`)) return;
      a.disabled = true;
      $('#estado').textContent = 'Eliminando…';
      llamar({ accion: 'eliminar', folio: f.folio })
        .then(j => { recibir(j); $('#estado').textContent = `Pedido ${f.folio} eliminado.`; })
        .catch(err => { if (err.message === 'clave') return salir(); a.disabled = false; $('#estado').textContent = 'No se pudo eliminar. Revisa tu internet e inténtalo de nuevo.'; });
      return;
    }
    const b = e.target.closest('button[data-estado]');
    if (!b) return;
    const estado = b.dataset.estado;
    if (estado === 'Cancelado' && !confirm('¿Cancelar este pedido?')) return;
    b.disabled = true;
    cambiarEstado([b.dataset.folio], estado, `Pedido ${b.dataset.folio}: ${estado.toLowerCase()}.`);
  });
  $('#marcar-pedido').addEventListener('click', async () => {
    const { v, t, nc } = pedidoVergel();
    if (!v.length && !nc) return;
    const tv = tartasValidas(), partes = [];
    if (v.length) partes.push(plural(v.length, 'pedido', 'pedidos'));
    if (nc) partes.push(`${nc} pays para la calle`);
    if (tv.length) partes.push(`${tv.reduce((a, x) => a + x.cantidad, 0)} de tartas`);
    if (!confirm(`¿Ya le pediste a El Vergel ${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}?`)) return;
    const compra = {
      paraDia: textoDia(proximoDia()), pide: $('#pide').value, hora: horaTxt(), cant: t,
      costoPay: P.COSTO_PAY, tartas: tv, calle: nc ? { ...calle } : null
    };
    if (await cambiarEstado(v.map(f => f.folio), 'Pedido', 'Listo: quedaron en «Ya pedidos».', compra)) {
      tartas = []; guardarTartas(); pintarTartas();
      calle = vacio(); guardarLocal('calle', '{}'); pintarCalle(); pintarCuenta();
    }
  });

  /* ---------- Editar un pedido ---------- */
  const dlg = $('#editar'), edCant = {};
  let edFolio = '';
  const marcar = (name, v) => document.querySelectorAll(`input[name="${name}"]`).forEach(i => { i.checked = i.value === v; });
  const elegido = name => (document.querySelector(`input[name="${name}"]:checked`) || {}).value || '';
  function pintarEdCant() {
    $('#ed-sabores').innerHTML = P.SABORES.map(s => `
      <div class="ed-sabor"><img src="${s.img}" alt=""><span>${esc(s.corto)}</span>
        <button type="button" data-s="${s.id}" data-d="-1" aria-label="Uno menos de ${esc(s.corto)}">−</button>
        <b>${edCant[s.id]}</b>
        <button type="button" data-s="${s.id}" data-d="1" aria-label="Uno más de ${esc(s.corto)}">+</button></div>`).join('');
    const n = P.SABORES.reduce((a, s) => a + edCant[s.id], 0);
    $('#ed-total').textContent = `${plural(n, 'pay', 'pays')} · ${plural(P.bolsitas(n), 'bolsita', 'bolsitas')} · ${P.dinero(P.total(n))}`;
  }
  $('#ed-sabores').addEventListener('click', e => {
    const b = e.target.closest('button[data-s]');
    if (!b) return;
    edCant[b.dataset.s] = Math.max(0, Math.min(60, edCant[b.dataset.s] + +b.dataset.d));
    pintarEdCant();
  });
  function abrirEditar(f) {
    edFolio = f.folio;
    $('#ed-titulo').textContent = 'Editar pedido ' + f.folio;
    P.SABORES.forEach(s => { edCant[s.id] = +f[s.id] || 0; });
    pintarEdCant();
    marcar('ed-vendedor', String(f.vendedor).toLowerCase() === 'omar' ? 'omar' : 'cristi');
    $('#ed-nombre').value = f.nombre || '';
    $('#ed-telefono').value = f.telefono || '';
    const ent = String(f.entrega || '');
    const tipo = ent.startsWith('Paso a recogerlos') ? 'recoger' : ent === P.ENTREGAS.domicilio ? 'domicilio' : 'otra';
    marcar('ed-entrega', tipo);
    $('#ed-detalle').value = tipo === 'otra' && ent !== P.ENTREGAS.otra && !f.detalle ? ent : (f.detalle || '');
    marcar('ed-pago', f.pago === 'efectivo' ? 'efectivo' : 'transferencia');
    $('#ed-notas').value = f.notas || '';
    $('#ed-error').hidden = true;
    dlg.showModal();
  }
  $('#ed-cancelar').addEventListener('click', () => dlg.close());
  $('#form-editar').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#ed-error'), g = $('#ed-guardar');
    const n = P.SABORES.reduce((a, s) => a + edCant[s.id], 0);
    const fallo = n < 1 ? 'Debe quedar al menos un pay. Si ya no quiere nada, mejor cancela o elimina el pedido.'
      : $('#ed-nombre').value.trim().length < 2 ? 'Falta el nombre.' : '';
    if (fallo) { err.textContent = fallo; err.hidden = false; return; }
    err.hidden = true; g.disabled = true; g.textContent = 'Guardando…';
    try {
      recibir(await llamar({
        accion: 'editar', folio: edFolio, vendedor: elegido('ed-vendedor'), nombre: $('#ed-nombre').value.trim(),
        telefono: $('#ed-telefono').value, ...edCant, entrega: elegido('ed-entrega'), detalle: $('#ed-detalle').value.trim(),
        pago: elegido('ed-pago'), notas: $('#ed-notas').value.trim()
      }));
      dlg.close();
      $('#estado').textContent = `Pedido ${edFolio} actualizado.`;
    } catch (x) {
      if (x.message === 'clave') { dlg.close(); return salir(); }
      err.textContent = 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.'; err.hidden = false;
    } finally { g.disabled = false; g.textContent = 'Guardar cambios'; }
  });

  /* ---------- PDF para Pay's «El Vergel» ---------- */
  const txt = v => String(v == null ? '' : v).normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^ -ɏ -⁯\n]/gu, '');
  $('#pdf').addEventListener('click', () => {
    const v = visibles();
    if (!v.length && !totalCalle()) { $('#estado').textContent = 'No hay pedidos para el PDF en esta pestaña.'; return; }
    const { jsPDF } = window.jspdf, fuentes = window.GuestPdfFonts;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    for (const [k, fam, est] of [['sans', 'Sans', 'normal'], ['bold', 'Sans', 'bold'], ['serif', 'Serif', 'normal']]) {
      doc.addFileToVFS(k + '.ttf', fuentes[k]); doc.addFont(k + '.ttf', fam, est);
    }
    const vino = [163, 18, 63], texto = [74, 35, 48], rosa = [253, 230, 236];
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 16, C = W / 2;
    const t = (s, x, y, size, est = 'normal', al = 'left', col = texto) => { doc.setFont('Sans', est).setFontSize(size).setTextColor(...col); doc.text(txt(s), x, y, { align: al }); };
    const { t: tot, n } = pedidoVergel(), c = cuenta(n), pide = $('#pide').value, hora = horaTxt();
    const ancho = W - 2 * (M + 14), X = M + 14;
    doc.setFillColor(...vino).rect(0, 0, W, 34, 'F');
    t('Pedido de pays', C, 21, 22, 'bold', 'center', [255, 255, 255]);
    t("Para Pay's «El Vergel»", C, 40, 12, 'bold', 'center', texto);
    t('Para el ' + textoDia(proximoDia()).toLowerCase(), C, 49, 15, 'bold', 'center', vino);
    t('Hecho el ' + fmt(new Date(), { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }), C, 56, 9, 'normal', 'center');
    // Quién pide y a qué hora pasa
    doc.setFillColor(...rosa).roundedRect(X, 61, ancho, 19, 4, 4, 'F');
    const mitad = X + ancho / 2;
    doc.setDrawColor(240, 190, 205).setLineWidth(.3).line(mitad, 64, mitad, 77);
    t('PIDE', X + ancho / 4, 67, 8, 'bold', 'center', vino);
    t(pide, X + ancho / 4, 75, 13, 'bold', 'center');
    t('PASA POR ELLOS A LAS', mitad + ancho / 4, 67, 8, 'bold', 'center', vino);
    t(hora || '—', mitad + ancho / 4, 75, 13, 'bold', 'center');
    const tabla = (op) => doc.autoTable({
      margin: { left: X, right: X, top: 18, bottom: 20 }, theme: 'plain', rowPageBreak: 'avoid',
      styles: { font: 'Sans', fontSize: 13, textColor: texto, cellPadding: 3, lineColor: [240, 211, 219], lineWidth: { bottom: .3 }, valign: 'middle' },
      headStyles: { fillColor: vino, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 11 },
      footStyles: { fillColor: rosa, textColor: vino, fontStyle: 'bold', fontSize: 16 },
      ...op
    });
    tabla({
      startY: 87,
      head: [['', 'Pays', 'Cantidad']],
      body: P.SABORES.map(s => ['', txt(s.nombre), String(tot[s.id])]),
      foot: [['', 'Total de pays', String(n)]],
      columnStyles: { 0: { cellWidth: 18 }, 2: { halign: 'center', fontStyle: 'bold', cellWidth: 38 } },
      bodyStyles: { minCellHeight: 12 },
      didParseCell(d) { if (d.column.index === 2) d.cell.styles.halign = 'center'; },
      didDrawCell(d) {
        const im = d.section === 'body' && d.column.index === 0 && imgs[P.SABORES[d.row.index].id];
        if (!im) return;
        const h = d.cell.height - 3, w = Math.min(d.cell.width - 3, h * im.r), hh = w / im.r;
        doc.addImage(im.url, 'JPEG', d.cell.x + (d.cell.width - w) / 2, d.cell.y + (d.cell.height - hh) / 2, w, hh);
      }
    });
    if (c.tv.length) tabla({
      startY: doc.lastAutoTable.finalY + 5,
      head: [['Tartas', 'Cantidad']],
      body: c.tv.map(x => [txt(nombreTarta(x)), String(x.cantidad)]),
      columnStyles: { 1: { halign: 'center', fontStyle: 'bold', cellWidth: 38 } },
      didParseCell(d) { if (d.column.index === 1) d.cell.styles.halign = 'center'; }
    });
    tabla({
      startY: doc.lastAutoTable.finalY + 5,
      head: [['Cuenta', '']],
      body: [
        ...(n ? [[`${plural(n, 'pay', 'pays')} × ${P.dinero(P.COSTO_PAY)}`, P.dinero(c.costoPays)]] : []),
        ...c.tv.map(x => [txt(`${x.cantidad} ${nombreTarta(x).toLowerCase()}`) + (x.costo ? ` × ${P.dinero(x.costo)}` : ''), x.costo ? P.dinero(x.cantidad * x.costo) : 'Por definir'])
      ],
      foot: [['Total a pagar', P.dinero(c.total)]],
      styles: { font: 'Sans', fontSize: 11.5, textColor: texto, cellPadding: 2.6, lineColor: [240, 211, 219], lineWidth: { bottom: .3 } },
      columnStyles: { 1: { halign: 'right', cellWidth: 45 } },
      didParseCell(d) { if (d.column.index === 1) d.cell.styles.halign = 'right'; }
    });
    if ($('#pdf-detalle').checked) {
      t('Detalle por cliente', M, doc.lastAutoTable.finalY + 16, 13, 'bold', 'left', vino);
      doc.autoTable({
        startY: doc.lastAutoTable.finalY + 20, margin: { left: M, right: M, top: 18, bottom: 18 },
        head: [['Folio', 'De', 'Cliente', ...P.SABORES.map(s => s.corto), 'Total']],
        body: v.map(f => [txt(f.folio), txt(f.vendedor), txt(f.nombre), ...P.SABORES.map(s => String(+f[s.id] || '-')), String(f.pays)]),
        theme: 'plain', rowPageBreak: 'avoid',
        styles: { font: 'Sans', fontSize: 9.5, textColor: texto, cellPadding: 2.4, lineColor: [240, 211, 219], lineWidth: { bottom: .2 } },
        headStyles: { fillColor: vino, textColor: [255, 255, 255], fontStyle: 'bold' },
        didParseCell(d) { if (d.column.index >= 3) d.cell.styles.halign = 'center'; }
      });
    }
    // Cierre: ¡gracias! con los cuatro sabores
    let y = doc.lastAutoTable.finalY + 12;
    if (y > H - 40) { doc.addPage(); y = 30; }
    t('¡Muchas gracias!', C, y + 4, 15, 'bold', 'center', vino);
    const lista = P.SABORES.map(s => imgs[s.id]).filter(Boolean), alto = 13;
    let xi = C - lista.reduce((a, im) => a + alto * im.r + 4, -4) / 2;
    lista.forEach(im => { doc.addImage(im.url, 'JPEG', xi, y + 9, alto * im.r, alto); xi += alto * im.r + 4; });
    const pags = doc.getNumberOfPages();
    for (let p = 1; p <= pags; p++) {
      doc.setPage(p).setDrawColor(...vino).setLineWidth(.2).line(M, H - 12, W - M, H - 12);
      t(`${pide} · WhatsApp ${NUM_PIDE[pide] || ''}`, M, H - 7, 8);
      t(`Página ${p} de ${pags}`, W - M, H - 7, 8, 'normal', 'right');
    }
    const d = proximoDia();
    const nombre = `Pedido pays ${fmt(d, { day: '2-digit' })}-${fmt(d, { month: '2-digit' })}-${fmt(d, { year: 'numeric' })}.pdf`;
    const url = URL.createObjectURL(doc.output('blob'));
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    $('#estado').textContent = 'PDF descargado: ' + nombre;
  });

  /* ---------- Fotos de los sabores para el PDF ---------- */
  const imgs = {};
  function cargarImagenes() {
    P.SABORES.forEach(s => {
      if (imgs[s.id]) return;
      const im = new Image();
      im.onload = () => {
        // Chica y en JPEG con fondo blanco: el PDF pesa poco y se manda rápido por WhatsApp
        const cv = document.createElement('canvas'), k = Math.min(1, 220 / im.naturalWidth);
        cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
        const g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
        try { imgs[s.id] = { url: cv.toDataURL('image/jpeg', .88), r: cv.width / cv.height }; } catch (e) {}
      };
      im.src = s.img;
    });
  }

  /* ---------- Pedidos / Ganancias ---------- */
  document.querySelectorAll('.vistas button').forEach(b => b.addEventListener('click', () => {
    vista = b.dataset.v;
    document.querySelectorAll('.vistas button').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#vista-pedidos').hidden = vista !== 'pedidos';
    $('#vista-numeros').hidden = vista !== 'numeros';
    if (vista === 'numeros') pintarNumeros();
    window.scrollTo({ top: 0 });
  }));
  document.querySelectorAll('.periodo button').forEach(b => b.addEventListener('click', () => {
    periodo = b.dataset.p;
    document.querySelectorAll('.periodo button').forEach(x => x.setAttribute('aria-pressed', x === b));
    pintarNumeros();
  }));

  /* ---------- Ganancias y estadísticas ---------- */
  const DIAS_SEM = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  function claves(fecha) {
    const d = new Date(fecha);
    if (isNaN(d)) return null;
    const o = {};
    new Intl.DateTimeFormat('en-CA', { timeZone: P.ZONA, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' })
      .formatToParts(d).forEach(x => { o[x.type] = x.value; });
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(o.weekday);
    const lunes = new Date(Date.UTC(+o.year, +o.month - 1, +o.day - wd));
    return { dia: `${o.year}-${o.month}-${o.day}`, semana: lunes.toISOString().slice(0, 10), mes: `${o.year}-${o.month}`, wd };
  }
  const costoDe = f => f.pays * P.COSTO_PAY;
  function resumen(v) {
    const ventas = v.reduce((a, f) => a + P.total(f.pays), 0), costo = v.reduce((a, f) => a + costoDe(f), 0);
    return { pedidos: v.length, pays: v.reduce((a, f) => a + f.pays, 0), ventas, costo, ganancia: ventas - costo };
  }
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const diaCorto = k => { const [y, m, d] = k.split('-').map(Number); return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(Date.UTC(y, m - 1, d))).replace('.', ''); };
  const mesLargo = k => { const [y, m] = k.split('-').map(Number); const t = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, 15))); return t.charAt(0).toUpperCase() + t.slice(1); };
  const ind = (valor, etiqueta) => `<div class="ind"><b>${valor}</b><span>${etiqueta}</span></div>`;

  function pintarNumeros() {
    $('#costo-pay').textContent = P.COSTO_PAY;
    const hoy = claves(new Date());
    const validos = filas.filter(f => f.estado !== 'Cancelado').map(f => ({ ...f, k: claves(f.fecha) })).filter(f => f.k);
    const deSemana = validos.filter(f => f.k.semana === hoy.semana), deMes = validos.filter(f => f.k.mes === hoy.mes);
    // Venta en la calle ya registrada (cuenta en la fecha en que se encargó)
    const lotes = compras.filter(c => c.registrada && totalCalle(c.calle || {}) > 0).map(c => {
      const enc = totalCalle(c.calle), vend = enc - totalCalle(c.sobraron || {});
      const porSabor = Object.fromEntries(P.SABORES.map(s => [s.id, (+c.calle[s.id] || 0) - (+(c.sobraron || {})[s.id] || 0)]));
      return { ...c, k: claves(c.fecha), enc, vend, porSabor, costo: enc * P.COSTO_PAY, ganancia: c.dinero - enc * P.COSTO_PAY };
    }).filter(c => c.k);
    const rc = l => ({ lotes: l.length, enc: l.reduce((a, c) => a + c.enc, 0), pays: l.reduce((a, c) => a + c.vend, 0),
      ventas: l.reduce((a, c) => a + c.dinero, 0), costo: l.reduce((a, c) => a + c.costo, 0), ganancia: l.reduce((a, c) => a + c.ganancia, 0) });
    const junto = (v, l) => { const r = resumen(v), c = rc(l); return { r, c, pays: r.pays + c.pays, ventas: r.ventas + c.ventas, costo: r.costo + c.costo, ganancia: r.ganancia + c.ganancia }; };
    const lSem = lotes.filter(c => c.k.semana === hoy.semana), lMes = lotes.filter(c => c.k.mes === hoy.mes);

    // Tarjetas: semana, mes y desde el inicio
    $('#tiles').innerHTML = [['Esta semana', deSemana, lSem], ['Este mes', deMes, lMes], ['Desde el inicio', validos, lotes]].map(([tit, v, l]) => {
      const j = junto(v, l);
      return `<div class="tile"><span class="tile-tit">${tit}</span><b>${P.dinero(j.ganancia)}</b><span class="tile-sub">de ganancia</span>
        ${j.c.lotes ? `<small>Pedidos ${P.dinero(j.r.ganancia)} · Calle ${P.dinero(j.c.ganancia)}</small>` : ''}
        <p>Ventas ${P.dinero(j.ventas)} · Costo ${P.dinero(j.costo)}<br>${plural(j.pays, 'pay vendido', 'pays vendidos')} · ${plural(j.r.pedidos, 'pedido', 'pedidos')}</p></div>`;
    }).join('');

    // Ganancia por semana: últimas 8
    const lunesHoy = new Date(hoy.semana + 'T00:00:00Z');
    const semanas = Array.from({ length: 8 }, (_, i) => new Date(lunesHoy.getTime() - (7 - i) * 7 * 864e5).toISOString().slice(0, 10))
      .map(k => ({ k, r: junto(validos.filter(f => f.k.semana === k), lotes.filter(c => c.k.semana === k)) }));
    const maxS = Math.max(1, ...semanas.map(x => x.r.ganancia));
    $('#semanas').innerHTML = semanas.map((x, i) => `
      <div class="col${i === 7 ? ' actual' : ''}" tabindex="0" title="Semana del ${diaCorto(x.k)}: ${P.dinero(x.r.ganancia)} de ganancia, ${plural(x.r.pays, 'pay', 'pays')}, ventas ${P.dinero(x.r.ventas)}">
        <span class="v">${x.r.ganancia ? P.dinero(x.r.ganancia) : ''}</span>
        <div class="b" style="height:${x.r.ganancia ? Math.max(3, x.r.ganancia / maxS * 100) : 0}%"></div>
        <span class="e">${i === 7 ? 'Esta' : diaCorto(x.k)}</span>
      </div>`).join('');

    // Mes por mes
    const meses = [...new Set([...validos, ...lotes].map(f => f.k.mes))].sort().reverse();
    $('#meses').innerHTML = `<thead><tr><th>Mes</th><th>Pedidos</th><th>Pays</th><th>Ventas</th><th>Costo</th><th>Ganancia</th></tr></thead><tbody>` +
      (meses.length ? meses.map(m => { const r = { ...junto(validos.filter(f => f.k.mes === m), lotes.filter(c => c.k.mes === m)) }; r.pedidos = r.r.pedidos; return `<tr><td>${mesLargo(m)}</td><td>${r.pedidos}</td><td>${r.pays}</td><td>${P.dinero(r.ventas)}</td><td>${P.dinero(r.costo)}</td><td><b>${P.dinero(r.ganancia)}</b></td></tr>`; }).join('')
        : '<tr><td colspan="6">Todavía no hay ventas.</td></tr>') + '</tbody>';

    // Lo que sigue, según el periodo elegido
    const v = periodo === 'semana' ? deSemana : periodo === 'mes' ? deMes : validos, r = resumen(v);
    const lp = periodo === 'semana' ? lSem : periodo === 'mes' ? lMes : lotes, cp = rc(lp);
    // Sabores: pedidos + lo vendido en la calle
    const tot = sumar(v);
    lp.forEach(c => P.SABORES.forEach(s => { tot[s.id] += c.porSabor[s.id]; }));
    const totPays = r.pays + cp.pays, orden = [...P.SABORES].sort((a, b) => tot[b.id] - tot[a.id]), maxR = Math.max(1, ...orden.map(s => tot[s.id]));
    $('#ranking').innerHTML = totPays ? orden.map((s, i) => `
      <div class="rk" title="${esc(s.nombre)}: ${tot[s.id]} de ${totPays} pays vendidos">
        <img src="${s.img}" alt="" width="46" height="38">
        <div class="rk-cuerpo"><span class="rk-nom">${i === 0 && tot[s.id] ? '👑 ' : ''}${esc(s.nombre)}</span>
          <div class="rk-pista"><div class="rk-barra" style="width:${tot[s.id] / maxR * 100}%"></div></div></div>
        <span class="rk-num"><b>${tot[s.id]}</b> ${pct(tot[s.id], totPays)}</span>
      </div>`).join('') : '<p class="vacio">No hay ventas en este periodo.</p>';

    $('#vendedores').innerHTML = ['Cristi', 'Omar'].map(nom => {
      const x = resumen(v.filter(f => f.vendedor === nom));
      return `<div class="vend vend-${nom.toLowerCase()}"><span class="tile-tit">Clientes de ${nom}</span><b>${P.dinero(x.ganancia)}</b><span class="tile-sub">de ganancia</span>
        <p>${plural(x.pedidos, 'pedido', 'pedidos')} · ${plural(x.pays, 'pay', 'pays')}<br>Ventas ${P.dinero(x.ventas)} · ${pct(x.pays, r.pays)} de los pays</p></div>`;
    }).join('');

    const idCliente = f => /^\d{10}$/.test(f.telefono) ? f.telefono : String(f.nombre).trim().toLowerCase();
    const clientes = {};
    v.forEach(f => { const c = clientes[idCliente(f)] ||= { nombre: f.nombre, pedidos: 0, pays: 0, ventas: 0 }; c.pedidos++; c.pays += f.pays; c.ventas += P.total(f.pays); });
    const lista = Object.values(clientes), repiten = lista.filter(c => c.pedidos > 1).length;
    const porDia = Array(7).fill(0); v.forEach(f => { porDia[f.k.wd] += f.pays; });
    const mejorDia = porDia.some(Boolean) ? DIAS_SEM[porDia.indexOf(Math.max(...porDia))] : '—';
    const transf = v.filter(f => f.pago === 'transferencia').length, domi = v.filter(f => String(f.entrega).startsWith('Me los traes')).length;
    const enPeriodo = f => { const k = claves(f.fecha); return k && (periodo === 'todo' || (periodo === 'mes' ? k.mes === hoy.mes : k.semana === hoy.semana)); };
    const cancelados = filas.filter(f => f.estado === 'Cancelado' && enPeriodo(f)).length;
    const porEntregar = v.filter(f => f.estado !== 'Entregado');
    $('#indicadores').innerHTML = [
      ind(r.pedidos ? P.dinero(Math.round(r.ventas / r.pedidos)) : '—', 'Ticket promedio (lo que gasta cada cliente)'),
      ind(r.pedidos ? P.dinero(Math.round(r.ganancia / r.pedidos)) : '—', 'Ganancia promedio por pedido'),
      ind(r.pedidos ? (r.pays / r.pedidos).toFixed(1) : '—', 'Pays por pedido'),
      ind(r.pays ? P.dinero(+(r.ganancia / r.pays).toFixed(2)) : '—', 'Ganancia por pay'),
      ind(lista.length, 'Clientes distintos'),
      ind(`${repiten} <small>(${pct(repiten, lista.length)})</small>`, 'Clientes que repitieron'),
      ind(mejorDia, 'Día que más pays se piden'),
      ind(r.pedidos ? `${pct(transf, r.pedidos)} / ${pct(r.pedidos - transf, r.pedidos)}` : '—', 'Transferencia / efectivo'),
      ind(pct(domi, r.pedidos), 'Pedidos a domicilio'),
      ind(`${porEntregar.length} <small>${P.dinero(resumen(porEntregar).ventas)}</small>`, 'Por entregar (y cobrar)'),
      ind(cancelados, 'Pedidos cancelados')
    ].join('');

    const top = lista.sort((a, b) => b.pays - a.pays || b.ventas - a.ventas).slice(0, 5);
    $('#clientes').innerHTML = top.length ? top.map(c => `<li><span>${esc(c.nombre)}</span><span>${plural(c.pedidos, 'pedido', 'pedidos')} · ${plural(c.pays, 'pay', 'pays')} · <b>${P.dinero(c.ventas)}</b></span></li>`).join('') : '<li class="vacio">Todavía no hay clientes en este periodo.</li>';

    // Venta en la calle, en el periodo elegido
    const nomPer = { semana: 'esta semana', mes: 'este mes', todo: 'desde el inicio' }[periodo];
    const abiertos = lotesAbiertos();
    $('#calle-per').textContent = `Lo vendido ${nomPer} (cambia el periodo arriba, en «¿Qué se vende más?»).` + (abiertos.length ? ` Faltan por registrar ${plural(abiertos.length, 'encargo', 'encargos')}: hazlo en la pestaña Pedidos.` : '');
    $('#calle-num').innerHTML = [
      ind(P.dinero(cp.ganancia), 'Ganancia en la calle'),
      ind(P.dinero(cp.ventas), 'Dinero juntado'),
      ind(`${cp.pays} <small>de ${cp.enc}</small>`, 'Pays vendidos'),
      ind(`${cp.enc - cp.pays} <small>(${pct(cp.enc - cp.pays, cp.enc)})</small>`, 'Pays que sobraron'),
      ind(cp.pays ? P.dinero(+(cp.ventas / cp.pays).toFixed(2)) : '—', 'Precio promedio por pay')
    ].join('');
    $('#calle-lista').innerHTML = lp.slice(-5).reverse().map(c => `<li><span>${esc(fechaCorta(c.fecha))} · ${c.vend} de ${c.enc} vendidos</span><span>Juntaron ${P.dinero(c.dinero)} · <b>${c.ganancia < 0 ? '−' : ''}${P.dinero(Math.abs(c.ganancia))}</b></span></li>`).join('');

    // Visitas
    const vk = visitas.map(x => ({ ...x, k: claves(x.dia + 'T12:00:00') })).filter(x => x.k);
    const sv = arr => arr.reduce((a, x) => ({ visitas: a.visitas + x.visitas, personas: a.personas + x.visitantes }), { visitas: 0, personas: 0 });
    const vHoy = sv(vk.filter(x => x.k.dia === hoy.dia)), vSem = sv(vk.filter(x => x.k.semana === hoy.semana)), vMes = sv(vk.filter(x => x.k.mes === hoy.mes)), vTot = sv(vk);
    const conv = vMes.personas ? pct(deMes.length, vMes.personas) : '—';
    $('#visitas').innerHTML = [
      ind(vHoy.visitas, `Hoy · ${plural(vHoy.personas, 'persona', 'personas')}`),
      ind(vSem.visitas, `Esta semana · ${plural(vSem.personas, 'persona', 'personas')}`),
      ind(vMes.visitas, `Este mes · ${plural(vMes.personas, 'persona', 'personas')}`),
      ind(vTot.visitas, `Desde que se cuentan${vk.length ? ' (' + diaCorto(vk[0].dia) + ')' : ''}`),
      ind(conv, 'De cada 100 personas que entran este mes, cuántas piden')
    ].join('');

    // Compras a El Vergel
    const ck = compras.map(x => ({ ...x, k: claves(x.fecha) })).filter(x => x.k);
    const cMes = ck.filter(x => x.k.mes === hoy.mes), suma = (arr, k) => arr.reduce((a, x) => a + x[k], 0);
    $('#compras').innerHTML = `<div class="indicadores">
        ${ind(P.dinero(suma(cMes, 'total')), `Gastado este mes · ${plural(cMes.length, 'pedido', 'pedidos')}`)}
        ${ind(suma(cMes, 'pays'), 'Pays comprados este mes')}
        ${ind(suma(cMes, 'cantTartas'), `Tartas este mes · ${P.dinero(suma(cMes, 'costoTartas'))}`)}
        ${ind(P.dinero(suma(ck, 'total')), 'Gastado desde el inicio')}
      </div>` + (ck.length ? `<ul class="compras">${ck.slice(-5).reverse().map(x => `<li><span>${esc(fechaCorta(x.fecha))} · ${esc(x.pide)}${x.hora ? ' · ' + esc(x.hora) : ''}</span><span>${plural(x.pays, 'pay', 'pays')}${x.cantTartas ? ' · ' + esc(x.tartas) : ''} · <b>${P.dinero(x.total)}</b></span></li>`).join('')}</ul>`
        : '<p class="ayuda">Se registran solas cuando tocas «Ya le hice este pedido a El Vergel».</p>');
  }

  /* ---------- Entrada automática si ya había clave en esta pestaña ---------- */
  if (clave) {
    inputClave.value = clave;
    llamar({ accion: 'lista' }).then(abrir).catch(() => sessionStorage.removeItem('panel-pays'));
  }
})();
