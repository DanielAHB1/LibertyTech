
-- Opciones requeridas para indices filtrados.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
GO

-- Actualiza instalaciones antiguas sin recrear la base ni borrar información.
USE LibertyTech;
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF COL_LENGTH('dbo.Productos', 'activo') IS NULL
        ALTER TABLE dbo.Productos ADD activo BIT NOT NULL DEFAULT (1) WITH VALUES;
    IF COL_LENGTH('dbo.Caja', 'efectivo_reportado') IS NULL
        ALTER TABLE dbo.Caja ADD efectivo_reportado DECIMAL(10,2) NULL;
    IF COL_LENGTH('dbo.Caja', 'tarjeta_reportada') IS NULL
        ALTER TABLE dbo.Caja ADD tarjeta_reportada DECIMAL(10,2) NULL;
    IF COL_LENGTH('dbo.Caja', 'bitcoin_reportado') IS NULL
        ALTER TABLE dbo.Caja ADD bitcoin_reportado DECIMAL(10,2) NULL;

    IF OBJECT_ID('dbo.Movimientos_Inventario', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.Movimientos_Inventario (
            id_movimiento INT IDENTITY(1,1) PRIMARY KEY,
            id_sucursal INT NOT NULL REFERENCES dbo.Sucursal(id_sucursal),
            id_producto INT NOT NULL REFERENCES dbo.Productos(id_producto),
            tipo_movimiento NVARCHAR(20) NOT NULL CHECK (tipo_movimiento IN ('ENTRADA', 'VENTA', 'AJUSTE', 'MERMA')),
            cantidad DECIMAL(12,3) NOT NULL,
            stock_anterior DECIMAL(12,3) NOT NULL,
            stock_nuevo DECIMAL(12,3) NOT NULL,
            referencia NVARCHAR(150) NULL,
            fecha DATETIME2 NOT NULL DEFAULT SYSDATETIME()
        );
    END;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Caja') AND name = 'UX_Caja_Abierta_Por_Sucursal')
    BEGIN
        IF EXISTS (SELECT id_sucursal FROM dbo.Caja WHERE estado = 'ABIERTA' GROUP BY id_sucursal HAVING COUNT(*) > 1)
            THROW 50001, 'Existen cajas abiertas duplicadas. Revisar y cuadrar los turnos antes de migrar.', 1;
        CREATE UNIQUE INDEX UX_Caja_Abierta_Por_Sucursal ON dbo.Caja(id_sucursal) WHERE estado = 'ABIERTA';
    END;
    COMMIT;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    THROW;
END CATCH;
GO
