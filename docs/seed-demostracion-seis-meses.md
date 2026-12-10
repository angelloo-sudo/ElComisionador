# Datos de demostración de seis meses

Desde `backend/`:

```powershell
npm run seed:demostracion-seis-meses -- --inspect
npm run seed:demostracion-seis-meses -- --apply
npm run seed:demostracion-seis-meses -- --verify
```

El seed utiliza únicamente la cuenta existente `matiasjofree66@hotmail.com` como comisionista y no modifica su contraseña ni sus datos personales.

Los registros llevan el marcador `DEMO-SEISMES-2026` y son idempotentes por correo electrónico, `serie_id`, contenido de solicitud, origen de reserva, concepto de ingreso, descripción de gasto y código de snapshot.

Genera recorridos solamente entre Vicuña Mackenna/Córdoba y Vicuña Mackenna/Laboulaye. Córdoba se programa lunes, miércoles y viernes; Laboulaye, martes y jueves.
