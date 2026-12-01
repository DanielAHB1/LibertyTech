const express = require('express');
const cors = require('cors');
const { getPool } = require('./config/db');
const cajaRoutes = require('./routes/CajaRoutes');
const VentasRoutes = require('./routes/VentasRoutes');
const InventarioRoutes = require('./routes/InventarioRoutes');
const productosRoutes = require('./routes/ProductosRoutes');
const nominaRoutes = require('./routes/NominaRoutes');
const empleadosRoutes = require('./routes/EmpleadosRoutes');
const comprasRoutes = require('./routes/ComprasyProveedoresRoutes');

const authRoutes = require('./routes/AuthRoutes');
const sucursalesRoutes = require('./routes/SucursalesRoutes');
const { verificarToken, permitirRoles } = require('./middlewares/auth');

const app = express();
app.use(cors());
app.use(express.json());


app.get('/api/prueba', verificarToken, permitirRoles('GERENTE'), async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query('SELECT id_sucursal, nombre, correlativo_fcf, correlativo_ccf FROM Sucursal');

    res.json({
      ok: true,
      mensaje: 'Conexión activa con LibertyTech',
      sucursales: result.recordset,
    });
  } catch (error) {
    console.error('Error en la prueba de conexión:', error.message);
    res.status(500).json({
      ok: false,
      mensaje: 'Error al consultar SQL Server',
    });
  }
});

app.use('/api/caja', cajaRoutes);
app.use('/api/ventas', verificarToken, permitirRoles('GERENTE', 'CAJERO'), VentasRoutes); // requiere sesión iniciada
app.use('/api/inventario', InventarioRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/nomina', verificarToken, permitirRoles('GERENTE'), nominaRoutes); // solo gerente
app.use('/api/empleados', verificarToken, permitirRoles('GERENTE'), empleadosRoutes); // solo gerente
app.use('/api', comprasRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/sucursales', sucursalesRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});