/* Datos compartidos por haz-pedido.html y pedido.html */
window.PAYS = {
  // URL de la aplicación web de Google Apps Script (termina en /exec). Vacía = modo prueba.
  RECEPTOR: 'https://script.google.com/macros/s/AKfycbxDhQFbdYWlq3Dd4FqY_kyXHn1KwwiHvRV1z0MLxynTsp4RaN2umTKOQkzE9kHrGDaCeA/exec',
  ZONA: 'America/Mexico_City',
  SABORES: [
    { id: 'queso', nombre: 'Queso', corto: 'Queso', img: 'img/pay-queso.webp', desc: 'El clásico: suave, cremoso y dorado.' },
    { id: 'zarzamora', nombre: 'Queso con zarzamora', corto: 'Zarzamora', img: 'img/pay-zarzamora.webp', desc: 'Queso cremoso con mermelada de zarzamora.' },
    { id: 'chocolate', nombre: 'Queso con chocolate', corto: 'Chocolate', img: 'img/pay-chocolate.webp', desc: 'Queso cremoso con chispas de chocolate.' },
    { id: 'elote', nombre: 'Elote', corto: 'Elote', img: 'img/pay-elote.webp', desc: 'Dulce de elote, tostadito por encima.' }
  ],
  PRECIO_UNO: 23,
  PRECIO_DOS: 45,
  POR_BOLSITA: 4,
  COSTO_PAY: 14, // lo que nos cuesta cada pay con Pay's «El Vergel» (mayoreo)
  /* Con quién hace el pedido el cliente (lo elige en el formulario) */
  VENDEDORES: {
    cristi: { nombre: 'Cristi', numero: '527341584752', texto: '734 158 4752' },
    omar: { nombre: 'Omar', numero: '527341296565', texto: '734 129 6565' }
  },
  ENTREGAS: {
    recoger: 'Paso a recogerlos',
    domicilio: 'Me los traes a mi domicilio',
    otra: 'Otra alternativa'
  },
  PAGOS: { transferencia: 'Transferencia', efectivo: 'Efectivo' },

  /* 1 por $23 · 2 por $45 (se pueden combinar sabores) */
  total(n) { return Math.floor(n / 2) * this.PRECIO_DOS + (n % 2) * this.PRECIO_UNO; },
  bolsitas(n) { return Math.ceil(n / this.POR_BOLSITA); },
  dinero(n) { return '$' + n.toLocaleString('es-MX'); }
};
