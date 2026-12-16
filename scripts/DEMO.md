# Catálogo de demostración de Experiencias UY

Las propuestas, precios en USD, operadores y cuentas son ficticios. Las coordenadas sirven para situar las actividades en el mapa. No representan puntos de encuentro oficiales. Los horarios usan UTC−3. Las salidas futuras comienzan 21 días después de la carga y la última se programa a 80 días. La jornada rural ocurrió 12 días antes.

## Escenarios iniciales

Cada categoría tiene cuatro experiencias. Hay 17 reservas confirmadas y 3 canceladas. La ocupación se calcula con los participantes confirmados.

| Estado | Experiencias |
| --- | --- |
| Sin reservas | Trekking, mountain bike, aves, miel, Ciudad Vieja, Gran Parque Central, cocina y quesos |
| Parcialmente reservadas | Kayak, Quebrada de los Cuervos, Colonia y asado |
| Último cupo | Cabalgata por las sierras de Minas |
| Agotadas | Candombe y bodega |
| Vencida | Jornada de turismo rural |

| Correo ficticio | Uso sugerido | Variable secreta |
| --- | --- | --- |
| sierras@example.invalid | Creador Plus con 5 de 10 experiencias | `DEMO_PASSWORD_SIERRAS` |
| rumbos@example.invalid | Creador Premium con 11 experiencias | `DEMO_PASSWORD_RUMBOS` |
| visitante@example.invalid | Consumidor sin reservas, ideal para tomar el último cupo | `DEMO_PASSWORD_VISITANTE` |
| brisa@example.invalid | Consumidor con reserva histórica y cancelación en Colonia | `DEMO_PASSWORD_BRISA` |
| mate@example.invalid | Consumidor con cancelación en el asado | `DEMO_PASSWORD_MATE` |
| ceibo@example.invalid | Consumidor con cancelación en kayak | `DEMO_PASSWORD_CEIBO` |

Para mostrar la reactivación, iniciá sesión como Ceibo y reservá el kayak. Para liberar el último cupo, cancelá la cabalgata desde Mis reservas después de reservar con Visitante. Las acciones de la presentación se conservan.

## Carga inicial en Atlas

1. Usá Node.js 24 LTS (desde 24.2) y ejecutá `npm ci` desde la raíz del backend. Elegí un clúster con soporte de transacciones. Prepará una base nueva y vacía llamada `experienciasuy_demo`. Reservá una cuenta de MongoDB con permisos de lectura y escritura solo sobre esa base, incluido el permiso de crear colecciones e índices. Autorizá la conexión desde el equipo de carga.
2. Usá una sesión de terminal aislada. Inyectá desde un gestor de secretos `MONGO_ATLAS_USER`, `MONGO_ATLAS_PASSWORD` y las seis variables de la tabla. Generá seis contraseñas aleatorias distintas de 12 a 20 caracteres, por ejemplo 20 caracteres alfanuméricos. Conservalas en el gestor. El script almacena hashes bcrypt de coste 10. No imprime las claves ni carga archivos de entorno automáticamente.
3. Configurá `MONGO_ATLAS_CLUSTER` con el host del clúster sin protocolo ni ruta. Antes de abrir la aplicación al público, ejecutá este bloque en PowerShell desde el backend.

```powershell
$env:MONGO_DB_IN_USE = 'ATLAS'
$env:MONGO_ATLAS_DB = 'experienciasuy_demo'
$env:DEMO_SEED_CONFIRM = 'experienciasuy_demo'
try {
    npm run seed:demo
    if ($LASTEXITCODE -ne 0) { throw 'La carga no se completó' }
} finally {
    Remove-Item Env:DEMO_SEED_CONFIRM -ErrorAction SilentlyContinue
}
```

4. Cerrá la sesión de carga. Configurá el backend de la demo con la base nueva y las variables normales de la API. Mantené la autorización del seed y las contraseñas de las cuentas fuera de App Service y del frontend. Antes de presentar, verificá el catálogo con Visitante y ambos dashboards con sus creadores.

En modo local usá `MONGO_DB_IN_USE=LOCAL`, `MONGO_LOCAL_URL=127.0.0.1`, `MONGO_LOCAL_PORT` del replica set temporal y `MONGO_LOCAL_DB=experienciasuy_demo`. Se mantienen las seis claves y la confirmación explícita.

## Seguridad y repetición

El script verifica el destino antes de conectar y comprueba de nuevo el nombre efectivo de la base. Rechaza `experienciasuy` y cualquier otro nombre. Requiere que las colecciones de usuarios, categorías, experiencias y reservas estén vacías en la primera carga. No ejecutes antes el seed de categorías.

El recibo `demo_seeds/catalog` se confirma junto con todos los datos en una transacción. Si falla, pueden quedar colecciones e índices vacíos. Una vez confirmado, repetir el comando con configuración válida no cambia fechas, planes, imágenes, hashes ni reservas, tampoco recrea registros eliminados. Conservá el recibo. Con el paso del tiempo las experiencias vencerán normalmente.

## Imágenes

El catálogo comienza con `images: []`. Prepará una portada horizontal por ficha, preferentemente de 1600 × 900 píxeles, con luz natural, sujeto centrado y color uniforme. Usá fotografías propias con autorización para publicar o material CC0 con procedencia comprobada. Conservá por archivo el autor, origen, licencia y constancia de permisos de personas y lugares. Evitá marcas y rostros identificables sin autorización.

- **Aventura**. Kayak al atardecer, sendero de roca, caballos en las sierras y bicicleta sobre balasto.
- **Naturaleza**. Mirador de la quebrada, aves entre juncos, panal en detalle y mesa bajo los árboles.
- **Cultura**. Adoquines de Colonia, fachadas de Ciudad Vieja, manos sobre tambores y exterior del estadio.
- **Gastronomía**. Hileras de vides, parrilla sobre brasas, masa trabajada a mano y rueda de queso en maduración.

Cuando se autoricen las cargas, usá la sesión del creador de cada ficha. Enviá el archivo JPEG o WebP de hasta 8 MiB a `POST /api/v1/images` como `file` en una URL de datos Base64. Usá el `secure_url` devuelto en el arreglo `images` de `PUT /api/v1/experiences/:id` con el mismo JWT, conservando las imágenes anteriores que correspondan. La API verifica propiedad y contenido. No insertes enlaces externos ni escribas esos campos directamente en MongoDB.

## Pruebas aisladas

`npm test` incluye el rechazo previo a la conexión. Para la integración, seguí el [procedimiento de Docker](../integration/README.md) con un contenedor nuevo. Dentro de su bloque `try`, justo después de alcanzar PRIMARY y antes del bucle de rondas, ejecutá el siguiente bloque una sola vez.

```powershell
node --test integration/seed-demo.mjs
if ($LASTEXITCODE -ne 0) { throw 'Falló la verificación del catálogo' }
```

La prueba exige localhost, el replica set `uyBookingTests` y una base de demo sin colecciones. Genera claves efímeras, fuerza un rollback, verifica el catálogo mediante HTTP y modifica dos reservas mediante el servicio real. La última ejecución comprueba que los documentos siguen intactos. El contenedor temporal se retira al finalizar.
