import { DatabaseSync } from 'node:sqlite'

import { calcularVenceEn, esPrioridad } from '../shared/sla.ts'

export type Base = DatabaseSync

/** Cada migración corre una sola vez y en orden. Nunca se edita una que ya existe. */
const migraciones: (string | ((db: Base) => void))[] = [
  `CREATE TABLE usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    nombre TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('cliente', 'agente', 'admin')),
    intentos_fallidos INTEGER NOT NULL DEFAULT 0,
    bloqueado_hasta TEXT
  );
  CREATE TABLE sesiones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expira_en TEXT NOT NULL
  );`,
  `CREATE TABLE tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    prioridad TEXT NOT NULL CHECK (prioridad IN ('baja', 'media', 'alta')),
    estado TEXT NOT NULL DEFAULT 'abierto'
      CHECK (estado IN ('abierto', 'en_proceso', 'resuelto', 'cerrado')),
    cliente_id INTEGER NOT NULL REFERENCES usuarios(id),
    agente_id INTEGER REFERENCES usuarios(id),
    creado_en TEXT NOT NULL
  );
  CREATE INDEX idx_tickets_estado ON tickets(estado);
  CREATE INDEX idx_tickets_prioridad ON tickets(prioridad);
  CREATE INDEX idx_tickets_cliente_id ON tickets(cliente_id);
  CREATE INDEX idx_tickets_creado_en ON tickets(creado_en, id);`,
  `CREATE TABLE comentarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    interno INTEGER NOT NULL DEFAULT 0 CHECK (interno IN (0, 1)),
    autor_id INTEGER NOT NULL REFERENCES usuarios(id),
    creado_en TEXT NOT NULL
  );
  CREATE INDEX idx_comentarios_ticket ON comentarios(ticket_id, creado_en, id);`,
  `ALTER TABLE tickets ADD COLUMN vence_en TEXT NOT NULL DEFAULT '';
  UPDATE tickets SET vence_en = strftime(
    '%Y-%m-%dT%H:%M:%fZ',
    creado_en,
    CASE prioridad
      WHEN 'alta' THEN '+8 hours'
      WHEN 'media' THEN '+24 hours'
      ELSE '+72 hours'
    END
  );
  CREATE INDEX idx_tickets_vence_en ON tickets(vence_en);`,
  migrarSlaLaboral,
  migrarHistorial,
  migrarEmpresas,
  migrarHorarioEmpresa,
]

export function abrirBase(ruta: string): Base {
  const db = new DatabaseSync(ruta)
  db.exec('PRAGMA foreign_keys = ON')
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (const [i, migracion] of migraciones.entries()) {
    if (i < user_version) continue
    if (typeof migracion === 'string') db.exec(migracion)
    else migracion(db)
    db.exec(`PRAGMA user_version = ${i + 1}`)
  }
  return db
}

function migrarSlaLaboral(db: Base): void {
  db.exec('PRAGMA foreign_keys = OFF')
  db.exec('BEGIN')
  try {
    db.exec(`CREATE TABLE tickets_nueva (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      prioridad TEXT NOT NULL CHECK (prioridad IN ('baja', 'media', 'alta', 'urgente')),
      estado TEXT NOT NULL DEFAULT 'abierto'
        CHECK (estado IN ('abierto', 'en_proceso', 'resuelto', 'cerrado')),
      cliente_id INTEGER NOT NULL REFERENCES usuarios(id),
      agente_id INTEGER REFERENCES usuarios(id),
      creado_en TEXT NOT NULL,
      vence_en TEXT NOT NULL DEFAULT ''
    )`)
    copiarTicketsAlNuevoEsquema(db)
    db.exec(`DROP TABLE tickets;
      ALTER TABLE tickets_nueva RENAME TO tickets;
      CREATE INDEX idx_tickets_estado ON tickets(estado);
      CREATE INDEX idx_tickets_prioridad ON tickets(prioridad);
      CREATE INDEX idx_tickets_cliente_id ON tickets(cliente_id);
      CREATE INDEX idx_tickets_creado_en ON tickets(creado_en, id);
      CREATE INDEX idx_tickets_vence_en ON tickets(vence_en);`)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  } finally {
    db.exec('PRAGMA foreign_keys = ON')
  }
}

function copiarTicketsAlNuevoEsquema(db: Base): void {
  const filas = db
    .prepare(
      `SELECT id, titulo, descripcion, prioridad, estado, cliente_id, agente_id, creado_en, vence_en
       FROM tickets`,
    )
    .all() as Record<string, unknown>[]
  const insertar = db.prepare(
    `INSERT INTO tickets_nueva
       (id, titulo, descripcion, prioridad, estado, cliente_id, agente_id, creado_en, vence_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  for (const fila of filas) {
    const prioridad = String(fila.prioridad)
    const estado = String(fila.estado)
    const creadoEn = String(fila.creado_en)
    const venceEn =
      estado === 'abierto' || estado === 'en_proceso'
        ? recalcularVence(prioridad, creadoEn)
        : String(fila.vence_en)
    insertar.run(
      Number(fila.id),
      String(fila.titulo),
      String(fila.descripcion),
      prioridad,
      estado,
      Number(fila.cliente_id),
      fila.agente_id === null ? null : Number(fila.agente_id),
      creadoEn,
      venceEn,
    )
  }
}

function recalcularVence(prioridad: string, creadoEn: string): string {
  if (!esPrioridad(prioridad)) throw new Error('Prioridad inválida en la base')
  return calcularVenceEn(prioridad, creadoEn)
}

function migrarHistorial(db: Base): void {
  db.exec(`CREATE TABLE historial_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    campo TEXT NOT NULL,
    antes TEXT,
    despues TEXT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    creado_en TEXT NOT NULL
  );
  CREATE INDEX idx_historial_tickets_ticket ON historial_tickets(ticket_id, creado_en, id);
  INSERT INTO historial_tickets (ticket_id, campo, antes, despues, usuario_id, creado_en)
    SELECT id, 'creado', NULL, creado_en, cliente_id, creado_en FROM tickets;`)
}

function migrarEmpresas(db: Base): void {
  db.exec('PRAGMA foreign_keys = OFF')
  db.exec('BEGIN')
  try {
    db.exec(`CREATE TABLE empresas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL
    );
    INSERT INTO empresas (nombre) VALUES ('Principal');`)
    const { id: empresaId } = db
      .prepare('SELECT id FROM empresas WHERE nombre = ?')
      .get('Principal') as { id: number }
    db.exec(`CREATE TABLE usuarios_nueva (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      nombre TEXT NOT NULL,
      rol TEXT NOT NULL CHECK (rol IN ('cliente', 'agente', 'admin', 'superadmin')),
      intentos_fallidos INTEGER NOT NULL DEFAULT 0,
      bloqueado_hasta TEXT,
      empresa_id INTEGER REFERENCES empresas(id)
    );`)
    db.prepare(
      `INSERT INTO usuarios_nueva
         (id, email, password_hash, password_salt, nombre, rol,
          intentos_fallidos, bloqueado_hasta, empresa_id)
       SELECT id, email, password_hash, password_salt, nombre, rol,
              intentos_fallidos, bloqueado_hasta, ?
       FROM usuarios`,
    ).run(empresaId)
    db.exec(`DROP TABLE usuarios;
      ALTER TABLE usuarios_nueva RENAME TO usuarios;
      CREATE TABLE tickets_nueva (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        prioridad TEXT NOT NULL CHECK (prioridad IN ('baja', 'media', 'alta', 'urgente')),
        estado TEXT NOT NULL DEFAULT 'abierto'
          CHECK (estado IN ('abierto', 'en_proceso', 'resuelto', 'cerrado')),
        cliente_id INTEGER NOT NULL REFERENCES usuarios(id),
        agente_id INTEGER REFERENCES usuarios(id),
        creado_en TEXT NOT NULL,
        vence_en TEXT NOT NULL DEFAULT '',
        empresa_id INTEGER NOT NULL REFERENCES empresas(id)
      );`)
    db.prepare(
      `INSERT INTO tickets_nueva
         (id, titulo, descripcion, prioridad, estado, cliente_id, agente_id,
          creado_en, vence_en, empresa_id)
       SELECT id, titulo, descripcion, prioridad, estado, cliente_id, agente_id,
              creado_en, vence_en, ?
       FROM tickets`,
    ).run(empresaId)
    db.exec(`DROP TABLE tickets;
      ALTER TABLE tickets_nueva RENAME TO tickets;
      CREATE INDEX idx_tickets_empresa_id ON tickets(empresa_id);
      CREATE INDEX idx_tickets_estado ON tickets(estado);
      CREATE INDEX idx_tickets_prioridad ON tickets(prioridad);
      CREATE INDEX idx_tickets_cliente_id ON tickets(cliente_id);
      CREATE INDEX idx_tickets_creado_en ON tickets(creado_en, id);
      CREATE INDEX idx_tickets_vence_en ON tickets(vence_en);`)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  } finally {
    db.exec('PRAGMA foreign_keys = ON')
  }
}

function migrarHorarioEmpresa(db: Base): void {
  db.exec(`ALTER TABLE empresas ADD COLUMN horario_zona TEXT;
    ALTER TABLE empresas ADD COLUMN horario_abre TEXT;
    ALTER TABLE empresas ADD COLUMN horario_cierra TEXT;
    ALTER TABLE empresas ADD COLUMN horario_dias TEXT;`)
}

export function enTransaccion<T>(db: Base, operacion: () => T): T {
  db.exec('BEGIN')
  try {
    const resultado = operacion()
    db.exec('COMMIT')
    return resultado
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function baseResponde(db: Base): boolean {
  return (db.prepare('SELECT 1 AS ok').get() as { ok: number }).ok === 1
}
