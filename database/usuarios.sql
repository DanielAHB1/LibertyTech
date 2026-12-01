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

-- Usuarios de prueba: las nuevas cuentas se crean con hashes scrypt.
-- Las cuentas existentes conservan su contraseña; AuthController convierte las
-- contraseñas antiguas en texto plano al primer inicio de sesión correcto.
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'gerente') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 1)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (1, N'gerente', N'scrypt$32768$8$1$jo-sKK_qrq30PtQzdK04cQ$JGzmBejABUSZ3lsLbcDeJAQkjeMneYNOtPxuO8TZHCOhAgheK1sPYy2_OpoWiXWSo90t-Dnix_b_8RSvn6E2yA');
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'cajero') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 2)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (2, N'cajero', N'scrypt$32768$8$1$5P_3uDIm30ZURaCi8qWDHw$2l-iOjPJF3TcBaGSeGoBLADgL0g9-RWyXw0EuBf-Zpf8XpuzCBr7Dd9jrvtVmcUVXo7F9N9d9jgHkvah8U0E7Q');
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE usuario = N'cajero2') AND EXISTS (SELECT 1 FROM Empleado WHERE id_empleado = 4)
    INSERT INTO Usuario (id_empleado, usuario, clave_hash) VALUES (4, N'cajero2', N'scrypt$32768$8$1$GsrWcMvv12dvGu9jlgj6FA$wmFdoyXKTklgC3QIiWl1_znwpbe_vJsUNEEj2m8tQwSsMxZrZ_m6f483L8RH-t39d9qTv0YXcLdD5lIKZaWN3Q');
GO
