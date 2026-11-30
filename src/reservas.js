'use strict';

const crypto = require('node:crypto');
const { SERVICIOS, HORARIO, PASO_FRANJA_MIN } = require('./config');


class ErrorReserva extends Error {
  constructor(status, codigo, mensaje) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

function horaAMinutos(hora) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hora || ''));
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function minutosAHora(total) {
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function buscarServicio(servicioId) {
  return SERVICIOS.find((s) => s.id === servicioId) || null;
}

function esFechaValida(fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || ''))) return false;
  const d = new Date(`${fecha}T12:00:00`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === fecha;
}

function fechaHoraLocal(fecha, hora) {
  return new Date(`${fecha}T${hora}:00`);
}

function intervaloDe(fechaReserva, hora, duracionMin) {
  const inicio = horaAMinutos(hora);
  return { inicio, fin: inicio + duracionMin };
}

function intervalosSeSolapan(a, b) {
  return a.inicio < b.fin && b.inicio < a.fin;
}

function reservasActivasDelDia(reservas, fecha) {
  return reservas
    .filter((r) => r.fecha === fecha && r.estado === 'activa')
    .sort((a, b) => horaAMinutos(a.hora) - horaAMinutos(b.hora));
}

function haySolape(reservas, fecha, hora, duracionMin) {
  const candidato = intervaloDe(fecha, hora, duracionMin);
  return reservasActivasDelDia(reservas, fecha).some((r) =>
    intervalosSeSolapan(candidato, intervaloDe(r.fecha, r.hora, r.duracionMin))
  );
}

function validarFechaYHora(fecha, hora, duracionMin, ahora = new Date()) {
  if (!esFechaValida(fecha)) {
    throw new ErrorReserva(400, 'FECHA_INVALIDA', 'La fecha debe tener formato YYYY-MM-DD y ser una fecha real.');
  }
  const inicioMin = horaAMinutos(hora);
  if (inicioMin === null) {
    throw new ErrorReserva(400, 'HORA_INVALIDA', 'La hora debe tener formato HH:MM.');
  }
  if (fechaHoraLocal(fecha, hora) < ahora) {
    throw new ErrorReserva(400, 'FECHA_PASADA', 'No se puede reservar en una fecha u hora pasada.');
  }
  const dia = new Date(`${fecha}T12:00:00`).getDay();
  if (!HORARIO.diasSemana.includes(dia)) {
    throw new ErrorReserva(400, 'DIA_NO_LABORABLE', 'Ese día no hay atención (horario: lunes a sábado).');
  }
  const apertura = horaAMinutos(HORARIO.apertura);
  const cierre = horaAMinutos(HORARIO.cierre);
  if (inicioMin < apertura || inicioMin + duracionMin > cierre) {
    throw new ErrorReserva(
      400,
      'FUERA_DE_HORARIO',
      `La reserva debe caber completa dentro del horario ${HORARIO.apertura}-${HORARIO.cierre}.`
    );
  }
}

function generarDisponibilidad(reservas, fecha, servicio, ahora = new Date()) {
  if (!esFechaValida(fecha)) {
    throw new ErrorReserva(400, 'FECHA_INVALIDA', 'La fecha debe tener formato YYYY-MM-DD y ser una fecha real.');
  }
  const dia = new Date(`${fecha}T12:00:00`).getDay();
  if (!HORARIO.diasSemana.includes(dia)) return [];
  const apertura = horaAMinutos(HORARIO.apertura);
  const cierre = horaAMinutos(HORARIO.cierre);
  const franjas = [];
  for (let inicio = apertura; inicio + servicio.duracionMin <= cierre; inicio += PASO_FRANJA_MIN) {
    const hora = minutosAHora(inicio);
    if (fechaHoraLocal(fecha, hora) < ahora) continue;
    if (!haySolape(reservas, fecha, hora, servicio.duracionMin)) {
      franjas.push({ hora, horaFin: minutosAHora(inicio + servicio.duracionMin) });
    }
  }
  return franjas;
}

function crearReserva(reservas, datos, ahora = new Date()) {
  const { cliente, servicioId, fecha, hora } = datos || {};
  if (!cliente || typeof cliente !== 'string' || !cliente.trim()) {
    throw new ErrorReserva(400, 'CLIENTE_REQUERIDO', 'El nombre del cliente es obligatorio.');
  }
  const servicio = buscarServicio(servicioId);
  if (!servicio) {
    throw new ErrorReserva(400, 'SERVICIO_INVALIDO', 'El servicio indicado no existe.');
  }
  validarFechaYHora(fecha, hora, servicio.duracionMin, ahora);
  if (haySolape(reservas, fecha, hora, servicio.duracionMin)) {
    throw new ErrorReserva(409, 'SOLAPE', 'Ese horario ya está ocupado por otra reserva.');
  }
  const reserva = {
    id: crypto.randomUUID(),
    cliente: cliente.trim(),
    servicioId: servicio.id,
    servicio: servicio.nombre,
    duracionMin: servicio.duracionMin,
    precio: servicio.precio,
    fecha,
    hora,
    horaFin: minutosAHora(horaAMinutos(hora) + servicio.duracionMin),
    estado: 'activa',
    creadaEn: ahora.toISOString(),
  };
  return reserva;
}

function cancelarReserva(reservas, id) {
  const reserva = reservas.find((r) => r.id === id);
  if (!reserva) {
    throw new ErrorReserva(404, 'NO_ENCONTRADA', 'La reserva indicada no existe.');
  }
  if (reserva.estado === 'cancelada') {
    throw new ErrorReserva(409, 'YA_CANCELADA', 'La reserva ya estaba cancelada.');
  }
  reserva.estado = 'cancelada';
  reserva.canceladaEn = new Date().toISOString();
  return reserva;
}

function agendaDelDia(reservas, fecha) {
  if (!esFechaValida(fecha)) {
    throw new ErrorReserva(400, 'FECHA_INVALIDA', 'La fecha debe tener formato YYYY-MM-DD y ser una fecha real.');
  }
  return reservas
    .filter((r) => r.fecha === fecha)
    .sort((a, b) => horaAMinutos(a.hora) - horaAMinutos(b.hora));
}

module.exports = {
  ErrorReserva,
  horaAMinutos,
  minutosAHora,
  buscarServicio,
  esFechaValida,
  intervalosSeSolapan,
  haySolape,
  generarDisponibilidad,
  crearReserva,
  cancelarReserva,
  agendaDelDia,
};
