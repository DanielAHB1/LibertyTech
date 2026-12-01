USE LibertyTech;
GO

IF COL_LENGTH('dbo.Empleado', 'activo') IS NULL
BEGIN
    ALTER TABLE dbo.Empleado
    ADD activo BIT NOT NULL
        CONSTRAINT DF_Empleado_activo DEFAULT (1) WITH VALUES;
END;
GO