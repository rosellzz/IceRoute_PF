# IceRoute — Hielos La Nevada

**Proyecto desarrollado por el Grupo 4.** Esta versión incorpora los cambios y ajustes realizados por el Grupo 4, que se detallan en `CAMBIOS_GRUPO4.md`. La carpeta contiene el código fuente móvil (Expo/React Native), el backend Node.js/Express y los scripts MySQL.

## 1. Requisitos

- Node.js LTS y npm.
- MySQL 8 y MySQL Workbench.
- Visual Studio Code.
- Expo Go compatible con la versión de Expo indicada en `app/package.json`.
- PC y celular conectados a la misma red Wi-Fi para probar en un dispositivo físico.

## 2. Preparar la base de datos

1. Abre MySQL Workbench y conéctate a tu servidor.
2. Ejecuta `database/iceroute.sql`.
3. Después ejecuta **una sola vez** `database/migrations/001_seguridad_y_cobertura.sql`. Esta migración crea el registro de sesiones revocables, notificaciones, configuración de servicio, cobertura y pedidos recurrentes, además de los campos asociados.
4. Verifica que exista el esquema `iceroute`.

> Haz una copia de seguridad antes de ejecutar la migración sobre una base que ya contenga datos. La migración se diseñó para una instalación de IceRoute basada en el SQL incluido; no es un migrador universal para esquemas modificados.

## 3. Configurar e iniciar el backend

En VS Code abre la carpeta `IceRoute_Grupo4` y abre una terminal:

**Windows PowerShell:**

```powershell
cd backend
copy .env.example .env
```

Edita `backend/.env` y coloca la contraseña de tu MySQL en `DB_PASS`. Cambia también `JWT_SECRET` por una cadena larga, aleatoria y privada. No compartas ese archivo.

Instala y ejecuta:

```powershell
npm.cmd install
npm.cmd run seed
npm.cmd test
npm.cmd start
```

El servidor debe mostrar `IceRoute API lista en el puerto 3000`. Mantén esta terminal abierta.

## 4. Configurar e iniciar la app móvil

Abre una segunda terminal en VS Code:

```powershell
cd app
npm.cmd install
```

Abre `app/src/api.js` y cambia `TU_IP_LOCAL` por la dirección IPv4 de tu computadora. Para encontrarla, ejecuta `ipconfig` en Windows y copia la dirección IPv4 de la conexión Wi-Fi. Ejemplo: `http://192.168.1.20:3000`.

Luego inicia Expo:

```powershell
npx.cmd expo start --clear
```

Escanea el QR con Expo Go. Si Expo Go indica que el SDK no es compatible, actualiza Expo Go o instala la versión de Expo Go que corresponda al SDK de `app/package.json`; no cambies arbitrariamente las versiones de React Native.

## 5. Usuarios de demostración

Ejecuta `npm.cmd run seed` en `backend` después de preparar la base. Se crean estos usuarios de prueba (contraseña inicial `Hielo2026!`):

|       Rol     |       Correo            |
|---------------|-------------------------|
| Administrador | admin@iceroute.com      |
| Repartidor    | repartidor@iceroute.com |
| Cliente       | cliente@iceroute.com    |

Cambia las contraseñas de demostración antes de cualquier uso real.

## 6. Funcionalidades accesibles

- Cliente: pedidos, historial, detalle, ubicación, calificación, perfil y notificaciones.
- Repartidor: entregas asignadas, mapa, actualización de ubicación, inicio y confirmación de entrega, incidencias y disponibilidad.
- Administrador: pedidos, registro de pedidos para clientes, usuarios, clientes, inventario, planificación de rutas, reportes, calificaciones, zonas de cobertura y configuración de tarifas.

## 7. Seguridad y alcance de la entrega

- Las credenciales locales no se incluyen en el ZIP. Crea `backend/.env` desde `.env.example`.
- El cierre de sesión invalida el identificador de sesión en el servidor; requiere haber ejecutado la migración 001.
- El celular debe tener exactamente 9 dígitos (registro de cliente y altas/ediciones hechas por el administrador).
- Tras 3 intentos fallidos de inicio de sesión, la cuenta se bloquea 5 minutos.
- La sesión iniciada dura 1 hora; al vencer, la app pide iniciar sesión de nuevo.
- En la app, el rol del usuario con rol `cliente` se muestra como “Cliente”.
- Las pruebas automatizadas usan el ejecutor integrado de Node.js (`npm test`), no Jest.
- Las estimaciones de llegada se calculan con distancia geográfica y velocidad promedio configurada; no consideran tráfico en vivo.
- La optimización de ruta usa las coordenadas disponibles y mantiene la separación por franja horaria. Los pedidos sin coordenadas se colocan al final y se notifican en la respuesta del servicio.
- Antes de usar datos reales, realiza pruebas integrales con tu instancia MySQL, valida la migración y cambia las credenciales de demostración.