/**
 * Receptor de pedidos · Pays Tradicionales Cristi
 * Se pega en Extensiones → Apps Script de la hoja de Google de los pedidos.
 * - haz-pedido.html: guarda cada pedido en la pestaña "Pedidos" y devuelve su folio.
 * - pedido.html: con la clave correcta devuelve la lista y cambia el estado de los pedidos.
 * La clave real solo vive en el proyecto de Google, nunca en este repositorio.
 */
const HOJA = 'Pedidos';
const CLAVE_PANEL = 'PON_AQUI_LA_CLAVE';
const SABORES = ['queso', 'zarzamora', 'chocolate', 'elote'];
const ENCABEZADOS = ['Folio', 'Fecha', 'Nombre', 'WhatsApp', 'Queso', 'Zarzamora', 'Chocolate', 'Elote',
  'Total pays', 'Bolsitas', 'Total $', 'Entrega', 'Detalle de entrega', 'Pago', 'Notas', 'Estado', 'Pedido a micro empresa'];
const ENTREGAS = { omar: 'Paso a recogerlos con Omar', domicilio: 'Me los traes a mi domicilio', otra: 'Otra alternativa' };
const ENTREGAS_INV = invertir(ENTREGAS);
const PAGOS = { transferencia: 'Transferencia', efectivo: 'Efectivo' };
const PAGOS_INV = invertir(PAGOS);
const ESTADOS = ['Pendiente', 'Pedido', 'Entregado', 'Cancelado'];
const COL = { estado: 16, micro: 17 };

function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return responder({ ok: false, error: 'datos' }); }
  if (d.accion === 'lista' || d.accion === 'estado') {
    if (typeof d.clave !== 'string' || d.clave !== CLAVE_PANEL || CLAVE_PANEL === 'PON_AQUI_LA_CLAVE') {
      Utilities.sleep(1500); // frena a quien intente adivinar
      return responder({ ok: false, error: 'clave' });
    }
    return d.accion === 'lista' ? lista() : cambiarEstado(d);
  }
  return nuevoPedido(d);
}

function nuevoPedido(d) {
  const nombre = limpiar(d.nombre, 80);
  const telefono = String(d.telefono || '').replace(/\D/g, '').slice(-10);
  const cant = SABORES.map(s => Math.max(0, Math.min(60, parseInt(d[s], 10) || 0)));
  const pays = cant.reduce((a, b) => a + b, 0);
  if (nombre.length < 2) return responder({ ok: false, error: 'Falta el nombre' });
  if (telefono.length !== 10) return responder({ ok: false, error: 'Falta el WhatsApp' });
  if (pays < 1) return responder({ ok: false, error: 'Elige al menos un pay' });
  if (!ENTREGAS[d.entrega] || !PAGOS[d.pago]) return responder({ ok: false, error: 'Faltan datos' });
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(20000);
    const hoja = obtenerHoja();
    const folio = 'P-' + ('000' + hoja.getLastRow()).slice(-4); // fila 1 = encabezados
    const total = Math.floor(pays / 2) * 45 + (pays % 2) * 23;
    hoja.appendRow([folio, new Date(), nombre, telefono, ...cant, pays, Math.ceil(pays / 4), total,
      ENTREGAS[d.entrega], limpiar(d.detalle, 250), PAGOS[d.pago], limpiar(d.notas, 300), 'Pendiente', '']);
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
    nombre: String(r[2]), telefono: String(r[3]),
    queso: Number(r[4]) || 0, zarzamora: Number(r[5]) || 0, chocolate: Number(r[6]) || 0, elote: Number(r[7]) || 0,
    entrega: ENTREGAS_INV[r[11]] || String(r[11]), detalle: String(r[12]),
    pago: PAGOS_INV[r[13]] || String(r[13]), notas: String(r[14]),
    estado: ESTADOS.indexOf(String(r[15])) >= 0 ? String(r[15]) : 'Pendiente',
    pedidoMicro: r[16] instanceof Date ? r[16].toISOString() : String(r[16] || '')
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

function doGet() {
  return responder({ ok: true, servicio: 'Pedidos Pays Tradicionales Cristi' });
}

function obtenerHoja() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(HOJA);
  if (!hoja) hoja = libro.insertSheet(HOJA);
  if (hoja.getLastRow() === 0) {
    hoja.appendRow(ENCABEZADOS);
    hoja.getRange(1, 1, 1, ENCABEZADOS.length).setFontWeight('bold').setBackground('#a3123f').setFontColor('#ffffff');
    hoja.setFrozenRows(1);
    hoja.getRange('D:D').setNumberFormat('@');
    hoja.getRange('B:B').setNumberFormat('dd/mm/yyyy hh:mm');
    hoja.getRange('Q:Q').setNumberFormat('dd/mm/yyyy hh:mm');
    hoja.getRange('K:K').setNumberFormat('$#,##0');
    hoja.setColumnWidth(3, 180);
    hoja.setColumnWidth(13, 260);
    hoja.setColumnWidth(15, 220);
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
