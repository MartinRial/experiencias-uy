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

Las diez fotos seleccionadas están optimizadas localmente como WebP en `scripts/demo-assets/`, con calidad 82, lado máximo de 1600 px, sin ampliar ni recortar. `imageAsset` en `demo-catalog.mjs` es solo una referencia local para preparar la carga: el seed la excluye de la experiencia y mantiene `images: []`. Las imágenes se asocian únicamente mediante la API, después de comprobar derechos y autenticarse como propietario.

| Experiencia del seed | WebP preparado | Estado de la asociación |
| --- | --- | --- |
| Kayak al atardecer en Laguna Garzón | `Laguna_Garzon_01.webp` | WebP verificado en Cloudinary |
| A primera hora, aves en la Laguna de Rocha | `Laguna_de_rocha_aves.webp` | WebP verificado en Cloudinary |
| De la colmena al frasco en Villa Serrana | `miel.webp` | WebP verificado en Cloudinary |
| Colonia a pie: vueltas por el Barrio Histórico | `recorridoColonia.webp` | WebP verificado en Cloudinary |
| Entre vides y barricas en Las Piedras | `bodega.webp` | WebP verificado en Cloudinary |

El responsable del proyecto confirmó la renovación de las credenciales y autorizó la publicación de estas cinco fotos. La API aceptó cinco subidas y cinco asociaciones. El 17 de diciembre de 2026 se verificaron las asociaciones en la demo y se compararon los cinco archivos con las respuestas HTTPS de Cloudinary. Los cinco hashes SHA-256 coincidieron. El catálogo en uso tiene cambios posteriores a la carga inicial. Repetir el seed conserva esos cambios.

En la misma verificación se restauraron 17 caracteres dañados en dos títulos y cinco descripciones mediante la API de los propietarios. Se conservaron los demás datos de las 17 experiencias, salvo la fecha automática de modificación, y se verificó que las 23 reservas existentes permanecieran idénticas.

### Créditos y permisos de las portadas

- [Laguna de rocha aves](https://commons.wikimedia.org/wiki/File:Laguna_de_rocha_aves.jpg), de Micaela Villanueva Capdevielle. La copia redimensionada y convertida a WebP se distribuye bajo [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), igual que la original.
- La foto de Colonia lleva el crédito `juanpablodemarco` según los metadatos del original. Su uso en el proyecto fue autorizado.
- Las fotos de kayak, miel y bodega se publican con permiso confirmado para este proyecto. La foto de kayak es distinta de la fotografía homónima de Wikimedia Commons.

La licencia del código no concede derechos sobre las fotografías. Para reutilizar las cuatro imágenes sin licencia abierta documentada, obtené el permiso correspondiente.

Las otras cinco fotos no se asignan por ahora: `avistamientoDeAves.jpg` muestra a una persona que parece menor, con el rostro visible de perfil, y sus metadatos XMP mencionan al autor ArtMassa y una página de licencia de iStock, lo que no prueba una licencia de publicación; `Bajada_a_la_Quebrada_de_Los_Cuervos..jpg` muestra jinetes, no una caminata; `colonCabalgta.jpg` también muestra una cabalgata, pero no confirma que sea en Minas, donde la ficha ya tiene reservas; `Estadio_Gran_Parque_Central_2022.jpg` muestra el interior del estadio y público, mientras la actividad actual es un recorrido exterior; `patnNocturnoRamblaMVDO.jpg` muestra la rambla de noche y no coincide con una actividad vigente. Los metadatos de `recorridoColonia.jpg` identifican a `juanpablodemarco`, pero tampoco aportan una licencia. En todos los casos, la falta de metadatos no acredita derechos.

- **Aventura**. Kayak al atardecer, sendero de roca, caballos en las sierras y bicicleta sobre balasto.
- **Naturaleza**. Mirador de la quebrada, aves entre juncos, panal en detalle y mesa bajo los árboles.
- **Cultura**. Adoquines de Colonia, fachadas de Ciudad Vieja, manos sobre tambores y exterior del estadio.
- **Gastronomía**. Hileras de vides, parrilla sobre brasas, masa trabajada a mano y rueda de queso en maduración.

Antes de cualquier operación externa, renová y revocá las credenciales de Atlas y Cloudinary que hayan quedado expuestas. Confirmá que la API use exclusivamente `experienciasuy_demo` y una cuenta de Atlas limitada a esa base. No sigas si el destino no está confirmado; nunca conectes al seed ni a la API contra `experienciasuy`.

Cuando se acrediten los derechos y se renueven las credenciales:

1. Consultá las experiencias actuales mediante `GET /api/v1/experiences` y anotá sus IDs, propietarios e imágenes. Importá las cuentas de creador en una variable local con `$cuentasDemo = Import-Clixml -LiteralPath (Join-Path $env:LOCALAPPDATA 'ExperienciasUY\cuentas-demo.xml')`; usá la cuenta propietaria en `POST /api/v1/login` y no imprimas la variable, la contraseña ni el JWT.
2. Para cada pareja aprobada de la tabla, enviá el WebP de hasta 8 MiB a `POST /api/v1/images` como `file` en una URL de datos Base64 (`data:image/webp;base64,...`). La API autentica al creador y marca la imagen con su ID.
3. Tomá el `secure_url` devuelto y actualizá solo la experiencia que pertenece a ese creador mediante `PUT /api/v1/experiences/:id`. Enviá los campos de texto aprobados y `images` con las imágenes previas que se conserven más la URL nueva. No escribas la base directamente ni uses enlaces externos.
4. Verificá en `GET /api/v1/experiences` y en la aplicación que cada URL quedó en la experiencia correcta. Confirmá que las reservas, disponibilidad, propietario, fechas y capacidad sigan iguales.

El seed inicial mantiene las 16 experiencias con `images: []` hasta completar la carga por API. Si se autorizan solo algunas fotos, subí únicamente esas. Aun después de asociar las cinco parejas de la tabla, estas 11 fichas quedan sin una foto asignada: Trekking en Cerro Pan de Azúcar; Cabalgata por las sierras de Minas; Mountain bike en Rocha; Senderismo en Quebrada de los Cuervos; Jornada de turismo rural; Tour por Ciudad Vieja; Taller de candombe; Recorrido histórico por el Gran Parque Central; Asado tradicional uruguayo; Taller de cocina artesanal; Elaboración de quesos en una estancia. Antes de cargar cualquier otra, hace falta una imagen con derechos verificados y que represente fielmente la actividad y el lugar.

## Pruebas aisladas

`npm test` incluye el rechazo previo a la conexión. Para la integración, seguí el [procedimiento de Docker](../integration/README.md) con un contenedor nuevo. Dentro de su bloque `try`, justo después de alcanzar PRIMARY y antes del bucle de rondas, ejecutá el siguiente bloque una sola vez.

```powershell
node --test integration/seed-demo.mjs
if ($LASTEXITCODE -ne 0) { throw 'Falló la verificación del catálogo' }
```

La prueba exige localhost, el replica set `uyBookingTests` y una base de demo sin colecciones. Genera claves efímeras, fuerza un rollback, verifica el catálogo mediante HTTP y modifica dos reservas mediante el servicio real. La última ejecución comprueba que los documentos siguen intactos. El contenedor temporal se retira al finalizar.
