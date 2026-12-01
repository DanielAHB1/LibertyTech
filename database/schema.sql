
-- Opciones requeridas para indices filtrados.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
GO


IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'LibertyTech')
BEGIN
    CREATE DATABASE LibertyTech;
END
GO

USE LibertyTech;
GO

-- 1. SUCURSALES
CREATE TABLE Sucursal (
    id_sucursal INT IDENTITY(1,1) PRIMARY KEY,
    nombre NVARCHAR(100) NOT NULL,
    direccion NVARCHAR(255) NOT NULL,
    telefono NVARCHAR(20) NULL,
    correlativo_fcf INT NOT NULL DEFAULT 0,
    correlativo_ccf INT NOT NULL DEFAULT 0
);
GO

-- 2. EMPLEADOS
CREATE TABLE Empleado (
    id_empleado INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NOT NULL,
    nombre NVARCHAR(100) NOT NULL,
    apellido NVARCHAR(100) NOT NULL,
    cargo NVARCHAR(30) NOT NULL
        CHECK (cargo IN ('GERENTE', 'BARISTA', 'CAJERO')),
    dui NVARCHAR(10) NOT NULL UNIQUE,
    salario_mensual DECIMAL(10, 2) NOT NULL
        CHECK (salario_mensual >= 0),
    activo BIT NOT NULL
        CONSTRAINT DF_Empleado_activo DEFAULT (1),
    -- Un empleado eliminado se oculta del sistema, pero se conserva para el historial.
    eliminado BIT NOT NULL
        CONSTRAINT DF_Empleado_eliminado DEFAULT (0),
    CONSTRAINT FK_Empleado_Sucursal
        FOREIGN KEY (id_sucursal)
        REFERENCES Sucursal(id_sucursal)
);
GO

-- 3. CAJA
CREATE TABLE Caja (
    id_caja INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NOT NULL,
    id_empleado INT NOT NULL,
    monto_inicial DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    monto_final DECIMAL(10, 2) NULL,
    hora_apertura DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    hora_cierre DATETIME2 NULL,
    total_efectivo DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total_tarjeta DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total_bitcoin DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    diferencia DECIMAL(10, 2) NULL,
    estado NVARCHAR(15) NOT NULL DEFAULT 'ABIERTA'
        CHECK (estado IN ('ABIERTA', 'CERRADA')),
    CONSTRAINT FK_Caja_Sucursal
        FOREIGN KEY (id_sucursal) REFERENCES Sucursal(id_sucursal),
    CONSTRAINT FK_Caja_Empleado
        FOREIGN KEY (id_empleado) REFERENCES Empleado(id_empleado)
);
GO

-- 4. VENTAS
CREATE TABLE Venta (
    id_venta INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NOT NULL,
    id_empleado INT NOT NULL,
    id_caja INT NOT NULL,
    fecha DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    tipo_comprobante NVARCHAR(10) NOT NULL
        CHECK (tipo_comprobante IN ('FCF', 'CCF')),
    numero_correlativo INT NOT NULL,
    nombre_cliente NVARCHAR(150) NOT NULL DEFAULT 'Consumidor Final',
    nit NVARCHAR(17) NULL,
    nrc NVARCHAR(20) NULL,
    metodo_pago NVARCHAR(20) NOT NULL
        CHECK (metodo_pago IN ('EFECTIVO', 'TARJETA', 'BITCOIN')),
    subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    iva_13 DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total DECIMAL(10, 2) NOT NULL,
    detalle_json NVARCHAR(MAX) NOT NULL
        CHECK (ISJSON(detalle_json) = 1),
    CONSTRAINT UQ_Venta_Correlativo
        UNIQUE (id_sucursal, tipo_comprobante, numero_correlativo),
    CONSTRAINT FK_Venta_Sucursal
        FOREIGN KEY (id_sucursal) REFERENCES Sucursal(id_sucursal),
    CONSTRAINT FK_Venta_Empleado
        FOREIGN KEY (id_empleado) REFERENCES Empleado(id_empleado),
    CONSTRAINT FK_Venta_Caja
        FOREIGN KEY (id_caja) REFERENCES Caja(id_caja)
);
GO

-- 5. PLANILLA
CREATE TABLE Planilla (
    id_planilla INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NOT NULL,
    periodo_inicio DATE NOT NULL,
    periodo_fin DATE NOT NULL,
    fecha_pago DATE NOT NULL,
    total DECIMAL(10, 2) NOT NULL,
    boletas_json NVARCHAR(MAX) NULL
        CHECK (boletas_json IS NULL OR ISJSON(boletas_json) = 1),
    CONSTRAINT FK_Planilla_Sucursal
        FOREIGN KEY (id_sucursal) REFERENCES Sucursal(id_sucursal)
);
GO

-- 6. DETALLE DE PLANILLA POR EMPLEADO
CREATE TABLE Detalle_Planilla (
    id_detalle_planilla INT IDENTITY(1,1) PRIMARY KEY,
    id_planilla INT NOT NULL,
    id_empleado INT NOT NULL,
    salario_bruto DECIMAL(10,2) NOT NULL,
    renta_gravada DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    isss DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    afp DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    isr DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_deducciones DECIMAL(10,2) NOT NULL,
    salario_neto DECIMAL(10,2) NOT NULL,

    CONSTRAINT UQ_Detalle_Planilla_Empleado
        UNIQUE (id_planilla, id_empleado),

    CONSTRAINT FK_Detalle_Planilla_Planilla
        FOREIGN KEY (id_planilla)
        REFERENCES Planilla(id_planilla),

    CONSTRAINT FK_Detalle_Planilla_Empleado
        FOREIGN KEY (id_empleado)
        REFERENCES Empleado(id_empleado),

    CONSTRAINT CK_Detalle_Planilla_Montos
        CHECK (
            salario_bruto >= 0 AND
            renta_gravada >= 0 AND
            isss >= 0 AND
            afp >= 0 AND
            isr >= 0 AND
            total_deducciones >= 0 AND
            salario_neto >= 0
        )
);
GO

-- 7. HISTORIAL DE RETENCIONES DEL ISR
CREATE TABLE Historial_ISR (
    id_historial_isr INT IDENTITY(1,1) PRIMARY KEY,
    id_detalle_planilla INT NOT NULL,
    anio_fiscal INT NOT NULL,
    tipo_calculo NVARCHAR(15) NOT NULL,
    remuneracion_gravada_acumulada DECIMAL(12,2) NOT NULL,
    isr_determinado_acumulado DECIMAL(12,2) NOT NULL,
    isr_retenido_previamente DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    ajuste_isr DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    fecha_calculo DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),

    CONSTRAINT FK_Historial_ISR_Detalle
        FOREIGN KEY (id_detalle_planilla)
        REFERENCES Detalle_Planilla(id_detalle_planilla),

    CONSTRAINT CK_Historial_ISR_Tipo
        CHECK (
            tipo_calculo IN ('QUINCENAL', 'JUNIO', 'DICIEMBRE')
        ),

    CONSTRAINT CK_Historial_ISR_Montos
        CHECK (
            remuneracion_gravada_acumulada >= 0 AND
            isr_determinado_acumulado >= 0 AND
            isr_retenido_previamente >= 0
        ),

    CONSTRAINT UQ_Historial_ISR_Calculo
        UNIQUE (id_detalle_planilla, tipo_calculo)
);
GO

-- 8. PROVEEDORES
CREATE TABLE Proveedores (
    id_proveedor INT IDENTITY(1,1) PRIMARY KEY,
    empresa NVARCHAR(150) NOT NULL,
    telefono NVARCHAR(20) NULL,
    nrc NVARCHAR(20) NULL,
    nit NVARCHAR(17) NOT NULL UNIQUE,
    dias_credito INT NOT NULL DEFAULT 0
);
GO

-- 9. COMPRAS
CREATE TABLE Compras (
    id_compra INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NULL REFERENCES dbo.Sucursal(id_sucursal),
    numero_factura NVARCHAR(50) NOT NULL,
    fecha_compra DATE NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    fecha_vencimiento DATE NOT NULL,
    estado_pago NVARCHAR(15) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado_pago IN ('PENDIENTE', 'PAGADA')),
    total DECIMAL(10, 2) NOT NULL
);
GO

-- 10. RELACIÓN PROVEEDOR_COMPRAS
CREATE TABLE Proveedor_Compras (
    id_proveedor_compra INT IDENTITY(1,1) PRIMARY KEY,
    id_proveedor INT NOT NULL,
    id_compra INT NOT NULL,
    CONSTRAINT UQ_Proveedor_Compra
        UNIQUE (id_proveedor, id_compra),
    CONSTRAINT FK_ProvComp_Proveedor
        FOREIGN KEY (id_proveedor) REFERENCES Proveedores(id_proveedor),
    CONSTRAINT FK_ProvComp_Compra
        FOREIGN KEY (id_compra) REFERENCES Compras(id_compra)
);
GO

-- 11. PRODUCTOS
CREATE TABLE Productos (
    id_producto INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NOT NULL,
    id_compra INT NULL,
    nombre NVARCHAR(120) NOT NULL,
    tipo NVARCHAR(15) NOT NULL
        CHECK (tipo IN ('INSUMO', 'ELABORADO', 'REVENTA')),
    precio DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    unidad NVARCHAR(15) NOT NULL DEFAULT 'unidad',
    costo_unitario DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
    stock_actual DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    stock_minimo DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    activo BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_Productos_Sucursal
        FOREIGN KEY (id_sucursal) REFERENCES Sucursal(id_sucursal),
    CONSTRAINT FK_Productos_Compras
        FOREIGN KEY (id_compra) REFERENCES Compras(id_compra)
);
GO

-- Detalle histórico de facturas nuevas de compra.
CREATE TABLE dbo.Detalle_Compra (
    id_detalle_compra INT IDENTITY(1,1) PRIMARY KEY,
    id_compra INT NOT NULL REFERENCES dbo.Compras(id_compra),
    id_producto INT NOT NULL REFERENCES dbo.Productos(id_producto),
    nombre_producto NVARCHAR(120) NOT NULL,
    unidad NVARCHAR(15) NOT NULL,
    cantidad DECIMAL(12,3) NOT NULL CHECK (cantidad > 0),
    costo_unitario DECIMAL(10,4) NOT NULL CHECK (costo_unitario >= 0),
    subtotal DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0)
);
GO

-- 12. MOVIMIENTOS DE INVENTARIO
CREATE TABLE Movimientos_Inventario (
    id_movimiento INT IDENTITY(1,1) PRIMARY KEY,
    id_sucursal INT NOT NULL,
    id_producto INT NOT NULL,
    tipo_movimiento NVARCHAR(20) NOT NULL
        CHECK (tipo_movimiento IN ('ENTRADA', 'VENTA', 'AJUSTE', 'MERMA')),
    cantidad DECIMAL(12, 3) NOT NULL,
    stock_anterior DECIMAL(12, 3) NOT NULL,
    stock_nuevo DECIMAL(12, 3) NOT NULL,
    referencia NVARCHAR(150) NULL,
    fecha DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_MovInv_Sucursal
        FOREIGN KEY (id_sucursal) REFERENCES Sucursal(id_sucursal),
    CONSTRAINT FK_MovInv_Producto
        FOREIGN KEY (id_producto) REFERENCES Productos(id_producto)
);
GO

-- 13. RECETAS
CREATE TABLE Recetas (
    id_receta INT IDENTITY(1,1) PRIMARY KEY,
    id_producto_elaborado INT NOT NULL,
    id_insumo INT NOT NULL,
    cantidad_requerida DECIMAL(10, 3) NOT NULL
        CHECK (cantidad_requerida > 0),
    CONSTRAINT UQ_Receta_Producto_Insumo
        UNIQUE (id_producto_elaborado, id_insumo),
    CONSTRAINT FK_Recetas_ProductoElaborado
        FOREIGN KEY (id_producto_elaborado) REFERENCES Productos(id_producto),
    CONSTRAINT FK_Recetas_Insumo
        FOREIGN KEY (id_insumo) REFERENCES Productos(id_producto)
);
GO

-- 14. USUARIOS DEL SISTEMA
CREATE TABLE Usuario (
    id_usuario INT IDENTITY(1,1) PRIMARY KEY,
    id_empleado INT NOT NULL UNIQUE,
    usuario NVARCHAR(50) NOT NULL UNIQUE,
    clave_hash NVARCHAR(255) NOT NULL,
    activo BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_Usuario_Empleado
        FOREIGN KEY (id_empleado) REFERENCES Empleado(id_empleado)
);
GO

-- 15. CAMPOS ADICIONALES DE CAJA
ALTER TABLE Caja
ADD efectivo_reportado DECIMAL(10, 2) NULL,
    tarjeta_reportada DECIMAL(10, 2) NULL,
    bitcoin_reportado DECIMAL(10, 2) NULL;
GO

-- 16. ÍNDICE PARA EVITAR MÁS DE UNA CAJA ABIERTA POR SUCURSAL
CREATE UNIQUE INDEX UX_Caja_Abierta_Por_Sucursal
ON Caja (id_sucursal)
WHERE estado = 'ABIERTA';
GO
