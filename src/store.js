'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Capa de datos separada: solo sabe leer y guardar reservas en un JSON.
// No contiene ninguna regla de negocio.
//
// La escritura es atómica: se escribe a un archivo temporal en la misma
// carpeta y se renombra sobre el destino, así un corte a mitad de escritura
// nunca deja el JSON corrupto.

class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  leer() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
  }

  guardar(reservas) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(reservas, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, this.filePath);
  }
}

module.exports = { JsonStore };
