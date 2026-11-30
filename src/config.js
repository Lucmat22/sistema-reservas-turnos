'use strict';


const SERVICIOS = [
  { id: 'mantenimiento-pc', nombre: 'Mantenimiento de PC', duracionMin: 60, precio: 25 },
  { id: 'instalacion-red', nombre: 'Instalación de red', duracionMin: 120, precio: 60 },
  { id: 'diagnostico', nombre: 'Diagnóstico', duracionMin: 30, precio: 10 },
];

const HORARIO = {
  diasSemana: [1, 2, 3, 4, 5, 6],
  apertura: '09:00',
  cierre: '18:00',
};

const PASO_FRANJA_MIN = 30;

module.exports = { SERVICIOS, HORARIO, PASO_FRANJA_MIN };
