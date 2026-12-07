-- Ejecutar una sola vez (en TiDB / MySQL) ANTES de desplegar la versión con foto de entrega.
USE iceroute;

CREATE TABLE IF NOT EXISTS entrega_foto (
  id_pedido INT PRIMARY KEY,
  imagen MEDIUMTEXT NOT NULL,            -- JPEG reducido, en base64
  fecha_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_foto_pedido FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido)
);
