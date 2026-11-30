-- Ejecutar una sola vez sobre instalaciones existentes de IceRoute.
USE iceroute;

CREATE TABLE IF NOT EXISTS sesion_token (
  id_sesion BIGINT AUTO_INCREMENT PRIMARY KEY,
  jti CHAR(36) NOT NULL UNIQUE,
  id_usuario INT NOT NULL,
  expira_en DATETIME NOT NULL,
  revocado TINYINT(1) NOT NULL DEFAULT 0,
  revocado_en DATETIME NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_sesion_usuario (id_usuario),
  INDEX ix_sesion_expira (expira_en),
  CONSTRAINT fk_sesion_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
);

ALTER TABLE distrito ADD COLUMN cobertura_activa TINYINT(1) NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS notificacion (
  id_notificacion BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL,
  titulo VARCHAR(100) NOT NULL,
  mensaje VARCHAR(255) NOT NULL,
  id_pedido INT NULL,
  leida TINYINT(1) NOT NULL DEFAULT 0,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_notificacion_usuario_fecha (id_usuario,fecha),
  CONSTRAINT fk_notificacion_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_notificacion_pedido FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS configuracion_servicio (
  id_configuracion TINYINT PRIMARY KEY,
  tarifa_envio DECIMAL(10,2) NOT NULL DEFAULT 0,
  recargo_express DECIMAL(10,2) NOT NULL DEFAULT 0,
  velocidad_promedio_kmh DECIMAL(5,2) NOT NULL DEFAULT 20,
  CONSTRAINT ck_config_unica CHECK (id_configuracion=1),
  CONSTRAINT ck_tarifas CHECK (tarifa_envio>=0 AND recargo_express>=0 AND velocidad_promedio_kmh>0)
);
INSERT IGNORE INTO configuracion_servicio(id_configuracion,tarifa_envio,recargo_express,velocidad_promedio_kmh) VALUES(1,0,0,20);

ALTER TABLE pedido ADD COLUMN tipo_servicio ENUM('normal','express') NOT NULL DEFAULT 'normal';
ALTER TABLE pedido ADD COLUMN tarifa_envio DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE pedido ADD COLUMN recargo_express DECIMAL(10,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS pedido_recurrente (
  id_recurrente INT AUTO_INCREMENT PRIMARY KEY,
  id_cliente INT NOT NULL,
  items JSON NOT NULL,
  direccion VARCHAR(180) NOT NULL,
  referencia VARCHAR(180) NULL,
  id_distrito INT NOT NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  hora_entrega VARCHAR(11) NOT NULL,
  frecuencia ENUM('SEMANAL','QUINCENAL','MENSUAL') NOT NULL,
  fecha_proxima DATE NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  ultima_ejecucion DATETIME NULL,
  ultimo_error VARCHAR(180) NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_recurrente_cliente FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente),
  CONSTRAINT fk_recurrente_distrito FOREIGN KEY (id_distrito) REFERENCES distrito(id_distrito)
);

INSERT INTO concepto_facturable(descripcion,precio_lista) SELECT 'Servicio de entrega',5.00 WHERE NOT EXISTS (SELECT 1 FROM concepto_facturable WHERE descripcion='Servicio de entrega');
INSERT INTO concepto_facturable(descripcion,precio_lista) SELECT 'Recargo express',0.00 WHERE NOT EXISTS (SELECT 1 FROM concepto_facturable WHERE descripcion='Recargo express');
