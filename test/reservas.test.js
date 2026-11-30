'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ErrorReserva,
  crearReserva,
  cancelarReserva,
  generarDisponibilidad,
  buscarServicio,
} = require('../src/reservas');

const FECHA = '2030-01-07';
const AHORA = new Date('2030-01-01T08:00:00');

function base() {
  return [
    crearReserva([], { cliente: 'Cliente Base', servicioId: 'mantenimiento-pc', fecha: FECHA, hora: '10:00' }, AHORA),
  ];
}

function assertError(fn, status, codigo) {
  assert.throws(fn, (err) => {
    assert.ok(err instanceof ErrorReserva, `se esperaba ErrorReserva, llegó: ${err}`);
    assert.equal(err.status, status);
    assert.equal(err.codigo, codigo);
    return true;
  });
}

test('una reserva que empieza dentro de otra se rechaza con 409', () => {
  const reservas = base();
  assertError(
    () => crearReserva(reservas, { cliente: 'Otro', servicioId: 'diagnostico', fecha: FECHA, hora: '10:30' }, AHORA),
    409,
    'SOLAPE'
  );
});

test('una reserva que termina dentro de otra se rechaza con 409', () => {
  const reservas = base();
  assertError(
    () => crearReserva(reservas, { cliente: 'Otro', servicioId: 'diagnostico', fecha: FECHA, hora: '09:45' }, AHORA),
    409,
    'SOLAPE'
  );
});

test('una reserva que envuelve por completo a otra también se rechaza con 409', () => {
  const reservas = base();
  assertError(
    () => crearReserva(reservas, { cliente: 'Otro', servicioId: 'instalacion-red', fecha: FECHA, hora: '09:30' }, AHORA),
    409,
    'SOLAPE'
  );
});

test('reservas consecutivas exactas están permitidas', () => {
  const reservas = base();
  const antes = crearReserva(reservas, { cliente: 'Antes', servicioId: 'mantenimiento-pc', fecha: FECHA, hora: '09:00' }, AHORA);
  assert.equal(antes.horaFin, '10:00');
  const despues = crearReserva(reservas, { cliente: 'Después', servicioId: 'diagnostico', fecha: FECHA, hora: '11:00' }, AHORA);
  assert.equal(despues.hora, '11:00');
});

test('una reserva fuera de horario se rechaza con 400', () => {
  assertError(
    () => crearReserva([], { cliente: 'Madrugador', servicioId: 'diagnostico', fecha: FECHA, hora: '08:30' }, AHORA),
    400,
    'FUERA_DE_HORARIO'
  );
  assertError(
    () => crearReserva([], { cliente: 'Tardío', servicioId: 'instalacion-red', fecha: FECHA, hora: '17:00' }, AHORA),
    400,
    'FUERA_DE_HORARIO'
  );
});

test('una reserva en fecha pasada se rechaza con 400', () => {
  assertError(
    () => crearReserva([], { cliente: 'Ayer', servicioId: 'diagnostico', fecha: '2029-12-31', hora: '10:00' }, AHORA),
    400,
    'FECHA_PASADA'
  );
});

test('cancelar una reserva libera su franja', () => {
  const reservas = base();
  const diagnostico = buscarServicio('diagnostico');
  let franjas = generarDisponibilidad(reservas, FECHA, diagnostico, AHORA);
  assert.ok(!franjas.some((f) => f.hora === '10:00'), 'las 10:00 deben estar ocupadas antes de cancelar');

  cancelarReserva(reservas, reservas[0].id);

  franjas = generarDisponibilidad(reservas, FECHA, diagnostico, AHORA);
  assert.ok(franjas.some((f) => f.hora === '10:00'), 'las 10:00 deben quedar libres tras cancelar');
  const nueva = crearReserva(reservas, { cliente: 'Nuevo', servicioId: 'diagnostico', fecha: FECHA, hora: '10:00' }, AHORA);
  assert.equal(nueva.estado, 'activa');
});

test('la duración del servicio cambia la disponibilidad', () => {
  const reservas = base();
  const diagnostico = buscarServicio('diagnostico');
  const red = buscarServicio('instalacion-red');

  const franjasDiag = generarDisponibilidad(reservas, FECHA, diagnostico, AHORA).map((f) => f.hora);
  const franjasRed = generarDisponibilidad(reservas, FECHA, red, AHORA).map((f) => f.hora);

  assert.ok(franjasDiag.includes('09:30'));
  assert.ok(!franjasRed.includes('09:30'));
  assert.equal(franjasDiag[franjasDiag.length - 1], '17:30');
  assert.equal(franjasRed[franjasRed.length - 1], '16:00');
  assert.ok(franjasDiag.length > franjasRed.length);
});
