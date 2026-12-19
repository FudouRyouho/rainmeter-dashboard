# Notas provisionales para configurar datos nativos

**Referencia de ajustes, no una guía de instalación.** Estas notas siguen el INI y el código actual. La versión modificada del plugin fue probada por el autor; en esta revisión documental no se volvió a ejecutar Rainmeter ni a verificar sensores en Windows. La demo del navegador usa datos simulados. Para seguir el arranque, usá el [mapa técnico actual](architecture.md).

## Fuentes y dependencias actuales

La referencia de configuración es [`COMBINADO/COMBINADO.ini`](../COMBINADO/COMBINADO.ini), no los ejemplos antiguos. Sus comentarios también pueden describir otra etapa: conviene leer la definición efectiva de cada medida.

| Fuente | Símbolos del INI y función |
| --- | --- |
| Rainmeter + UsageMonitor | `CPU_TOTAL`: `Processor Information` / `% Processor Utility`, `Name=_Total`; `PROCESS_COUNT` y `THREAD_COUNT`: `System` / `Processes` y `Threads`. Revisar la instancia del contador en el equipo. |
| Registro + Calc | `CPU_BASE_FREQUENCY` lee `~MHz`; `CPU_PERF_PERCENT` usa `% Processor Performance`. `CPU_CLOCK_MHZ` combina ambos; no es una lectura directa del reloj de HWiNFO. |
| HWiNFO, salida VSB al registro | `CPU_TEMP_C_REG`, `CPU_THREAD_*_LOAD`, `GPU_*_REG` y algunas medidas de disco. Dependen de que existan los valores de sensores en el hive/base configurados. |
| Memoria de Rainmeter + UsageMonitor | `PHYS_TOTAL` usa `PhysicalMemory`; `COMMIT_LIMIT` usa **`SwapMemory`**, aunque el comentario mencione UsageMonitor. `AVAILABLE_MB`, `COMMITTED_BYTES`, `CACHE_BYTES` usan contadores `Memory`. |
| FreeDiskSpace + UsageMonitor + registro | `DISK_0_*` y `DISK_1_*` mezclan capacidad/libre, transferencia/latencia y actividad; no todos los porcentajes tienen la misma fuente. |
| Red y sistema | `NetIn`/`NetOut`, `SysInfo`, `PingPlugin`, `WebParser` y `SYS_UPTIME`. Las dependencias externas se distinguen abajo. |
| Procesos | `TopCPU1..5`, `TopRAM1..5`, `TopIO1..5`: UsageMonitor con aliases CPU/RAM/IO, `Index`, `Blacklist` y `Rollup=1`. No copiar opciones de ordenamiento históricas que el INI actual no declara. |
| Host WebView | `[Web]`: `Plugin=WebView`, HTML local y `HostObject=Native.api,RainmeterAPI`. El puente JS busca aliases en `findNativeAPI`. |

`CT_MAX_TEMP` y `CT_CPU_SPEED` declaran CoreTemp pero están **deshabilitadas** (`Disabled=1`): no son la ruta de temperatura CPU utilizada hoy.

## Ajustes que pertenecen a cada máquina

- **VSB:** [`@Resources/HWiNfo.inc`](../@Resources/HWiNfo.inc) centraliza parte del mapeo, con `HWi_Reg_Hive=HKEY_CURRENT_USER` y `HWi_Reg_Base=SOFTWARE\HWiNFO64\VSB`. Los índices identifican sensores de una configuración local; no son valores universales. Comprobá la correspondencia de cada índice con los sensores de tu equipo.
- **Campos incompletos:** `HWiNFO_CPU_VCORE` y `HWiNFO_CPU_FAN` están vacíos. `CPU_VCORE_RAW` y `CPU_FAN_RPM_REG` construyen `ValueRaw#variable#`: con esas asignaciones falta el sufijo de sensor. Además, `GPU_VRAM_USAGE_PCT_REG` referencia `HWiNFO_GPU_VRAM_USAGE_PCT`, no definido en el include leído. No se verificó qué devuelve Rainmeter en esos casos.
- **VRAM calculada:** `GPU_VRAM_TOT_TOTAL_MB` suma disponible y usada; el fallback intenta derivar un total desde porcentaje. `GPU_VRAM_DED_TOTAL_MB` es un proxy a ese resultado, no una detección independiente de capacidad dedicada.
- **Discos:** el INI fija `C:` para índice 0 y `D:` para índice 1, tanto en `Name` como en `Drive`. También contiene referencias directas `ValueRaw66`, `67`, `68` (lectura/escritura/uso del disco 0) y `ValueRaw76`, `77` (lectura/escritura del disco 1), fuera del include. Son valores locales a revisar, no recomendaciones. `DISK_1_USAGE_PCT`, en cambio, usa `LogicalDisk` / `% Disk Time`.
- **Hilos lógicos:** hay 16 medidas `CPU_THREAD_0_LOAD`…`CPU_THREAD_15_LOAD` y variables `HWiNFO_CPU_T0`…`T15`. El comentario antiguo del INI indica un rango distinto al include actual: validar correspondencia y cantidad en el equipo, sin asumir que cualquier CPU tiene esa topología. [`cpu.bundle.js`](../@Resources/web/bundle/cpu.bundle.js), `start`/`compute`, enumera esas 16 medidas y prefiere su promedio si es positivo; si no, usa `CPU_TOTAL`.

## Red: medición local y consultas salientes

`NetUp`/`NetDown` usan `Interface=Best`, `UseBits=1` y `AverageSize=2`; sus totales usan `Cumulative=1`. Revisá la interfaz seleccionada en tu equipo. `IP0`…`IP3` consultan `SysInfoType=IP_ADDRESS` con índices 0…3: la enumeración de adaptadores depende del equipo.

`PingExt` apunta a **8.8.8.8** (`UpdateRate=2000`); `PublicIP` consulta **https://api.ipify.org** con WebParser (`UpdateRate=600`). Son destinos externos explícitos: conectividad, permisos de salida y disponibilidad del servicio pueden afectar esas lecturas sin demostrar un fallo de sensores o del puente. Comprobá esas consultas desde el equipo que ejecutará Rainmeter.

## Síntomas no equivalen a causas

| Observación posible | Qué permite investigar, sin atribuir causa automática |
| --- | --- |
| Ceros o cadenas vacías en muchos campos | [`rainmeter-utils.js`](../@Resources/web/rainmeter-utils.js), `findNativeAPI`/`whenReady`, diagnostica fallback; éste devuelve `0`/`""`. Una medida ausente también puede degradar a cero. Verificar primero el puente y luego la medida. |
| Voltaje, ventilador o sensor sin dato | Contrastar hive/base, include, sufijo y existencia del sensor. Los vacíos citados son evidencia estática; no prueban por sí solos el síntoma real en Windows. |
| Valores que parecen no renovarse | En [`rainmeter-utils.js`](../@Resources/web/rainmeter-utils.js), `updateAll` llama a `MeasureWrapper.update`, cuyo cuerpo está desactivado: no fuerza actualización nativa. Revisar el ciclo de Rainmeter y `UpdateDivider` en el INI. |
| Demo correcta, host sin datos | La detección de `chrome.webview` desactiva mocks aunque falte la API. El resultado visual del navegador no prueba ni el binario nativo ni los índices. |

## Plugin modificado: publicación pendiente

La integración nativa utiliza la versión del plugin WebView que el autor modificó para corregir el acceso a datos mediante punteros de memoria y probó hace unos meses. El [primer artículo del DevLog](devlog/01-v0.0.1-beginning.md) cuenta el origen de esa corrección.

Su código y binario todavía no están publicados. Queda por decidir si se publicarán en este repositorio o en un fork del proyecto original; por eso estas notas no permiten obtener aún esa dependencia para una instalación nueva. La publicación pendiente es distinta de esta revisión documental, en la que no se pudieron repetir las pruebas de integración en Windows.

[Volver a documentación](README.md)
