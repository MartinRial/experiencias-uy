# Pruebas de reservas con MongoDB

Ejecutá los comandos desde la raíz de `experiencias-uy`. Se verificaron con Node.js 24.22.1, las dependencias de `package-lock.json` y MongoDB Community 8.0.40. En una copia nueva, instalá las dependencias con `npm ci`.

## Pruebas aisladas

```powershell
node --test test/*.test.mjs
```

Estas pruebas simulan la persistencia. Para incluir también las del frontend, con las dependencias de ambos proyectos instaladas, ejecutá el siguiente comando desde el directorio que contiene los dos repositorios.

```powershell
node --test experiencias-uy/test/*.test.mjs experiencias-frontend/test/*.test.mjs
```

## Integración con un replica set temporal

Se necesita Docker Desktop iniciado en modo de contenedores Linux. El bloque usa PowerShell, el contexto local `desktop-linux` y la imagen oficial de MongoDB fijada por su digest. Docker la descarga si falta. El puerto solo se publica en `127.0.0.1`.

Las suites usan `BOOKING_TEST_PORT`, comprueban que el replica set `uyBookingTests` tenga un primario y crean bases `booking_test_*` y `availability_test_*` distintas en cada ronda. Solo usan datos ficticios. No requieren archivos de entorno ni iniciar la aplicación, Redis o Cloudinary. También se verificaron con MongoDB Community 7.0.45. Para usar la imagen local de esa versión sin descargas, asigná `$image = 'mongo:7'` y agregá `--pull never` al comando `docker run`.

```powershell
$endpoint = docker context inspect desktop-linux --format '{{.Endpoints.docker.Host}}'
if ($endpoint -ne 'npipe:////./pipe/dockerDesktopLinuxEngine') { throw 'Revisá el contexto local de Docker Desktop' }

$image = 'mongo@sha256:409c6c0c62512e19f2b24460e17d5114ed147d555ef4b782d72c902cb816c81c'
$rounds = 1
$previousPort = $env:BOOKING_TEST_PORT
$container = docker --context desktop-linux run --detach --rm --publish 127.0.0.1::27017 `
    --tmpfs /data/db:rw,size=1024m --tmpfs /data/configdb:rw,size=64m `
    $image --replSet uyBookingTests --bind_ip_all --oplogSize 64 --wiredTigerCacheSizeGB 0.4
if ($LASTEXITCODE -ne 0 -or !$container) { throw 'No se pudo crear el contenedor temporal' }

try {
    $binding = docker --context desktop-linux port $container 27017/tcp
    if ($binding -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Puerto local inesperado' }
    $env:BOOKING_TEST_PORT = $Matches[1]

    for ($i = 0; $i -lt 30; $i++) {
        docker --context desktop-linux exec $container mongosh --norc --quiet --eval 'db.adminCommand({ping:1})' 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep -Seconds 1
    }
    if ($i -eq 30) { throw 'MongoDB no respondió' }

    docker --context desktop-linux exec $container mongosh --norc --quiet --eval "rs.initiate({_id:'uyBookingTests',members:[{_id:0,host:'localhost:27017'}]}); for(let i=0; i<60 && !db.hello().isWritablePrimary; i++) sleep(500); if (!db.hello().isWritablePrimary) quit(1)"
    if ($LASTEXITCODE -ne 0) { throw 'El replica set no alcanzó PRIMARY' }

    foreach ($round in 1..$rounds) {
        node --test integration/booking-transactions.mjs integration/availability.mjs
        if ($LASTEXITCODE -ne 0) { throw "Falló la ronda $round" }
    }
} finally {
    $env:BOOKING_TEST_PORT = $previousPort
    docker --context desktop-linux stop --timeout 40 $container
}
```

Usá `$rounds = 10` para repetir la verificación de concurrencia. Al detener el contenedor, `--rm` y `tmpfs` eliminan el contenedor y los datos. La imagen queda en la caché local de Docker.

## Resultados y límites

Cada ronda debe aprobar las 11 pruebas transaccionales y las 3 de disponibilidad y sesiones. El conflicto inducido debe producir `WriteConflict` (112), al menos dos intentos y el precio actualizado de 19. El error de clave duplicada (11000) debe revertir tanto la reserva como el cambio de versión de la experiencia.

Las pruebas de disponibilidad y sesiones hacen solicitudes HTTP en localhost. También cubren registro, autenticación, cambio de plan, carga de categorías y salud de la API. Verifican el detalle y los listados antes y después de reservar, cancelar, reactivar y editar. También comprueban el vencimiento y que obtener varias experiencias use una agregación y dos consultas en bloque para categorías y creadores.

Las altas y cancelaciones escriben sobre la misma experiencia que las reducciones de capacidad y los borrados. Así, las operaciones incompatibles entran en conflicto y el driver puede repetir la transacción completa. La disponibilidad se calcula sumando participantes confirmados. Una experiencia con reservas, incluso canceladas, conserva su historial y no se puede eliminar.

La prueba cubre un primario y sesiones concurrentes desde un proceso. Quedan fuera los cambios de primario, los cortes de red y las pruebas de carga con varias instancias del backend. El historial de cancelaciones crece dentro de la reserva con cada reactivación.
