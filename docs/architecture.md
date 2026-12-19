# Mapa técnico del widget actual

El arranque real parte de [`COMBINADO/index.html`](../COMBINADO/index.html): el HTML ya contiene los paneles y SVG; scripts globales conectan datos, gráficos y navegación. La demo simulada y el host nativo comparten esa página, pero no la misma fuente de datos.

**Verificación local:** 2026-11-22, mediante lectura del código. No se verificaron sensores ni ejecución nativa en Windows. Este mapa describe el estado actual, no propone funcionalidades, renombres ni eliminaciones.

## Recorrido rápido

```text
Navegador → index.html → selección de mocks → temporizadores del simulador → DOM/SVG
Windows  → COMBINADO.ini → WebView → index.html → puente → bundles → DOM/SVG
                                      └→ Heartbeat arranca en ambos modos
```

Para seguir una lectura nativa concreta: `CPU_TOTAL` en el INI → `RainmeterUtils.getMeasure` → `compute` de CPU → buffer circular → `render` → `data-field` y `path[data-series]`.

## Qué carga la página y en qué orden

Los `<script>` están al final del cuerpo, sin módulos ni `defer`; se ejecutan en el orden declarado. Las rutas siguientes son relativas a `@Resources/web/`.

| Etapa | Archivos y función efectiva |
| --- | --- |
| Presentación | [`style.css`](../@Resources/web/style.css): layout, colores y estilos de series; el HTML aporta el marcado y algunos estilos inline. |
| Alertas y diagnóstico | [`alert-config.js`](../@Resources/web/alert-config.js), [`alert-helper.js`](../@Resources/web/alert-helper.js), [`alert-text.js`](../@Resources/web/alert-text.js) y [`debug-logger.js`](../@Resources/web/debug-logger.js). |
| Utilidades | [`rainmeter-utils.js`](../@Resources/web/rainmeter-utils.js), [`right-refs.js`](../@Resources/web/right-refs.js), [`scale-utils.js`](../@Resources/web/scale-utils.js), [`graph-helper.js`](../@Resources/web/graph-helper.js), [`hover-helper.js`](../@Resources/web/hover-helper.js). |
| Reloj | [`heartbeat.js`](../@Resources/web/heartbeat.js), [`panel-bundle.js`](../@Resources/web/panel-bundle.js), [`bootstrap-hb.js`](../@Resources/web/bootstrap-hb.js): crean `HeartbeatInstance` y su alias `__HB`. |
| Datos nativos | Seis scripts en [`bundle/`](../@Resources/web/bundle/): `cpu`, `mem`, `gpu`, `disk`, `net` y `top`, con sufijo `.bundle.js`. Cada uno inicia su preparación mediante `whenReady`. |
| Selección y simulador | Un script inline fija `window.mocks_disabled`; después se carga [`features/mock-data.js`](../@Resources/web/features/mock-data.js). |
| Cierre inline | Activa `DebugLogger` con límite 8 por recurso; configura router, rejillas SVG y acción **Clear**. |

**Cargado no significa utilizado:** `RightRefs`, `ScaleUtils`, `HoverHelper` y `PanelBundle` exponen utilidades, pero los seis bundles actuales no las invocan. Sus suscripciones van directamente a `HeartbeatInstance`.

## Mocks y medidas reales: dos rutas, no un único proveedor

La selección inline es exactamente `!!(window.chrome && window.chrome.webview)`:

| Entorno detectado | Resultado |
| --- | --- |
| Sin `chrome.webview` | `mocks_disabled === false`: el simulador puede iniciar sus bloques para el título `Panel Combinado`. |
| Con `chrome.webview` | `mocks_disabled === true`: el simulador retorna antes de crear temporizadores, aunque falte la API nativa. |

Los bundles y Heartbeat **siguen inicializándose en modo mock**. La separación visual la imponen `RainmeterUtils.setField`, `setState` y `setPathD`: no escriben cuando el flag es estrictamente `false`; con `true` o sin definir sí pueden hacerlo.

El simulador escribe texto y atributos `d` directamente, con sus propios `setInterval(..., 1000)`, buffers y series aleatorias, fuera del Heartbeat. No es una reproducción completa de la telemetría: quedan placeholders, por ejemplo el bloque inferior de CPU, TOP y campos del panel derecho de red en esta página. Los valores de ambos lados pueden provenir de series simuladas independientes.

## Puente nativo y fallback

[`COMBINADO.ini`](../COMBINADO/COMBINADO.ini) define `Update=1000`; su medida `[Web]` usa `Plugin=WebView`, abre el HTML local y declara `HostObject=Native.api,RainmeterAPI`. Las medidas combinan UsageMonitor, memoria, registro, discos y red. Los índices de HWiNFO se incluyen desde [`HWiNfo.inc`](../@Resources/HWiNfo.inc): son configuración del equipo, no autodetección; algunos están vacíos.

En `rainmeter-utils.js`:

- `getAPI` expone `findNativeAPI`: busca `window.RainmeterAPI`, `window.RM` y los aliases síncronos de WebView `RM`, `RainmeterAPI`, `Rainmeter`.
- Sin API devuelve un objeto marcado `__isFallback`, cuyas medidas retornan `0` y `""`. Es una protección de ejecución, **no** el generador de la demo.
- `whenReady` reintenta a intervalos de 200 ms, con contador compartido y tope de 10 reintentos; luego programa el callback a 300 ms, incluso con fallback. Diagnostica una vez la conexión o su ausencia.
- `getMeasure` intenta el nombre original y luego minúsculas, y cachea wrappers válidos. `MeasureWrapper` admite `GetValue` → `GetNumber` → `DoubleValue`, y `GetString` → `StringValue`; ante ausencia/error vuelve a cero/cadena vacía.
- `updateAll` llama a `update`, pero `MeasureWrapper.update` está desactivado: la actualización efectiva de las medidas depende de Rainmeter y sus `UpdateDivider`.

La acción inline **Clear** espera el puente y sólo envía `!CommandMeasure RunMemClean "Run"` si existe `api.Bang`. El INI actual no define `RunMemClean`; no es una limpieza funcional garantizada por este repositorio.

## Heartbeat, bundles y gráficos

`bootstrap-hb.js` arranca un reloj nominal de **1000 ms** con espera inicial de disponibilidad. `Heartbeat.start` tiene un límite de espera propio de 1200 ms y agrega los 500 ms configurados por el bootstrap antes del primer tick; esto no garantiza que todos los bundles estén listos.

`Heartbeat._tick` recorre `measure` → `compute` → `render`, aplicando `divider` y orden de suscripción. Los bundles declaran tres callbacks con estas responsabilidades:

| Callback | Qué hace el código actual |
| --- | --- |
| `measure` | Llama a `updateAll`; no fuerza una actualización nativa con los wrappers actuales. |
| `compute` | Lee números/cadenas, convierte unidades y calcula estado local. CPU, memoria, GPU, disco y red también alimentan buffers de 60 puntos. |
| `render` | Formatea con `AlertHelper`, escribe mediante `RainmeterUtils` y convierte buffers a paths con `GraphHelper`. TOP sólo actualiza sus listas de texto. |

**Excepción de planificación:** los bundles llaman, por ejemplo, `subscribe('cpu-m', measure, { phase: 'measure' })`. En esa sobrecarga, `Heartbeat.subscribe` interpreta el primer argumento como fase e ignora `opts.phase`; al no reconocer `cpu-m`, registra el callback en `render`. Ocurre también con los demás nombres de callbacks de estos bundles: no hay separación efectiva de las tres fases para ellos. Además, las lecturas están en `compute`, no exclusivamente en `measure`.

[`cpu.bundle.js`](../@Resources/web/bundle/cpu.bundle.js) permite seguir el flujo completo; [`disk.bundle.js`](../@Resources/web/bundle/disk.bundle.js) lo repite para índices 0 y 1. [`top.bundle.js`](../@Resources/web/bundle/top.bundle.js) es la excepción sin actualización de curvas TOP.

`GraphHelper.createRing`/`push` conservan el historial; `toPathFromRing` normaliza al rango elegido por cada bundle y genera `d`. `getSizeForPath` toma el tamaño del SVG y lo cachea. Los bundles usan límites locales cuando no existe `window.GraphScales`: el archivo de escalas no está cargado en este arranque.

## Quién controla cada parte del DOM

| Contrato | Responsable actual |
| --- | --- |
| `data-field` | Campos de texto buscados por `setField`/`setState`, opcionalmente dentro de una raíz. Los mocks usan sus propios selectores. |
| `data-series` | Identifica curvas y leyendas, enlaza estilos CSS y permite que los bundles actualicen SVG ya existentes. No genera los SVG. |
| `data-group`, `data-device-index`, `data-disk` | Agrupan hardware y delimitan discos; evitan mezclar los campos/curvas repetidos de los índices 0 y 1. |
| `data-lp-index`, `data-role="lp-grid"` | Identifican las curvas por hilo lógico y su contenedor CPU. |
| `data-ram-right`, `data-gpu-right`, `data-disk-right`, `data-net-right` | Selectores específicos de curvas derechas; los mocks y disco los usan. No todos los bundles usan `RightRefs`. |
| `.dashboard-body .right-panel[data-panel]` | El router inline muestra un panel entre `cpu`, `mem`, `gpu`, `disk`, `net`; persiste la selección en `combinado.panel.selected` y usa CPU por defecto. |
| IDs `cpu`, `ram`, `gpu`, `disk0`, `disk1`, `drivers` | El router aún los usa para clicks y clase `active` de títulos izquierdos; no todo el enlace es por atributos. |
| `data-grid="h"`, `data-grid-lines` | El cierre inline llama a `GraphHelper.addGrid`; para otros SVG de gráficos calcula 3 o 4 líneas según su altura lógica. |

Las alertas tampoco forman una tubería unificada: `AlertHelper.assignState` escribe `data-alert` con `normal/warn/crit`, pero `AlertText` observa `data-state` y espera `normal/alerta/peligro`. Este mapa conserva esa diferencia; no afirma que ambas capas estén conectadas.

## Archivos presentes fuera de este arranque

Lista acotada, contrastada con los scripts del HTML; no es un inventario ni una autorización para borrar:

| Archivo | Qué contiene, sin atribuirle ejecución actual |
| --- | --- |
| [`graph-hydrator.js`](../@Resources/web/graph-hydrator.js) | Construcción declarativa de SVG desde `data-graph`; la página actual trae los SVG escritos en HTML. |
| [`data-state.js`](../@Resources/web/data-state.js) | Utilidad de tokens de estado; no es el router inline actual. |
| [`palette-manager.js`](../@Resources/web/palette-manager.js) | Generación de variables de color; la página usa los estilos cargados, no este inicializador. |
| [`graph-scales.js`](../@Resources/web/graph-scales.js) | Constantes opcionales consultadas por los bundles, pero no suministradas por el HTML. |

La prueba de navegador [`palette-manager.test.js`](../@Resources/web/tests/palette-manager.test.js) tampoco se carga automáticamente; no forma parte del smoke de Node (`*.test.cjs`). Que un módulo exista, tenga comentarios de inicialización o una prueba no lo convierte en parte del arranque ni prueba que sobre.

## Límites y siguiente lectura

Este documento es una referencia breve de conexiones verificables en el código, no una validación del plugin, de los sensores ni de cada campo visible. Para probar la demo y ejecutar el smoke existente, seguí el [README principal](../README.md#comprobaciones-locales). La instalación detallada, configuración y resolución de problemas quedan fuera de este mapa.

El [DevLog](devlog/README.md) y la [retrospectiva](devlog/retrospective.md) conservan el recorrido histórico; no reemplazan este mapa del arranque actual.
