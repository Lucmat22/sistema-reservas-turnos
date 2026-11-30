'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');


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
