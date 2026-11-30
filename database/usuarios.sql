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
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (1, N'gerente', N'scrypt$25c94daccbbd05d02d71574bddc1379d$e7519e2cadf61f29ca935b677f67c32532742e845dc74478451b1453a6fc8fd3659c57df1c6989f3d639009539d9b9176b55aeac03f4319a0f61d351bb689e5d');
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'cajero') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 2)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (2, N'cajero', N'scrypt$c7d5c35b7b5650c97875ec315eeb852b$d4099fc66f8a3e88b5f6afed830d503e5d569a84cd5b579c123fd863b8835a37978e0bd3786e1725177670c270d45c143c4a1ca16f5afb4a2620c237773e8ed2');
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'cajero2') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 4)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (4, N'cajero2', N'scrypt$506695062d351354ff0d10292f1069bc$82be9f3ace06cad8d8d3e4d2b1153198c1312b27d040df4195e7cf4e4846b2173bedd85f55923c83ab8d5742173edc27d1dbd2f399559baf89792f1080a01889');
GO
