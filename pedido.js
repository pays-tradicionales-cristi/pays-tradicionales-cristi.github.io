(() => {
  'use strict';
  const P = window.PAYS, $ = s => document.querySelector(s);
  const ESTADOS = ['Pendiente', 'Pedido', 'Entregado', 'Cancelado'];
  let clave = sessionStorage.getItem('panel-pays') || '';
  let filas = [], actualizado = null, filtro = 'Pendiente', quien = 'todos';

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
      return { ok: true, prueba: true, filas: demo.map(f => ({ ...f })), actualizado: new Date().toISOString() };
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
    recibir(j);
    $('#acceso').hidden = true;
    $('#panel').hidden = false;
    if (j.prueba) $('#estado').textContent = 'Modo prueba: estos pedidos son de ejemplo.';
  }
  function recibir(j) {
    filas = (j.filas || []).map(f => ({ ...f, pays: (+f.queso || 0) + (+f.zarzamora || 0) + (+f.chocolate || 0) + (+f.elote || 0) }));
    filas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    actualizado = j.actualizado;
    pintar();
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
    $('#marcar-pedido').hidden = filtro !== 'Pendiente' || !v.length;
    $('#wa-micro').href = 'https://wa.me/?text=' + encodeURIComponent(textoMicro(t, n));
    const titulos = { Pendiente: 'Pedidos por pedir', Pedido: 'Ya pedidos a El Vergel', Entregado: 'Entregados', todos: 'Todos los pedidos' };
    $('#lista-tit').textContent = titulos[filtro];
    pintarLista(quien === 'todos' ? v : v.filter(f => f.vendedor === quien));
  }

  function textoMicro(t, n) {
    return [
      `Hola, buen día 😊 Este es el pedido de Pays Tradicionales Cristi para el ${textoDia(proximoDia()).toLowerCase()}:`,
      '',
      ...P.SABORES.filter(s => t[s.id]).map(s => `• ${s.nombre}: ${t[s.id]}`),
      '',
      `Total: ${plural(n, 'pay', 'pays')}`,
      '¡Gracias!'
    ].join('\n');
  }

  const telBonito = t => String(t).replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const entregaTxt = f => (P.ENTREGAS[f.entrega] || f.entrega) + (f.detalle ? ': ' + f.detalle : '');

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

  async function cambiarEstado(folios, estado, msg) {
    $('#estado').textContent = 'Guardando…';
    try { recibir(await llamar({ accion: 'estado', folios, estado })); $('#estado').textContent = msg; }
    catch (err) { if (err.message === 'clave') return salir(); $('#estado').textContent = 'No se pudo guardar. Revisa tu internet e inténtalo de nuevo.'; }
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
  $('#marcar-pedido').addEventListener('click', () => {
    const v = visibles();
    if (!v.length) return;
    if (!confirm(`¿Marcar ${plural(v.length, 'pedido', 'pedidos')} como ya pedidos a El Vergel?`)) return;
    cambiarEstado(v.map(f => f.folio), 'Pedido', 'Listo: quedaron en «Ya pedidos».');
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
    if (!v.length) { $('#estado').textContent = 'No hay pedidos para el PDF en esta pestaña.'; return; }
    const { jsPDF } = window.jspdf, fuentes = window.GuestPdfFonts;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    for (const [k, fam, est] of [['sans', 'Sans', 'normal'], ['bold', 'Sans', 'bold'], ['serif', 'Serif', 'normal']]) {
      doc.addFileToVFS(k + '.ttf', fuentes[k]); doc.addFont(k + '.ttf', fam, est);
    }
    const vino = [163, 18, 63], texto = [74, 35, 48], rosa = [253, 230, 236];
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 16, C = W / 2;
    const t = (s, x, y, size, est = 'normal', al = 'left', col = texto) => { doc.setFont('Sans', est).setFontSize(size).setTextColor(...col); doc.text(txt(s), x, y, { align: al }); };
    const tot = sumar(v), n = v.reduce((a, f) => a + f.pays, 0);
    doc.setFillColor(...vino).rect(0, 0, W, 34, 'F');
    t('Pedido de pays', C, 21, 22, 'bold', 'center', [255, 255, 255]);
    t("Para Pay's «El Vergel»", C, 40, 12, 'bold', 'center', texto);
    t('Para el ' + textoDia(proximoDia()).toLowerCase(), C, 49, 15, 'bold', 'center', vino);
    t('Hecho el ' + fmt(new Date(), { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }), C, 56, 9, 'normal', 'center');
    doc.autoTable({
      startY: 64, margin: { left: M + 20, right: M + 20 },
      head: [['Sabor', 'Cantidad']],
      body: P.SABORES.map(s => [txt(s.nombre), String(tot[s.id])]),
      foot: [['TOTAL', String(n)]],
      theme: 'plain',
      styles: { font: 'Sans', fontSize: 16, textColor: texto, cellPadding: 5, lineColor: [240, 211, 219], lineWidth: { bottom: .3 } },
      headStyles: { fillColor: vino, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 12 },
      footStyles: { fillColor: rosa, textColor: vino, fontStyle: 'bold', fontSize: 18 },
      columnStyles: { 1: { halign: 'center', fontStyle: 'bold', cellWidth: 45 } },
      didParseCell(d) { if (d.column.index === 1) d.cell.styles.halign = 'center'; }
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
    const pags = doc.getNumberOfPages();
    for (let p = 1; p <= pags; p++) {
      doc.setPage(p).setDrawColor(...vino).setLineWidth(.2).line(M, H - 12, W - M, H - 12);
      t('WhatsApp 734 158 4752', M, H - 7, 8);
      t(`Página ${p} de ${pags}`, W - M, H - 7, 8, 'normal', 'right');
    }
    const d = proximoDia();
    const nombre = `Pedido pays ${fmt(d, { day: '2-digit' })}-${fmt(d, { month: '2-digit' })}-${fmt(d, { year: 'numeric' })}.pdf`;
    const url = URL.createObjectURL(doc.output('blob'));
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    $('#estado').textContent = 'PDF descargado: ' + nombre;
  });

  /* ---------- Entrada automática si ya había clave en esta pestaña ---------- */
  if (clave) {
    inputClave.value = clave;
    llamar({ accion: 'lista' }).then(abrir).catch(() => sessionStorage.removeItem('panel-pays'));
  }
})();
