'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { SERVICIOS, HORARIO } = require('./config');
const { JsonStore } = require('./store');
const {
  ErrorReserva,
  buscarServicio,
  generarDisponibilidad,
  crearReserva,
  cancelarReserva,
  agendaDelDia,
} = require('./reservas');

const PORT = Number(process.env.PORT || 3000);
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'reservas.json');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const store = new JsonStore(DATA_FILE);

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

function enviarJson(res, status, cuerpo) {
  const body = JSON.stringify(cuerpo);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function enviarError(res, err) {
  if (err instanceof ErrorReserva) {
    return enviarJson(res, err.status, { error: err.codigo, mensaje: err.message });
  }
  console.error(err);
  return enviarJson(res, 500, { error: 'ERROR_INTERNO', mensaje: 'Error interno del servidor.' });
}

function leerCuerpoJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new ErrorReserva(400, 'JSON_INVALIDO', 'El cuerpo de la petición no es JSON válido.'));
      }
    });
    req.on('error', reject);
  });
}

function servirEstatico(res, urlPath) {
  const nombre = urlPath === '/' ? 'index.html' : urlPath.slice(1);
  const filePath = path.join(PUBLIC_DIR, nombre);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
    return enviarJson(res, 404, { error: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado.' });
  }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const ruta = url.pathname;

  try {
    if (ruta === '/api/servicios' && req.method === 'GET') {
      return enviarJson(res, 200, { servicios: SERVICIOS, horario: HORARIO });
    }

    if (ruta === '/api/disponibilidad' && req.method === 'GET') {
      const fecha = url.searchParams.get('fecha');
      const servicio = buscarServicio(url.searchParams.get('servicioId'));
      if (!servicio) {
        return enviarJson(res, 400, { error: 'SERVICIO_INVALIDO', mensaje: 'Indica un servicioId válido.' });
      }
      if (!fecha) {
        return enviarJson(res, 400, { error: 'FECHA_REQUERIDA', mensaje: 'Indica la fecha con el parámetro fecha=YYYY-MM-DD.' });
      }
      const franjas = generarDisponibilidad(store.leer(), fecha, servicio);
      return enviarJson(res, 200, { fecha, servicioId: servicio.id, duracionMin: servicio.duracionMin, franjas });
    }

    if (ruta === '/api/reservas' && req.method === 'POST') {
      const datos = await leerCuerpoJson(req);
      const reservas = store.leer();
      const reserva = crearReserva(reservas, datos);
      reservas.push(reserva);
      store.guardar(reservas);
      return enviarJson(res, 201, { reserva });
    }

    const matchCancelar = /^\/api\/reservas\/([^/]+)\/cancelar$/.exec(ruta);
    if (matchCancelar && (req.method === 'POST' || req.method === 'DELETE')) {
      const reservas = store.leer();
      const reserva = cancelarReserva(reservas, decodeURIComponent(matchCancelar[1]));
      store.guardar(reservas);
      return enviarJson(res, 200, { reserva });
    }

    const matchBorrar = /^\/api\/reservas\/([^/]+)$/.exec(ruta);
    if (matchBorrar && req.method === 'DELETE') {
      const reservas = store.leer();
      const reserva = cancelarReserva(reservas, decodeURIComponent(matchBorrar[1]));
      store.guardar(reservas);
      return enviarJson(res, 200, { reserva });
    }

    if (ruta === '/api/agenda' && req.method === 'GET') {
      const fecha = url.searchParams.get('fecha');
      if (!fecha) {
        return enviarJson(res, 400, { error: 'FECHA_REQUERIDA', mensaje: 'Indica la fecha con el parámetro fecha=YYYY-MM-DD.' });
      }
      return enviarJson(res, 200, { fecha, reservas: agendaDelDia(store.leer(), fecha) });
    }

    if (ruta.startsWith('/api/')) {
      return enviarJson(res, 404, { error: 'NO_ENCONTRADO', mensaje: 'Endpoint no encontrado.' });
    }

    if (req.method === 'GET') return servirEstatico(res, ruta);

    return enviarJson(res, 405, { error: 'METODO_NO_PERMITIDO', mensaje: 'Método no permitido.' });
  } catch (err) {
    return enviarError(res, err);
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Sistema de reservas escuchando en http://localhost:${PORT}`);
  });
}

module.exports = { server };
