
USE LibertyTech;
GO

-- 1. Verificar y crear el detalle de planilla
IF OBJECT_ID('dbo.Detalle_Planilla', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Detalle_Planilla (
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
            REFERENCES dbo.Planilla(id_planilla),

        CONSTRAINT FK_Detalle_Planilla_Empleado
            FOREIGN KEY (id_empleado)
            REFERENCES dbo.Empleado(id_empleado),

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
END;
GO

-- 2. Verificar y crear el historial del ISR
IF OBJECT_ID('dbo.Historial_ISR', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Historial_ISR (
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
            REFERENCES dbo.Detalle_Planilla(id_detalle_planilla),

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
END;
GO

-- 3. Comprobar las tablas creadas
SELECT
    TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_NAME IN ('Detalle_Planilla', 'Historial_ISR');
GO
