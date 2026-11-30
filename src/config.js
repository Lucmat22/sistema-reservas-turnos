'use strict';

// Configuración del negocio. Todo lo ficticio vive aquí: para adaptar el
// sistema a otro taller, clínica o negocio de servicios se edita este archivo.

const SERVICIOS = [
  { id: 'mantenimiento-pc', nombre: 'Mantenimiento de PC', duracionMin: 60, precio: 25 },
  { id: 'instalacion-red', nombre: 'Instalación de red', duracionMin: 120, precio: 60 },
  { id: 'diagnostico', nombre: 'Diagnóstico', duracionMin: 30, precio: 10 },
];

// Horario de atención. diasSemana usa la convención de Date.getDay():
// 0 = domingo, 1 = lunes, ..., 6 = sábado.
const HORARIO = {
  diasSemana: [1, 2, 3, 4, 5, 6], // lunes a sábado
  apertura: '09:00',
  cierre: '18:00',
};

// Paso entre franjas candidatas al generar disponibilidad (en minutos).
const PASO_FRANJA_MIN = 30;

module.exports = { SERVICIOS, HORARIO, PASO_FRANJA_MIN };
