/**
 * Receptor de pedidos · Pays Tradicionales Cristi
 * Proyecto de Apps Script que escribe en la hoja indicada en ID_LIBRO.
 * - haz-pedido.html: guarda cada pedido en la pestaña "Pedidos" y devuelve su folio.
 * - pedido.html: con la clave correcta devuelve la lista, cambia el estado, edita y elimina pedidos.
 * La clave real solo vive en el proyecto de Google, nunca en este repositorio.
 */
const ID_LIBRO = '1K5Zu26aTrCq04LJGrkoI9FfYNuNMYJD9pOyn2ZP08aQ'; // hoja «Pedidos Pays Cristi»
const HOJA = 'Pedidos';
const CLAVE_PANEL = 'PON_AQUI_LA_CLAVE';
const SABORES = ['queso', 'zarzamora', 'chocolate', 'elote'];
const ENCABEZADOS = ['Folio', 'Fecha', 'Cliente de', 'Nombre', 'WhatsApp', 'Queso', 'Zarzamora', 'Chocolate', 'Elote',
  'Total pays', 'Bolsitas', 'Total $', 'Entrega', 'Detalle de entrega', 'Pago', 'Notas', 'Estado', 'Pedido a El Vergel'];
const VENDEDORES = { cristi: 'Cristi', omar: 'Omar' };
const ENTREGAS = { recoger: 'Paso a recogerlos', domicilio: 'Me los traes a mi domicilio', otra: 'Otra alternativa' };
const PAGOS = { transferencia: 'Transferencia', efectivo: 'Efectivo' };
const PAGOS_INV = invertir(PAGOS);
const ESTADOS = ['Pendiente', 'Pedido', 'Entregado', 'Cancelado'];
const COL = { estado: 17, micro: 18 };

function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return responder({ ok: false, error: 'datos' }); }
  if (['lista', 'estado', 'editar', 'eliminar'].indexOf(d.accion) >= 0) {
    if (typeof d.clave !== 'string' || d.clave !== CLAVE_PANEL || CLAVE_PANEL === 'PON_AQUI_LA_CLAVE') {
      Utilities.sleep(1500); // frena a quien intente adivinar
      return responder({ ok: false, error: 'clave' });
    }
    if (d.accion === 'lista') return lista();
    if (d.accion === 'estado') return cambiarEstado(d);
    if (d.accion === 'editar') return editar(d);
    return eliminar(d);
  }
  return nuevoPedido(d);
}

// Columnas C a P (Cliente de … Notas) a partir de lo que manda el formulario o el panel
function leerPedido(d) {
  const vendedor = VENDEDORES[d.vendedor] || 'Cristi';
  const nombre = limpiar(d.nombre, 80);
  const telefono = String(d.telefono || '').replace(/\D/g, '').slice(-10);
  const cant = SABORES.map(s => Math.max(0, Math.min(60, parseInt(d[s], 10) || 0)));
  const pays = cant.reduce((a, b) => a + b, 0);
  if (nombre.length < 2) return { error: 'Falta el nombre' };
  if (pays < 1) return { error: 'Elige al menos un pay' };
  if (!ENTREGAS[d.entrega] || !PAGOS[d.pago]) return { error: 'Faltan datos' };
  const total = Math.floor(pays / 2) * 45 + (pays % 2) * 23;
  const entrega = d.entrega === 'recoger' ? 'Paso a recogerlos con ' + vendedor : ENTREGAS[d.entrega];
  return { valores: [vendedor, nombre, telefono, ...cant, pays, Math.ceil(pays / 4), total,
    entrega, limpiar(d.detalle, 250), PAGOS[d.pago], limpiar(d.notas, 300)] };
}

// Fila (2, 3, …) del folio, o 0 si no está
function filaDe(hoja, folio) {
  const n = hoja.getLastRow() - 1;
  if (n < 1) return 0;
  const col = hoja.getRange(2, 1, n, 1).getValues();
  for (let i = 0; i < n; i++) if (String(col[i][0]) === folio) return i + 2;
  return 0;
}

function nuevoPedido(d) {
  const p = leerPedido(d);
  if (p.error) return responder({ ok: false, error: p.error });
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(20000);
    const hoja = obtenerHoja();
    // El folio sigue al mayor que exista (así no se repite aunque se eliminen pedidos)
    let mayor = 0;
    if (hoja.getLastRow() > 1) hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues()
      .forEach(r => { const m = /^P-(\d+)$/.exec(String(r[0])); if (m) mayor = Math.max(mayor, +m[1]); });
    mayor = Math.max(mayor, Number(PropertiesService.getScriptProperties().getProperty('ULTIMO_FOLIO')) || 0);
    const folio = 'P-' + ('000' + (mayor + 1)).slice(-4);
    PropertiesService.getScriptProperties().setProperty('ULTIMO_FOLIO', String(mayor + 1));
    hoja.appendRow([folio, new Date(), ...p.valores, 'Pendiente', '']);
    SpreadsheetApp.flush();
    return responder({ ok: true, folio: folio });
  } catch (err) {
    console.error(err);
    return responder({ ok: false, error: 'No se pudo guardar' });
  } finally {
    try { candado.releaseLock(); } catch (x) {}
  }
}

function lista() {
  const valores = obtenerHoja().getDataRange().getValues().slice(1);
  const filas = valores.filter(r => r[0] !== '').map(r => ({
    folio: String(r[0]),
    fecha: r[1] instanceof Date ? r[1].toISOString() : String(r[1]),
    vendedor: String(r[2]), nombre: String(r[3]), telefono: String(r[4]),
    queso: Number(r[5]) || 0, zarzamora: Number(r[6]) || 0, chocolate: Number(r[7]) || 0, elote: Number(r[8]) || 0,
    entrega: String(r[12]), detalle: String(r[13]),
    pago: PAGOS_INV[r[14]] || String(r[14]), notas: String(r[15]),
    estado: ESTADOS.indexOf(String(r[16])) >= 0 ? String(r[16]) : 'Pendiente',
    pedidoMicro: r[17] instanceof Date ? r[17].toISOString() : String(r[17] || '')
  }));
  return responder({ ok: true, filas: filas, actualizado: new Date().toISOString() });
}

function cambiarEstado(d) {
  const estado = String(d.estado);
  if (ESTADOS.indexOf(estado) < 0 || !Array.isArray(d.folios)) return responder({ ok: false, error: 'datos' });
  const folios = d.folios.map(String);
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(20000);
    const hoja = obtenerHoja();
    const n = hoja.getLastRow() - 1;
    if (n > 0) {
      const col = hoja.getRange(2, 1, n, 1).getValues();
      col.forEach((r, i) => {
        if (folios.indexOf(String(r[0])) < 0) return;
        hoja.getRange(i + 2, COL.estado).setValue(estado);
        if (estado === 'Pedido') hoja.getRange(i + 2, COL.micro).setValue(new Date());
      });
      SpreadsheetApp.flush();
    }
  } finally {
    try { candado.releaseLock(); } catch (x) {}
  }
  return lista();
}

function editar(d) {
  const p = leerPedido(d);
  if (p.error) return responder({ ok: false, error: p.error });
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(20000);
    const hoja = obtenerHoja();
    const fila = filaDe(hoja, String(d.folio || ''));
    if (!fila) return responder({ ok: false, error: 'No encontré ese pedido' });
    hoja.getRange(fila, 3, 1, p.valores.length).setValues([p.valores]);
    SpreadsheetApp.flush();
  } finally {
    try { candado.releaseLock(); } catch (x) {}
  }
  return lista();
}

function eliminar(d) {
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(20000);
    const hoja = obtenerHoja();
    const fila = filaDe(hoja, String(d.folio || ''));
    if (fila) { hoja.deleteRow(fila); SpreadsheetApp.flush(); }
  } finally {
    try { candado.releaseLock(); } catch (x) {}
  }
  return lista();
}

function doGet() {
  return responder({ ok: true, servicio: 'Pedidos Pays Tradicionales Cristi' });
}

function obtenerHoja() {
  const libro = SpreadsheetApp.openById(ID_LIBRO);
  let hoja = libro.getSheetByName(HOJA);
  if (!hoja) hoja = libro.insertSheet(HOJA);
  if (hoja.getLastRow() === 0) {
    hoja.appendRow(ENCABEZADOS);
    hoja.getRange(1, 1, 1, ENCABEZADOS.length).setFontWeight('bold').setBackground('#a3123f').setFontColor('#ffffff');
    hoja.setFrozenRows(1);
    hoja.getRange('E:E').setNumberFormat('@');
    hoja.getRange('B:B').setNumberFormat('dd/mm/yyyy hh:mm');
    hoja.getRange('R:R').setNumberFormat('dd/mm/yyyy hh:mm');
    hoja.getRange('L:L').setNumberFormat('$#,##0');
    hoja.setColumnWidth(4, 180);
    hoja.setColumnWidth(14, 260);
    hoja.setColumnWidth(16, 220);
  }
  return hoja;
}

// Texto plano, recortado y sin fórmulas (evita que algo como "=..." se ejecute en la hoja)
function limpiar(v, max) {
  let t = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

function invertir(o) { const r = {}; Object.keys(o).forEach(k => r[o[k]] = k); return r; }

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
