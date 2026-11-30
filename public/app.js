'use strict';

const $ = (id) => document.getElementById(id);
const servicioSel = $('servicio');
const fechaInput = $('fecha');
const franjasDiv = $('franjas');
const mensaje = $('mensaje');

fechaInput.value = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local

async function api(ruta, opciones) {
  const res = await fetch(ruta, opciones);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.mensaje || `Error ${res.status}`);
  return data;
}

async function cargarServicios() {
  const { servicios } = await api('/api/servicios');
  servicioSel.innerHTML = servicios
    .map((s) => `<option value="${s.id}">${s.nombre} — ${s.duracionMin} min — $${s.precio}</option>`)
    .join('');
}

async function verDisponibilidad() {
  mensaje.textContent = '';
  franjasDiv.innerHTML = 'Cargando…';
  try {
    const { franjas } = await api(
      `/api/disponibilidad?fecha=${fechaInput.value}&servicioId=${servicioSel.value}`
    );
    if (!franjas.length) {
      franjasDiv.innerHTML = '<p>No hay franjas libres ese día.</p>';
      return;
    }
    franjasDiv.innerHTML = '';
    for (const f of franjas) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `${f.hora} – ${f.horaFin}`;
      btn.addEventListener('click', () => {
        $('hora').value = f.hora;
        mensaje.textContent = `Hora elegida: ${f.hora}. Completa tu nombre y pulsa Reservar.`;
      });
      franjasDiv.appendChild(btn);
    }
  } catch (err) {
    franjasDiv.innerHTML = '';
    mensaje.textContent = err.message;
  }
}

async function verAgenda() {
  const { reservas } = await api(`/api/agenda?fecha=${fechaInput.value}`);
  const lista = $('agenda');
  lista.innerHTML = '';
  if (!reservas.length) {
    lista.innerHTML = '<li>Sin reservas para este día.</li>';
    return;
  }
  for (const r of reservas) {
    const li = document.createElement('li');
    li.textContent = `${r.hora}–${r.horaFin} · ${r.servicio} · ${r.cliente} · ${r.estado}`;
    if (r.estado === 'activa') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Cancelar';
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/reservas/${r.id}/cancelar`, { method: 'POST' });
          mensaje.textContent = 'Reserva cancelada. La franja quedó libre.';
          await verAgenda();
          await verDisponibilidad();
        } catch (err) {
          mensaje.textContent = err.message;
        }
      });
      li.appendChild(btn);
    }
    lista.appendChild(li);
  }
}

$('btn-disponibilidad').addEventListener('click', verDisponibilidad);
$('btn-agenda').addEventListener('click', verAgenda);
servicioSel.addEventListener('change', verDisponibilidad);
fechaInput.addEventListener('change', () => { verDisponibilidad(); verAgenda(); });

$('form-reserva').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { reserva } = await api('/api/reservas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cliente: $('cliente').value,
        servicioId: servicioSel.value,
        fecha: fechaInput.value,
        hora: $('hora').value,
      }),
    });
    mensaje.textContent = `Reserva creada: ${reserva.servicio} el ${reserva.fecha} a las ${reserva.hora}.`;
    await verAgenda();
    await verDisponibilidad();
  } catch (err) {
    mensaje.textContent = err.message;
  }
});

cargarServicios().then(() => { verDisponibilidad(); verAgenda(); });
