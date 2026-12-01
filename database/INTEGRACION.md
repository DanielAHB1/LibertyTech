# Integración y verificación local

## Base de datos

Antes de ejecutar cualquier migración, realizar un respaldo y detener el backend.

- Instalación nueva: ejecutar `schema.sql`, `Seed.sql` y `usuarios.sql` (en ese orden).
- Instalación existente: **no** volver a ejecutar `schema.sql` ni `Seed.sql` sobre datos reales. Ejecutar `Migracion_Empleado_Activo.sql`, `Migracion_Integracion.sql`, `Migracion_ISR.sql` y `Migracion_Detalle_Compra.sql` en ese orden. Si una falla, detenerse y revisar el mensaje.
- Las migraciones conservan los datos anteriores; no inventan sucursales, detalles de factura o movimientos históricos que no se registraron.
- Las planillas nuevas guardan el detalle individual; el recálculo semestral/anual del ISR requiere validación fiscal independiente y datos acumulados completos.

## Backend y frontend

1. Desde `backend`, ejecutar `npm ci`. Configurar `.env` a partir de `.env.example` con los datos reales de la instancia SQL Server (el puerto depende de la instalación; puede ser 1434 con Docker). Generar un secreto JWT propio, por ejemplo con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. No publicarlo en GitHub.
2. Ejecutar `npm test` y luego `npm start`.
3. En otra terminal, desde `frontend`, ejecutar `npm ci`, `node --test tests/posService.test.js`, `npm run lint`, `npm run build` y `npm run dev`.
4. Probar login con cada rol; el formato scrypt inicial y el formato antiguo en texto plano se migran al formato nuevo tras una autenticación exitosa. La migración no cambia la contraseña conocida del usuario. Si es incorrecta, el login sigue rechazándola.
5. Verificar FCF y CCF, stock de receta y de reventa, alertas, registro de compra y Kardex, cuenta por pagar, apertura/cierre de caja y generación de nómina. Repetir con ambas sucursales.

## Seguridad del repositorio

Si `backend/.env` ya está versionado, añadirlo a `.gitignore` no basta: el equipo debe retirarlo del índice con `git rm --cached -- backend/.env` (sin borrar el archivo local), cambiar las credenciales que hayan sido publicadas y confirmar que el archivo no vuelva a incluirse.
