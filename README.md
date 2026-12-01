# LibertyTech — ERP y POS para Restaurante Orígenes SV

Sistema web de gestión (ERP) y punto de venta (POS) para un negocio de café y comida de especialidad con varias sucursales en El Salvador.
Proyecto de Cátedra — Programación Web, Ciclo 02 2026.

## Módulos

| Módulo | Qué hace |
|---|---|
| Inicio de sesión | Login con JWT y permisos por rol (gerente, cajero, barista) y por sucursal |
| Punto de venta (POS) | Pedido, cobro con Factura de Consumidor Final (FCF) o Crédito Fiscal (CCF), IVA 13 % y correlativos |
| Inventario y recetas | Insumos, productos elaborados y de reventa, recetas, alertas de stock mínimo y Kardex de movimientos |
| Compras y proveedores | Facturas de compra que suman al inventario y cuentas por pagar |
| Caja | Apertura y cierre por turno, cuadre de efectivo, tarjeta y Bitcoin / Chivo Wallet |
| Recursos humanos y nómina | Empleados y planilla quincenal con ISSS (3 %), AFP (7.25 %) e ISR |

## Tecnologías

- **Frontend:** React 19, Vite, React Router, Reactstrap / Bootstrap, axios
- **Backend:** Node.js, Express 5, mssql, jsonwebtoken, dotenv, cors
- **Base de datos:** Microsoft SQL Server

## Estructura

```
LibertyTech/
├── backend/
│   ├── .env                 # configuración local (ver más abajo)
│   ├── src/
│   │   ├── app.js           # punto de entrada: registra las rutas
│   │   ├── config/db.js     # pool de conexión a SQL Server
│   │   ├── middlewares/     # autenticación, roles y sucursal
│   │   ├── routes/          # URL + método HTTP de cada módulo
│   │   ├── controllers/     # validaciones y respuestas
│   │   └── services/        # lógica compleja y transacciones
│   └── test/
├── database/
│   ├── schema.sql           # crea la base y todas las tablas
│   ├── Seed.sql             # datos de prueba (sucursales, empleados, productos, usuarios…)
│   ├── usuarios.sql         # agrega el login a una base existente
│   └── Migracion_Empleado_Activo.sql
└── frontend/
    ├── vite.config.js       # proxy de /api hacia el backend
    └── src/
```

## Requisitos

- [Node.js](https://nodejs.org) 20 o superior (incluye npm)
- SQL Server (Express o Developer) y SQL Server Management Studio (SSMS)
- Git

## Instalación paso a paso

### 1. Clonar

```bash
git clone https://github.com/DanielAHB1/LibertyTech.git
cd LibertyTech
```

### 2. Configurar SQL Server para aceptar conexiones

1. Abrir **SQL Server Configuration Manager**.
2. **Configuración de red de SQL Server → Protocolos de SQLEXPRESS** (o de su instancia) → **TCP/IP** → *Habilitar*.
3. Doble clic en **TCP/IP → pestaña Direcciones IP → IPAll**:
   - *Puertos dinámicos TCP:* vacío
   - *Puerto TCP:* `1433`
4. **Servicios de SQL Server** → clic derecho en *SQL Server (SQLEXPRESS)* → **Reiniciar**.
5. El usuario `sa` (o el que use) debe tener **autenticación de SQL Server** habilitada y una contraseña.

### 3. Crear la base de datos

En SSMS, ejecutar **en este orden** (Archivo → Abrir → F5):

1. `database/schema.sql`
2. `database/Seed.sql`

> `schema.sql` crea las tablas desde cero. Si la base **LibertyTech** ya existe, primero elimínela (clic derecho → Eliminar → marcar "Cerrar conexiones existentes") o use los scripts de migración (`usuarios.sql`, `Migracion_Empleado_Activo.sql`) para no perder datos.

### 4. Backend

Revisar `backend/.env` y poner **sus propios datos**:

```env
PORT=3000
DB_USER=sa
DB_PASSWORD=su_contraseña
DB_SERVER=127.0.0.1
DB_PORT=1433
DB_NAME=LibertyTech
JWT_SECRET=una_frase_larga_y_secreta
JWT_EXPIRES=8h
```

| Variable | Para qué |
|---|---|
| `PORT` | Puerto del backend |
| `DB_USER`, `DB_PASSWORD` | Credenciales de SQL Server |
| `DB_SERVER`, `DB_PORT` | Dónde está SQL Server (el puerto debe coincidir con el del paso 2) |
| `DB_NAME` | Nombre de la base |
| `JWT_SECRET` | Clave con la que se firman los tokens de sesión |
| `JWT_EXPIRES` | Duración de la sesión |

Instalar y arrancar:

```bash
cd backend
npm install
npm start
```

Debe mostrar `Servidor corriendo en http://localhost:3000` y `Conectado a SQL Server: LibertyTech`.

### 5. Frontend

En **otra terminal**:

```bash
cd frontend
npm install
npm run dev
```

Abrir **http://localhost:5173**. Vite reenvía todas las peticiones `/api` al backend (`vite.config.js`), por eso el backend debe estar encendido.

> `npm install` muestra avisos `ERESOLVE` de `react-popper` (reactstrap declara soporte hasta React 18). Son advertencias; la instalación termina bien.

## Cuentas de prueba

| Usuario | Contraseña | Rol | Sucursal |
|---|---|---|---|
| `gerente` | `Gerente2026!` | GERENTE | Escalón |
| `cajero` | `Cajero2026!` | CAJERO | Escalón (tiene una caja abierta en el seed) |
| `cajero2` | `Cajero2026!` | CAJERO | Santa Elena |

### Crear otro usuario

1. Como gerente, registrar al empleado en **Empleados → + Nuevo empleado**.
2. En SSMS:

```sql
USE LibertyTech;
SELECT id_empleado, nombre, apellido, cargo FROM Empleado;          -- buscar su id
INSERT INTO Usuario (id_empleado, usuario, clave_hash)
VALUES (5, N'nuevo_usuario', N'Contraseña2026!');                    -- usar su id
```

El rol y la sucursal se toman de la ficha del empleado.

## Roles y permisos

| Acción | Gerente | Cajero | Barista |
|---|:-:|:-:|:-:|
| Empleados y planillas | ✅ | ❌ | ❌ |
| Compras y proveedores | ✅ | ❌ | ❌ |
| Configurar insumos, productos y recetas | ✅ | ❌ | ❌ |
| Historial de turnos de caja y de ventas | ✅ | ❌ | ❌ |
| Abrir y cerrar caja, registrar ventas | ✅ | ✅ | ❌ |
| Consultar inventario y recetas | ✅ | ✅ (su sucursal) | ✅ (su sucursal) |

La protección real está en el backend (`backend/src/middlewares/auth.js`): sin sesión responde **401**, sin permiso **403**. El frontend (`utils/permisos.js`) solo muestra a cada rol sus pantallas.

## API

Todas las rutas empiezan con `/api`. Las protegidas requieren el encabezado `Authorization: Bearer <token>`, que devuelve el login.

| Módulo | Rutas |
|---|---|
| Autenticación | `POST /auth/login`, `GET /auth/perfil` |
| Sucursales | `GET /sucursales` |
| Productos | `GET /productos`, `POST /productos`, `PUT /productos/:id`, `PATCH /productos/:id/estado` |
| Inventario | `GET /inventario/estado`, `/alertas`, `/movimientos`, `/elaborados`, `/recetas/:idProducto` · `POST /inventario/insumos`, `/productos`, `/recetas/insumo` · `PUT /inventario/productos/:idProducto` · `PATCH /inventario/productos/:idProducto/desactivar` · `DELETE /inventario/recetas/insumo/:idReceta` |
| Compras | `GET /compras`, `POST /compras`, `PATCH /compras/:idCompra/pagar`, `GET /cuentas-por-pagar` |
| Proveedores | `GET /proveedores`, `POST /proveedores`, `PUT /proveedores/:idProveedor`, `DELETE /proveedores/:idProveedor` |
| Caja | `GET /caja`, `GET /caja/activa/:id_sucursal`, `POST /caja/abrir`, `PUT /caja/cerrar/:id_caja` |
| Ventas | `GET /ventas`, `GET /ventas/:id_venta`, `POST /ventas` |
| Empleados | `GET /empleados`, `GET /empleados/:id`, `POST /empleados`, `PUT /empleados/:id`, `PATCH /empleados/:id/estado`, `DELETE /empleados/:id` |
| Nómina | `POST /nomina/generar`, `GET /nomina`, `GET /nomina/:idPlanilla/empleado/:idEmpleado/boleta` |

## Pruebas automáticas

```bash
cd backend && node --test test/NominaService.test.js
cd frontend && node --test tests/posService.test.js
```

## Compilar para producción

```bash
cd frontend
npm run build      # genera frontend/dist
npm run preview    # sirve dist en http://localhost:4173 para probarla
```

## Problemas frecuentes

| Problema | Solución |
|---|---|
| `Could not connect` / `Failed to connect to 127.0.0.1:1433` | SQL Server no escucha en ese puerto: revisar el paso 2 y `DB_PORT` en `.env` |
| `Login failed for user 'sa'` | Contraseña incorrecta en `DB_PASSWORD` |
| `Invalid column name '…'` | La base es de una versión anterior: recrearla con `schema.sql` + `Seed.sql` |
| `Falta configurar JWT_SECRET` | Agregar `JWT_SECRET` y `JWT_EXPIRES` al `.env` y reiniciar el backend |
| `Error HTTP 502` en el navegador | El backend está apagado: `npm start` en `backend` |
| `Failed to resolve import "axios"` | Falta instalar dependencias: `npm install` en `frontend` |
| `git pull` se cancela por `package-lock.json` | `git restore frontend/package-lock.json` y volver a hacer pull |

## Flujo de trabajo en Git

`feature/…` o `fix/…` → Pull Request → `develop` → `main` (versión entregable).
Después de cada `git pull`, si cambió algún `package.json`, ejecutar `npm install` en esa carpeta.

## Equipo

Proyecto desarrollado por el equipo LibertyTech (8 integrantes). Se utilizaron herramientas de IA como apoyo, declaradas en la bibliografía de la investigación según las indicaciones del proyecto.
