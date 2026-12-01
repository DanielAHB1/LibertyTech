
-- Opciones requeridas para indices filtrados.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
GO

USE LibertyTech;
GO

-- 1. SUCURSALES
INSERT INTO Sucursal (nombre, direccion, telefono, correlativo_fcf, correlativo_ccf) VALUES
(N'Sucursal Escalón', N'Paseo General Escalón, San Salvador', N'2263-1001', 2, 1),
(N'Sucursal Santa Elena', N'Blvd. Santa Elena, Antiguo Cuscatlán', N'2245-2002', 0, 0);
GO

-- 2. EMPLEADOS (RRHH, empleados)
INSERT INTO Empleado (id_sucursal, nombre, apellido, cargo, dui, salario_mensual) VALUES
(1, N'Carlos Andrés', N'Méndez Rivera', N'GERENTE', N'04589123-4', 1200.00),
(1, N'Valeria Sofía', N'López Castro', N'CAJERO', N'05123456-7', 550.00),
(1, N'Diego Alejandro', N'Gómez Pérez', N'BARISTA', N'05897412-1', 500.00),
(2, N'Andrea María', N'Hernández Cruz', N'CAJERO', N'06123987-0', 550.00);
GO

-- 3. PROVEEDORES
INSERT INTO Proveedores (empresa, telefono, nrc, nit, dias_credito) VALUES
(N'Beneficio Café de Altura S.A. de C.V.', N'2288-9900', N'198452-0', N'0614-050410-105-1', 30),
(N'Lácteos y Derivados del Sur S.A. de C.V.', N'2277-4411', N'205412-8', N'0614-180912-102-3', 15),
(N'Empaques Ecológicos SV S.A. de C.V.', N'2255-8833', N'219874-5', N'0614-290315-104-7', 15);
GO

-- 4. COMPRAS Y RELACIÓN PROVEEDOR_COMPRAS
INSERT INTO Compras (numero_factura, fecha_compra, fecha_vencimiento, estado_pago, total) VALUES
(N'FAC-PROV-001', '2026-11-01', '2026-12-01', N'PENDIENTE', 125.00),
(N'FAC-PROV-002', '2026-11-05', '2026-11-20', N'PAGADA', 30.00);
GO

INSERT INTO Proveedor_Compras (id_proveedor, id_compra) VALUES
(1, 1),
(2, 2);
GO

-- 5. PRODUCTOS SUCURSAL 1 (Insumos [ID 1-13], Elaborados [ID 14-25], Reventa [ID 26-28])
INSERT INTO Productos (id_sucursal, id_compra, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo) VALUES
(1, 1,    N'Café de especialidad en grano', N'INSUMO', 0.00, N'g',      0.0250,  5000.000, 1000.000), 
(1, 2,    N'Leche entera',                  N'INSUMO', 0.00, N'ml',     0.0015, 20000.000, 4000.000), 
(1, NULL, N'Vaso térmico 16oz',             N'INSUMO', 0.00, N'unidad', 0.1200,   300.000,   50.000), 
(1, NULL, N'Tapadera 16oz',                 N'INSUMO', 0.00, N'unidad', 0.0500,   300.000,   50.000), 
(1, NULL, N'Viñeta marca Orígenes',         N'INSUMO', 0.00, N'unidad', 0.0300,   500.000,  100.000), 
(1, NULL, N'Vaso térmico 12oz',             N'INSUMO', 0.00, N'unidad', 0.1000,   300.000,   50.000), 
(1, NULL, N'Tapadera 12oz',                 N'INSUMO', 0.00, N'unidad', 0.0450,   300.000,   50.000), 
(1, NULL, N'Jarabe de vainilla',            N'INSUMO', 0.00, N'ml',     0.0150,  2000.000,  400.000), 
(1, NULL, N'Chocolate en polvo',            N'INSUMO', 0.00, N'g',      0.0180,  2000.000,  400.000), 
(1, NULL, N'Hielo en cubos',                N'INSUMO', 0.00, N'g',      0.0005, 10000.000, 2000.000), 
(1, NULL, N'Masa de hojaldre',              N'INSUMO', 0.00, N'g',      0.0120,  5000.000, 1000.000), 
(1, NULL, N'Mezcla muffin arándanos',       N'INSUMO', 0.00, N'g',      0.0140,  5000.000, 1000.000), 
(1, NULL, N'Salsa de caramelo',             N'INSUMO', 0.00, N'ml',     0.0160,   350.000,  400.000), 

-- 12 Productos elaborados Sucursal 1 (ID 14-25)
(1, NULL, N'Latte Grande',                  N'ELABORADO', 3.75, N'unidad', 0.8500, 0.000, 0.000), 
(1, NULL, N'Latte Mediano',                 N'ELABORADO', 3.25, N'unidad', 0.7000, 0.000, 0.000), 
(1, NULL, N'Cappuccino Grande',             N'ELABORADO', 3.75, N'unidad', 0.8000, 0.000, 0.000), 
(1, NULL, N'Americano 12oz',                N'ELABORADO', 2.50, N'unidad', 0.5000, 0.000, 0.000), 
(1, NULL, N'Espresso Doble',                N'ELABORADO', 2.25, N'unidad', 0.5500, 0.000, 0.000), 
(1, NULL, N'Mocha Grande',                  N'ELABORADO', 4.25, N'unidad', 1.1000, 0.000, 0.000), 
(1, NULL, N'Caramel Macchiato',             N'ELABORADO', 4.50, N'unidad', 1.1500, 0.000, 0.000), 
(1, NULL, N'Iced Latte 16oz',               N'ELABORADO', 4.00, N'unidad', 0.9000, 0.000, 0.000), 
(1, NULL, N'Frappé de Café 16oz',           N'ELABORADO', 4.50, N'unidad', 1.0500, 0.000, 0.000), 
(1, NULL, N'Chocolate Caliente 12oz',       N'ELABORADO', 3.50, N'unidad', 0.9500, 0.000, 0.000), 
(1, NULL, N'Croissant de Mantequilla',      N'ELABORADO', 2.75, N'unidad', 1.3200, 0.000, 0.000), 
(1, NULL, N'Muffin de Arándanos',           N'ELABORADO', 2.50, N'unidad', 1.6800, 0.000, 0.000), 

-- Productos de reventa Sucursal 1 (ID 26-28)
(1, NULL, N'Bolsa Café Molido 340g',        N'REVENTA', 9.50, N'unidad', 5.5000, 40.000, 10.000), 
(1, NULL, N'Botella de Agua 600ml',         N'REVENTA', 1.25, N'unidad', 0.4500, 60.000, 15.000), 
(1, NULL, N'Galleta de Chispas Empacada',   N'REVENTA', 1.75, N'unidad', 0.7500,  8.000, 10.000),

-- 5B. PRODUCTOS SUCURSAL 2 - SANTA ELENA (Insumos [ID 29-41], Elaborados [ID 42-53], Reventa [ID 54-56])
(2, NULL, N'Café de especialidad en grano', N'INSUMO', 0.00, N'g',      0.0250,  4000.000, 1000.000), 
(2, NULL, N'Leche entera',                  N'INSUMO', 0.00, N'ml',     0.0015, 15000.000, 3500.000), 
(2, NULL, N'Vaso térmico 16oz',             N'INSUMO', 0.00, N'unidad', 0.1200,   250.000,   50.000), 
(2, NULL, N'Tapadera 16oz',                 N'INSUMO', 0.00, N'unidad', 0.0500,   250.000,   50.000), 
(2, NULL, N'Viñeta marca Orígenes',         N'INSUMO', 0.00, N'unidad', 0.0300,   400.000,  100.000), 
(2, NULL, N'Vaso térmico 12oz',             N'INSUMO', 0.00, N'unidad', 0.1000,   250.000,   50.000), 
(2, NULL, N'Tapadera 12oz',                 N'INSUMO', 0.00, N'unidad', 0.0450,   250.000,   50.000), 
(2, NULL, N'Jarabe de vainilla',            N'INSUMO', 0.00, N'ml',     0.0150,  1500.000,  350.000), 
(2, NULL, N'Chocolate en polvo',            N'INSUMO', 0.00, N'g',      0.0180,  1500.000,  350.000), 
(2, NULL, N'Hielo en cubos',                N'INSUMO', 0.00, N'g',      0.0005,  8000.000, 1500.000), 
(2, NULL, N'Masa de hojaldre',              N'INSUMO', 0.00, N'g',      0.0120,  3500.000,  800.000), 
(2, NULL, N'Mezcla muffin arándanos',       N'INSUMO', 0.00, N'g',      0.0140,  3500.000,  800.000), 
(2, NULL, N'Salsa de caramelo',             N'INSUMO', 0.00, N'ml',     0.0160,  1200.000,  300.000), 

-- 12 Productos elaborados Sucursal 2 (ID 42-53)
(2, NULL, N'Latte Grande',                  N'ELABORADO', 3.75, N'unidad', 0.8500, 0.000, 0.000), 
(2, NULL, N'Latte Mediano',                 N'ELABORADO', 3.25, N'unidad', 0.7000, 0.000, 0.000), 
(2, NULL, N'Cappuccino Grande',             N'ELABORADO', 3.75, N'unidad', 0.8000, 0.000, 0.000), 
(2, NULL, N'Americano 12oz',                N'ELABORADO', 2.50, N'unidad', 0.5000, 0.000, 0.000), 
(2, NULL, N'Espresso Doble',                N'ELABORADO', 2.25, N'unidad', 0.5500, 0.000, 0.000), 
(2, NULL, N'Mocha Grande',                  N'ELABORADO', 4.25, N'unidad', 1.1000, 0.000, 0.000), 
(2, NULL, N'Caramel Macchiato',             N'ELABORADO', 4.50, N'unidad', 1.1500, 0.000, 0.000), 
(2, NULL, N'Iced Latte 16oz',               N'ELABORADO', 4.00, N'unidad', 0.9000, 0.000, 0.000), 
(2, NULL, N'Frappé de Café 16oz',           N'ELABORADO', 4.50, N'unidad', 1.0500, 0.000, 0.000), 
(2, NULL, N'Chocolate Caliente 12oz',       N'ELABORADO', 3.50, N'unidad', 0.9500, 0.000, 0.000), 
(2, NULL, N'Croissant de Mantequilla',      N'ELABORADO', 2.75, N'unidad', 1.3200, 0.000, 0.000), 
(2, NULL, N'Muffin de Arándanos',           N'ELABORADO', 2.50, N'unidad', 1.6800, 0.000, 0.000), 

-- Productos de reventa Sucursal 2 (ID 54-56)
(2, NULL, N'Bolsa Café Molido 340g',        N'REVENTA', 9.50, N'unidad', 5.5000, 30.000, 10.000), 
(2, NULL, N'Botella de Agua 600ml',         N'REVENTA', 1.25, N'unidad', 0.4500, 50.000, 15.000), 
(2, NULL, N'Galleta de Chispas Empacada',   N'REVENTA', 1.75, N'unidad', 0.7500, 25.000, 10.000);
GO

-- 6. RECETAS SUCURSAL 1 (ID 14-25 con insumos 1-13)
INSERT INTO Recetas (id_producto_elaborado, id_insumo, cantidad_requerida) VALUES
(14, 1, 18.000), (14, 2, 250.000), (14, 3, 1.000), (14, 4, 1.000), (14, 5, 1.000),
(15, 1, 14.000), (15, 2, 180.000), (15, 6, 1.000), (15, 7, 1.000), (15, 5, 1.000),
(16, 1, 18.000), (16, 2, 200.000), (16, 3, 1.000), (16, 4, 1.000), (16, 5, 1.000),
(17, 1, 14.000), (17, 6, 1.000), (17, 7, 1.000), (17, 5, 1.000),
(18, 1, 18.000), (18, 6, 1.000), (18, 5, 1.000),
(19, 1, 18.000), (19, 2, 220.000), (19, 9, 25.000), (19, 3, 1.000), (19, 4, 1.000), (19, 5, 1.000),
(20, 1, 18.000), (20, 2, 220.000), (20, 13, 20.000), (20, 3, 1.000), (20, 4, 1.000), (20, 5, 1.000),
(21, 1, 18.000), (21, 2, 200.000), (21, 10, 120.000), (21, 3, 1.000), (21, 4, 1.000), (21, 5, 1.000),
(22, 1, 18.000), (22, 2, 150.000), (22, 10, 180.000), (22, 8, 20.000), (22, 3, 1.000), (22, 4, 1.000), (22, 5, 1.000),
(23, 2, 220.000), (23, 9, 30.000), (23, 6, 1.000), (23, 7, 1.000), (23, 5, 1.000),
(24, 11, 110.000),
(25, 12, 120.000),

-- RECETAS SUCURSAL 2 (ID 42-53 con insumos 29-41)
(42, 29, 18.000), (42, 30, 250.000), (42, 31, 1.000), (42, 32, 1.000), (42, 33, 1.000),
(43, 29, 14.000), (43, 30, 180.000), (43, 34, 1.000), (43, 35, 1.000), (43, 33, 1.000),
(44, 29, 18.000), (44, 30, 200.000), (44, 31, 1.000), (44, 32, 1.000), (44, 33, 1.000),
(45, 29, 14.000), (45, 34, 1.000), (45, 35, 1.000), (45, 33, 1.000),
(46, 29, 18.000), (46, 34, 1.000), (46, 33, 1.000),
(47, 29, 18.000), (47, 30, 220.000), (47, 37, 25.000), (47, 31, 1.000), (47, 32, 1.000), (47, 33, 1.000),
(48, 29, 18.000), (48, 30, 220.000), (48, 41, 20.000), (48, 31, 1.000), (48, 32, 1.000), (48, 33, 1.000),
(49, 29, 18.000), (49, 30, 200.000), (49, 38, 120.000), (49, 31, 1.000), (49, 32, 1.000), (49, 33, 1.000),
(50, 29, 18.000), (50, 30, 150.000), (50, 38, 180.000), (50, 36, 20.000), (50, 31, 1.000), (50, 32, 1.000), (50, 33, 1.000),
(51, 30, 220.000), (51, 37, 30.000), (51, 34, 1.000), (51, 35, 1.000), (51, 33, 1.000),
(52, 39, 110.000),
(53, 40, 120.000);
GO

-- 7. CAJA con turno abierto para probar
INSERT INTO Caja (id_sucursal, id_empleado, monto_inicial, total_efectivo, total_tarjeta, total_bitcoin, estado) VALUES
(1, 2, 100.00, 7.50, 9.50, 4.25, N'ABIERTA');
GO

-- 8. VENTAS DE PRUEBA
INSERT INTO Venta (id_sucursal, id_empleado, id_caja, tipo_comprobante, numero_correlativo, nombre_cliente, nit, nrc, metodo_pago, subtotal, iva_13, total, detalle_json) VALUES
(1, 2, 1, N'FCF', 1, N'Consumidor Final', NULL, NULL, N'EFECTIVO', 6.64, 0.86, 7.50, N'[{"id_producto": 14, "nombre": "Latte Grande", "tipo": "ELABORADO", "cantidad": 2, "precio": 3.75, "subtotal": 7.5}]'),
(1, 2, 1, N'CCF', 1, N'Inversiones Tecnológicas S.A. de C.V.', N'0614-120518-104-9', N'284512-3', N'TARJETA', 8.41, 1.09, 9.50, N'[{"id_producto": 26, "nombre": "Bolsa Café Molido 340g", "tipo": "REVENTA", "cantidad": 1, "precio": 9.5, "subtotal": 9.5}]'),
(1, 2, 1, N'FCF', 2, N'Consumidor Final', NULL, NULL, N'BITCOIN', 3.76, 0.49, 4.25, N'[{"id_producto": 19, "nombre": "Mocha Grande", "tipo": "ELABORADO", "cantidad": 1, "precio": 4.25, "subtotal": 4.25}]');
GO


-- 9. PLANILLA QUINCENAL 
INSERT INTO Planilla (
    id_sucursal,
    periodo_inicio,
    periodo_fin,
    fecha_pago,
    total,
    boletas_json
)
VALUES (
    1,
    '2026-11-01',
    '2026-11-15',
    '2026-11-15',
    963.90,
    N'[
        {
            "id_empleado": 1,
            "nombre": "Carlos Andrés Méndez Rivera",
            "cargo": "GERENTE",
            "dui": "04589123-4",
            "salario_mensual": 1200.00,
            "salario_bruto": 600.00,
            "renta_gravada": 541.50,
            "deducciones": {
                "isss": 15.00,
                "afp": 43.50,
                "isr": 48.78,
                "total": 107.28
            },
            "salario_neto": 492.72
        },
        {
            "id_empleado": 2,
            "nombre": "Valeria Sofía López Castro",
            "cargo": "CAJERO",
            "dui": "05123456-7",
            "salario_mensual": 550.00,
            "salario_bruto": 275.00,
            "renta_gravada": 246.81,
            "deducciones": {
                "isss": 8.25,
                "afp": 19.94,
                "isr": 0.00,
                "total": 28.19
            },
            "salario_neto": 246.81
        },
        {
            "id_empleado": 3,
            "nombre": "Diego Alejandro Gómez Pérez",
            "cargo": "BARISTA",
            "dui": "05897412-1",
            "salario_mensual": 500.00,
            "salario_bruto": 250.00,
            "renta_gravada": 224.37,
            "deducciones": {
                "isss": 7.50,
                "afp": 18.13,
                "isr": 0.00,
                "total": 25.63
            },
            "salario_neto": 224.37
        }
    ]'
);
GO

-- 10. USUARIOS DE PRUEBA
INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES
(1, N'gerente', N'scrypt$32768$8$1$jo-sKK_qrq30PtQzdK04cQ$JGzmBejABUSZ3lsLbcDeJAQkjeMneYNOtPxuO8TZHCOhAgheK1sPYy2_OpoWiXWSo90t-Dnix_b_8RSvn6E2yA'),
(2, N'cajero',  N'scrypt$32768$8$1$5P_3uDIm30ZURaCi8qWDHw$2l-iOjPJF3TcBaGSeGoBLADgL0g9-RWyXw0EuBf-Zpf8XpuzCBr7Dd9jrvtVmcUVXo7F9N9d9jgHkvah8U0E7Q'),
(4, N'cajero2', N'scrypt$32768$8$1$GsrWcMvv12dvGu9jlgj6FA$wmFdoyXKTklgC3QIiWl1_znwpbe_vJsUNEEj2m8tQwSsMxZrZ_m6f483L8RH-t39d9qTv0YXcLdD5lIKZaWN3Q');
GO