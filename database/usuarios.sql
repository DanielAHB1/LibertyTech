-- Agrega el login a una base LibertyTech que YA existe, sin borrar datos.
-- Úsalo solo si no quieres volver a ejecutar schema.sql + Seed.sql.
-- Se puede ejecutar varias veces sin error.
USE LibertyTech;
GO

IF OBJECT_ID(N'dbo.Usuario', N'U') IS NULL
BEGIN
    CREATE TABLE Usuario (
        id_usuario INT IDENTITY(1,1) PRIMARY KEY,
        id_empleado INT NOT NULL UNIQUE,
        usuario NVARCHAR(50) NOT NULL UNIQUE,
        clave_hash NVARCHAR(255) NOT NULL,
        activo BIT NOT NULL DEFAULT 1,
        CONSTRAINT FK_Usuario_Empleado FOREIGN KEY (id_empleado) REFERENCES Empleado(id_empleado)
    );
END
GO

-- Usuarios de prueba (mismas cuentas que Seed.sql)
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'gerente') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 1)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (1, N'gerente', N'Gerente2026!');
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'cajero') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 2)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (2, N'cajero', N'Cajero2026!');
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'cajero2') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 4)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (4, N'cajero2', N'Cajero2026!');
GO
