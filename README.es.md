# goatdash

<p align="center">
  <a href="README.es.md">Español</a> |
  <a href="README.md">English</a>
</p>

<p align="center">
  <a href="https://stats.cloudless.club"><img alt="Demo en vivo" src="https://img.shields.io/badge/live%20demo-stats.cloudless.club-2b5884"></a>
  <a href="LICENSE"><img alt="Licencia: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue.svg"></a>
  <img alt="Build: Vite" src="https://img.shields.io/badge/build-vite-5a5a5a">
  <img alt="Dependencias" src="https://img.shields.io/badge/dependencias-0-2b5884">
</p>

<h3 align="center">Un dashboard pequeño y privado para GoatCounter.</h3>
<h3 align="center">Sin cookies, sin nube, sin framework, solo ficheros estáticos.</h3>

<p align="center"><a href="https://stats.cloudless.club"><strong>Probar la demo en vivo →</strong></a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="https://goatdash.cloudless.club">Página de presentación</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="#instalación">Ejecutarlo en local</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hero-es-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/hero-es-light.png">
    <img alt="Dashboard de goatdash con la vista principal: cinco tarjetas de KPI, el gráfico de tráfico y la tarjeta de referencias" src="assets/hero-es-light.png" width="800">
  </picture>
</p>

goatdash es un dashboard respetuoso con la privacidad para la analítica de [GoatCounter](https://www.goatcounter.com/). Funciona entero en el navegador: sin framework, sin CDN, solo unos pocos ficheros estáticos que hablan con la API v0 de GoatCounter. Las fuentes son TypeScript en `src/`, compiladas con Vite a los mismos ficheros planos que se sirven.

## ¿Por qué este stack?

- **Sin framework, sin CDN**: el original cargaba React, Recharts y Babel desde unpkg. Para una página que lee una API JSON y pinta un par de gráficas, ese es peso que no necesita. TypeScript plano en `src/` compilado con Vite a un puñado de ficheros estáticos: nada que se rompa cuando un CDN cambia de versión.
- **Sin backend propio**: goatdash habla con la API de GoatCounter directamente desde el navegador. No hay servidor que parchear, ni base de datos que respaldar, ni servicio que mantener vivo. Desplegar es copiar ficheros.
- **GoatCounter como backend**: un único binario ligero con SQLite, privacy-first por diseño y trivial de autohospedar. La API v0 ya expone todo lo que muestra el dashboard: totales, páginas, referrers, navegadores, sistemas, tamaños, ubicaciones, idiomas y campañas.
- **Sin patch de backend para el multi-sitio**: GoatCounter resuelve el sitio con el header Host, así que cada sitio vive en su propio dominio y el dashboard lo consulta allí. Un dominio por sitio, todos apuntando al mismo GoatCounter. El binario oficial lo hace todo.
- **Lo que descarté**: un backend propio (otra cosa que mantener), un producto SaaS de analítica (los datos vivirían en el servidor de otro), o el stack React del original (excesivo para esto).

## Características

- **Home con tarjetas de sitio estilo Plausible**: una rejilla de tarjetas (tres por fila) con la cuenta y sus subsitios desde `/api/v0/sites`. Cada tarjeta muestra los visitantes únicos de las últimas 24h, una sparkline horaria y la tendencia vs las 24h anteriores. Ordena por visitantes o por nombre, ascendente o descendente, y filtra con un buscador. Al pinchar una tarjeta se abre el dashboard completo de ese sitio; el botón de la casa en la barra superior vuelve al home.
- **Alcance de sitios por token**: el home lista solo los sitios que la API key puede leer (`token.sites` de `/api/v0/me`), así que cada clave se puede restringir a un subconjunto de sitios.
- **Precache de sitios**: tras cargar el sitio activo, goatdash calienta en segundo plano la caché del resto de sitios, así que cambiar de sitio es casi instantáneo. Solo pide los endpoints esenciales y se cancela si cambias.
- **Seis tarjetas de KPI**: visitas (con tendencia vs el periodo anterior), media diaria, página principal, rutas rastreadas, total de eventos y activos en la última hora, en una rejilla sin huecos. Las cifras dicen lo que GoatCounter cuenta de verdad: una visita por sesión y ruta, no páginas vistas, que la API no expone. Cuando la API recorta la lista de rutas, el contador lo advierte con un `≥` en vez de dar una cifra falsa.
- **Referrers principales por canal**: referrers globales agrupados en directo, buscadores, campañas y otros sitios, con drill desde cada referrer a las páginas que trajo. Las filas con referrer HTTP llevan un enlace a la página de origen.
- **Drill en cada tarjeta**: de páginas a sus referrers, de navegadores/sistemas/dispositivos a versiones, de países a regiones, de campañas a sus URLs de referrer.
- **Más con un servidor más nuevo**: si el servidor tiene los endpoints del fork [gnacho/goatcounter](https://github.com/gnacho/goatcounter), también hay sesiones, rebote, páginas de entrada y salida, canales (con los asistentes de IA aparte), tiempo de lectura y scroll, objetivos con sus pasos, enlaces rotos y notas en la gráfica. goatdash lo comprueba solo; con el GoatCounter oficial esas tarjetas no aparecen y el resto funciona igual.
- **Filtro de eventos**: un clic deja solo las rutas que GoatCounter marca como eventos, con `include_paths` y `path_by_name`.
- **Mapa mundial coroplético**: países sombreados por visitas con escala de raíz cuadrada para que los mercados pequeños sigan visibles, tooltips, leyenda con degradado, zoom, paneo y reset.
- **Editor de configuración del sitio**: dominio del sitio, qué se recolecta, IPs ignoradas y retención de datos, escrito con `PATCH /api/v0/sites/{id}`; en solo lectura cuando la API key no tiene el permiso SiteUpdate.
- **Rangos flexibles**: hoy, 7d, 30d, 90d o un rango personalizado con fecha de inicio y fin.
- **Tema tri-estado con anti-FOUC**: oscuro, claro o auto, conmutado en la topbar (botones con texto, solo iconos en móvil) y aplicado antes de pintar por un `theme.js` externo que funciona con un CSP estricto `default-src 'self'`.
- **Recargas instantáneas**: un service worker diminuto sirve el shell de la app desde el navegador (HTML network-first para que siempre te llegue la versión desplegada, assets versionados cache-first), y las respuestas de la API se cachean por rango con stale-while-revalidate, así que una recarga pinta en milisegundos incluso con una conexión lenta.
- **Instalable**: el release incluye un web manifest y un service worker, así que el navegador lo instala como app y se abre sin la barra de direcciones. El menú tiene una entrada de instalación que usa el prompt del navegador, con una pista del menú Compartir en iOS.
- **Idioma**: UI en ES/EN/Auto, persistida en localStorage.
- **Menú Ajustes con Acerca de**: el menú de engranaje abre Acerca de, que muestra la versión (1.0.39) y un enlace al código fuente.
- **Usuario conectado en la topbar**: un chip con tu avatar y tu email desde `/api/v0/me`.
- **Modo demo**: un clic carga el dashboard completo con datos de ejemplo realistas, sin necesidad de API key.
- **Respeto a la API**: caché de respuesta de 60 segundos, un cliente concurrente pequeño que lee `X-Rate-Limit-Remaining` y `Retry-After` y se adapta para no superar nunca el límite del servidor, reintento por tarjeta e indicador de "actualizado hace Xs".
- **Chequeo de actualizaciones en la app**: el menú de Ajustes tiene "Comprobar actualizaciones", que fuerza una consulta a la última release de GitHub y te dice si estás al día o te muestra un enlace a las notas de la versión.

## Capturas

**Home: tarjetas de sitio con visitantes 24h, sparkline y tendencia**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-sidebar-es-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-sidebar-es-light.png">
  <img alt="Home de goatdash con una rejilla de tarjetas de sitio, cada una con visitantes de 24h, sparkline y tendencia" src="assets/screenshot-sidebar-es-light.png" width="800">
</picture>

**Referencias: principales referrers agrupados por canal con drill**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-referrers-es-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-referrers-es-light.png">
  <img alt="Tarjeta de referencias con los canales Directo, Buscadores, Campañas y Otros sitios, cada uno con sus principales referrers" src="assets/screenshot-referrers-es-light.png" width="800">
</picture>

**Países: mapa mundial y lista de países principales**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/geo-es-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/geo-es-light.png">
  <img alt="Mapa mundial coroplético sombreado por número de visitas junto a la lista de países principales" src="assets/geo-es-light.png" width="800">
</picture>

**Rutas: el panel de contenido expandido con todas las rutas registradas**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-pages-es-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-pages-es-light.webp">
  <img alt="Panel de contenido expandido con las 21 rutas más visitadas del sitio, con título, barra de proporción, número de visitas y porcentaje, dos filas con la insignia EVENTO y la sección de campañas debajo" src="assets/screenshot-pages-es-light.webp" width="420">
</picture>

## ¿Qué debes esperar?

Es un proyecto personal que uso a diario, no un producto. Es AGPL-3.0 y contesto issues y PRs a mi ritmo, sin SLA. Con colaboraciones o apoyo quizás podría crecer más rápido, pero no puedo prometer nada.

## Instalación

No hay script de instalación ni nada que compilar en el servidor: el tarball del release son unos pocos ficheros estáticos listos para servir. Ponlos en cualquier host estático y abre la página. El manifest y el service worker van incluidos, así que el navegador puede instalarlo como app y se abre sin la barra de direcciones.

```sh
# Prueba en local
python3 -m http.server 8000
# abre http://localhost:8000
```

Para el multi-sitio, cada sitio vive en su propio dominio, todos apuntando al mismo GoatCounter, y GoatCounter resuelve el sitio con el header Host. El dashboard son ficheros estáticos servidos desde su propio dominio y consulta cada sitio cross-origin. Un server block mínimo para el dashboard:

```
server {
  listen 80;
  server_name stats.example.com;

  root /var/www/goatdash;
  index index.html;

  # El index cambia poco; los assets van versionados con ?v=N (ver abajo).
  add_header Cache-Control "no-store";
}
```

Requisitos: cualquier servidor web estático y una instancia de GoatCounter cuya API v0 sea accesible por HTTPS desde el navegador. Sin Docker, sin Node y sin herramientas de build en el servidor: el tarball del release contiene ficheros estáticos planos.

### Cache busting

`index.html` carga sus assets con una query de versión, por ejemplo `app.js?v=3`. En cada deploy tienes que subir ese número, o el navegador sigue sirviendo el JavaScript anterior desde su caché de una hora y el dashboard se rompe. Si sirves el index con `Cache-Control: no-store`, el index siempre va fresco y solo los assets versionados se quedan en caché.

### Actualización automática

Si hospedas goatdash en un servidor Linux con systemd, puedes activar el auto-actualizador semanal:

```sh
# Copia los ficheros del updater de la release a un sitio fuera del web root
cp deploy/goatdash-update.sh /opt/goatcounter-dashboard/deploy/
cp deploy/goatdash-update.service /etc/systemd/system/
cp deploy/goatdash-update.timer /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now goatdash-update.timer
```

El timer se ejecuta una vez por semana, descarga la última release estable de GitHub (`v*`), verifica el checksum SHA256 contra `checksums.txt`, hace backup de la carpeta pública actual y la sustituye. El frontend también consulta las releases de GitHub una vez por semana y muestra un banner pequeño cuando hay una versión nueva disponible.

### Iconos de los sitios

Un timer diario puede leer el icono que declara cada sitio y actualizar los que muestra goatdash. Necesita Python 3 y una base de datos SQLite de GoatCounter en el mismo servidor:

```sh
cp deploy/goatdash-favicons.py /opt/goatcounter-dashboard/deploy/
cp deploy/goatdash-favicons.service deploy/goatdash-favicons.timer /etc/systemd/system/

systemctl daemon-reload
systemctl enable --now goatdash-favicons.timer
systemctl start goatdash-favicons.service
```

El script escribe `favicons.json` en la raíz web. Si no puede leer un sitio, se queda el icono anterior. Con PostgreSQL, cambia `--db` en la unit por los nombres de los sitios, por ejemplo `stats.example.com stats.example.org`. Sin este timer, goatdash usa los iconos incluidos o pide `/favicon.ico` a cada sitio.

### Content Security Policy

goatdash no carga scripts inline, así que un `default-src 'self'` estricto cubre sus propios ficheros. La única adición es `connect-src`: tiene que incluir todos los dominios de sitio que consulta el dashboard, porque cada sitio es su propio origen. Los iconos actualizados necesitan además `img-src 'self' data:`.

## Configuración

goatdash no tiene fichero de configuración. En la primera carga, la pantalla de conexión pide dos cosas:

- la **URL de GoatCounter** de tu sitio (por ejemplo `https://stats.cloudless.club`),
- una **API key** creada en GoatCounter en tu usuario, pestaña Settings, sección API, con al menos permisos de Count y Read statistics.

Ambas se guardan en el localStorage del navegador y solo viajan a tu instancia de GoatCounter por HTTPS. El tema, el idioma, el sitio seleccionado y el rango se persisten igual.

### Umami

goatdash también puede leer de [Umami](https://umami.is/) 3.6 o posterior. Escribe la URL de Umami y una clave API (Settings, API keys) en la misma pantalla de conexión. goatdash reconoce la clave y muestra todas las webs que su usuario puede leer. La clave actúa como su usuario, así que créala con uno de solo lectura.

Qué cambia con Umami:

- Todas las cifras son **visitantes**, porque es lo que cuenta la API de Umami en sus listas. GoatCounter cuenta visitas, así que no coincidirán para el mismo sitio.
- Los países se abren en ciudades, los navegadores no tienen versiones y de los eventos solo hay un total.
- No están disponibles los ajustes de sitio, las notas, los objetivos, las sesiones ni las páginas de entrada y salida.
- Una web que Umami lista pero no deja leer a la clave muestra un error en su tarjeta, y el resto sigue funcionando.

Con una Content Security Policy, `connect-src` solo necesita el dominio de Umami.

### Multi-sitio entre dominios

Para varios sitios en una misma cuenta de GoatCounter, cada sitio necesita su propio dominio, y todos los dominios apuntan al mismo GoatCounter. GoatCounter resuelve el sitio con el header Host, que es su mecanismo core, así que el binario oficial es suficiente. El dashboard lee la lista de sitios de `/api/v0/sites` y consulta cada sitio en `https://<su-dominio>/api/...`.

GoatCounter envía `Access-Control-Allow-Origin: *`, así que las peticiones cross-origin funcionan sin proxy. Un detalle honesto: cada petición cross-origin que lleva el header `Authorization` dispara antes un preflight `OPTIONS`, así que cada llamada a la API son dos round trips.

Propuse aguas arriba un header `X-Goatcounter-Site` en el [PR #915](https://github.com/arp242/goatcounter/pull/915). Permitiría que un solo origen sirviera todos los sitios, pero goatdash no lo necesita. Hasta que entre, un dominio por sitio es todo lo que hace falta.

## Uso

Abre la página y pulsa **Probar demo** para explorarla con datos de ejemplo, o introduce tu URL de GoatCounter y tu API key para conectar. Con más de un sitio aterrizas en el home: una tarjeta por sitio con sus visitantes de las últimas 24h, sparkline y tendencia; al pinchar una tarjeta se abre su dashboard y el botón de la casa vuelve. El control segmentado cambia entre hoy/7d/30d/90d/personalizado, y el menú de engranaje guarda actualizar, tema, idioma y desconectar.

Pulsa casi cualquier cosa para hacer drill: una página muestra sus referrers, un referrer muestra las páginas que trajo, un navegador muestra versiones, un país muestra regiones, una campaña muestra sus URLs. El menú de actualizar limpia la caché y vuelve a pedirlo todo.

## Desarrollo

goatdash sirve `index.html`, `styles.css` y unos pocos ficheros JavaScript compilados desde las fuentes TypeScript de `src/`. El build (`npm run build`, Vite) conserva los nombres históricos para que la query de cache-bust, el service worker y el updater del servidor sigan funcionando sin cambios; los ficheros compilados no se versionan. `npm run typecheck` ejecuta `tsc --noEmit` en modo estricto. Estructura: el núcleo compartido (tipos, estado, api, settings, i18n, utilidades) en la raíz, `src/render/` (paneles y gráfica), `src/bridge/` (puntos de entrada compartidos por varias vistas) y las vistas (`home`, `sites`, `params`, `dashboard`, ...). `src/main.ts` importa todo el grafo y llama a `boot()`. Los datos de demo viven en `src/fixtures.ts` y reflejan la forma real de las respuestas de la API.

```sh
npm install          # dependencias de desarrollo (TypeScript y Vite)
npm run typecheck    # tsc --noEmit en modo estricto
npm run build        # genera app.js, theme.js, sw.js, fixtures.js y update-check.js
npm run check        # typecheck + build

# Sirve el repo y abre http://localhost:8000
python3 -m http.server 8000
```

Los datos del mapa mundial en `assets/world-map.js` son un asset generado que se conserva del proyecto original; el generador vive aguas arriba en la carpeta `scripts/` de abhishekhsingh/goatcounter-dashboard y solo hay que ejecutarlo cuando cambie el dataset de países.

## Agradecimientos

goatdash no se vería como se ve sin el [goatcounter-dashboard de Abhishekh Singh](https://github.com/abhishekhsingh/goatcounter-dashboard) (MIT): el layout, el patrón de drill y la idea del modo demo vienen de allí. El asset del mapa mundial (`assets/world-map.js`) se conserva tal cual de ese proyecto. El resto es un rewrite limpio, pero la referencia merece el crédito.

## Licencia

AGPL-3.0, ver [LICENSE](LICENSE). El asset del mapa mundial (`assets/world-map.js`) se conserva tal cual del proyecto MIT de Abhishekh Singh y sigue siendo MIT; su aviso vive en [LICENSE.world-map](LICENSE.world-map).

Construido por gnacho como proyecto personal autohospedado; issues y PRs son bienvenidos.
