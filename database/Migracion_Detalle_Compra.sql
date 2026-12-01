USE LibertyTech;
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF COL_LENGTH('dbo.Compras', 'id_sucursal') IS NULL
        ALTER TABLE dbo.Compras ADD id_sucursal INT NULL REFERENCES dbo.Sucursal(id_sucursal);
    IF OBJECT_ID('dbo.Detalle_Compra', 'U') IS NULL
    BEGIN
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
    END;
    COMMIT;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    THROW;
END CATCH;
GO
-- Las facturas anteriores conservan su información; no se inventan detalles ni sucursales.
