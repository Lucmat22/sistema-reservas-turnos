# Sistema de Reservas y Turnos

Sistema genérico de reservas para negocios de servicios —talleres, clínicas, estudios, técnicos a domicilio— escrito en **Node.js puro, sin ninguna dependencia**: solo `node:http`, `node:fs` y el módulo de tests integrado.

> Datos 100 % ficticios: los servicios, precios y clientes de ejemplo son de demostración. No es un sistema en producción.

## Qué demuestra

Este proyecto es la evolución de mi **demo-reservas** anterior (una demo autocontenida en un solo HTML, con persistencia en `localStorage`) a un **sistema completo con servidor**:

| Antes (demo-reservas) | Ahora (este proyecto) |
| --- | --- |
| Un solo archivo HTML | Servidor Node.js con API REST y frontend servido por el mismo proceso |
| Persistencia en `localStorage` del navegador | Persistencia en JSON en el servidor, con **escritura atómica** (temporal + renombre) |
| Reservas de asientos para un evento | Turnos genéricos para cualquier negocio de servicios |
| Sin validación de servidor | Validación anti-solape real en el servidor, con tests automatizados |

Lo central del proyecto es la **lógica de intervalos y disponibilidad**:

- Cada reserva ocupa un intervalo semiabierto `[inicio, inicio + duración)`, donde la duración depende del servicio elegido.
- Dos reservas se solapan si `inicioA < finB && inicioB < finA`. Comprobar solo la hora de inicio no basta: una reserva puede empezar antes y terminar dentro de otra, o envolverla por completo.
- Con intervalos semiabiertos, las reservas **consecutivas exactas** (una termina justo cuando empieza la siguiente) están permitidas, como debe ser en una agenda real.
- La disponibilidad de un día se genera probando cada franja candidata contra las reservas activas: por eso un servicio de 120 min tiene menos huecos —y una última franja más temprana— que uno de 30 min el mismo día.

## Funcionalidad

- **Servicios configurables** (`src/config.js`): nombre, duración en minutos y precio. Ejemplos incluidos: mantenimiento de PC (60 min), instalación de red (120 min) y diagnóstico (30 min).
- **Horario de atención configurable**: lunes a sábado, 09:00–18:00, con paso de franja de 30 min.
- **Reservas**: crear, cancelar y ver la agenda de un día.
- **Frontend vanilla**: elegir servicio y fecha, ver las franjas libres, reservar con un formulario, ver la agenda y cancelar desde la misma página.

## Cómo correrlo

Requiere Node.js 18 o superior. No hay nada que instalar (`npm install` no descarga nada: cero dependencias).

```bash
npm start
# o directamente:
node src/server.js
```

Abrir <http://localhost:3000>. El puerto se puede cambiar con la variable `PORT`.

## Tests

```bash
npm test
```

8 tests con `node:test` sobre la lógica de intervalos: reserva que empieza dentro de otra, que termina dentro de otra, que la envuelve por completo, consecutivas exactas permitidas, fuera de horario, fecha pasada, la cancelación libera la franja y cómo la duración de cada servicio cambia la disponibilidad.

## Endpoints

| Método | Ruta | Descripción | Respuestas destacadas |
| --- | --- | --- | --- |
| `GET` | `/api/servicios` | Lista de servicios y horario de atención | `200` |
| `GET` | `/api/disponibilidad?fecha=YYYY-MM-DD&servicioId=<id>` | Franjas libres de ese servicio en esa fecha | `200`, `400` si falta un parámetro o el servicio no existe |
| `POST` | `/api/reservas` | Crear reserva: `{ cliente, servicioId, fecha, hora }` | `201` creada · `409` solape · `400` fuera de horario, día no laborable o fecha pasada |
| `POST` | `/api/reservas/:id/cancelar` | Cancelar una reserva (también `DELETE /api/reservas/:id`) | `200` · `404` no existe · `409` ya cancelada |
| `GET` | `/api/agenda?fecha=YYYY-MM-DD` | Agenda completa de un día, ordenada por hora | `200`, `400` si falta la fecha |

Todos los errores llegan en JSON con la misma forma: `{ "error": "SOLAPE", "mensaje": "Ese horario ya está ocupado por otra reserva." }`.

Ejemplo con `curl`:

```bash
curl "http://localhost:3000/api/disponibilidad?fecha=2030-01-07&servicioId=diagnostico"

curl -X POST http://localhost:3000/api/reservas \
  -H "Content-Type: application/json" \
  -d '{"cliente":"Cliente Demo","servicioId":"diagnostico","fecha":"2030-01-07","hora":"10:00"}'
```

## Estructura

```
sistema-reservas-turnos/
├── package.json          # Sin dependencias; scripts start / test
├── public/
│   ├── index.html        # Página única del frontend
│   ├── app.js            # Lógica del frontend (fetch a la API)
│   └── styles.css
├── src/
│   ├── config.js         # Servicios ficticios y horario: la configuración del negocio
│   ├── reservas.js       # Lógica de negocio pura: intervalos, disponibilidad, crear/cancelar
│   ├── store.js          # Capa de datos: JSON con escritura atómica (temporal + renombre)
│   └── server.js         # Servidor node:http: rutas REST + archivos estáticos
├── test/
│   └── reservas.test.js  # 8 tests con node:test
└── data/                 # reservas.json en tiempo de ejecución (ignorado por git)
```

La separación es deliberada: `reservas.js` no sabe nada de HTTP ni de archivos (recibe el arreglo de reservas y la hora actual como parámetros, por eso es testeable con fechas fijas), `store.js` no sabe nada de reglas de negocio, y `server.js` solo traduce entre HTTP y esas dos capas.

## Reglas de negocio

| Regla | Detalle |
| --- | --- |
| Intervalo ocupado | Una reserva ocupa desde su hora de inicio hasta inicio + duración de su servicio |
| Solape | Dos reservas activas del mismo día no pueden compartir ni un minuto; se responde `409` |
| Consecutivas | Una reserva puede empezar exactamente cuando termina otra |
| Horario | La reserva completa (inicio y fin) debe caber entre las 09:00 y las 18:00 |
| Días de atención | Lunes a sábado; los domingos no se genera disponibilidad ni se aceptan reservas |
| Fecha pasada | No se puede reservar en una fecha u hora que ya pasó (`400`) |
| Cancelación | La reserva queda marcada `cancelada` (no se borra) y su franja vuelve a estar disponible |
| Duración por servicio | La disponibilidad y la última franja posible del día dependen de la duración del servicio elegido |

## Autor

Lucas Matías Guanin Chusin — **Lucmatek** (Quito, Ecuador) · <https://lucmatek.com>

## Licencia

MIT — ver [LICENSE](LICENSE).
