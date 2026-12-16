# Migración a WebView2

El destino es [NSTechBytes/WebView2 v1.0.0](https://github.com/NSTechBytes/WebView2/releases/tag/v1.0.0). El usuario confirmó el funcionamiento nativo del dashboard; no se afirma que exista un instalador o distribución verificados.

## Requisitos y configuración

Se necesitan Windows, Rainmeter, el runtime WebView2 y el plugin compatible. Los sensores HWiNFO dependen de la configuración del equipo. El skin utiliza:

```ini
[Web]
Measure=Plugin
Plugin=WebView2
URL=file:///#CURRENTPATH#index.html
X=0
Y=0
W=680
H=720
```

La geometría fija coincide con el fondo de 680×720. Sin `W` y `H`, WebView2 usa 800×600 por defecto; la captura aportada por el usuario mostró una franja blanca inferior. La corrección aún no se ha verificado mediante una nueva captura.

El plugin registra `RainmeterAPI` síncronamente; no necesita la opción antigua `HostObject`.

## Contrato de medidas

El host nuevo ofrece `ReplaceVariables`, no `GetMeasure`. El adaptador mantiene el camino anterior para hosts que sí ofrecen `GetMeasure`. Para números consulta `[MeasureName:32]`, formato decimal fijo de hasta 32 posiciones; no es acceso al double original. Valores por debajo de 1e-32 pueden redondearse, y JavaScript también limita precisión y rango. Para texto consulta `[MeasureName]`, conservando incluso texto vacío. Las lecturas son actuales aunque el wrapper se reutilice.

Referencias sin resolver, números vacíos o inválidos y errores del host producen el valor de compatibilidad 0 o cadena vacía con marca de no disponible y diagnóstico deduplicado; ese 0 no representa un dato válido.

## Uso agregado de CPU

`CPU_TOTAL` usa la medida nativa `CPU` de Rainmeter con `Processor=0`. El resumen, su gráfica y la alerta leen ese total, no el promedio de índices VSB que pueden corresponder a temperatura o reloj en otro equipo. Las lecturas por hilo siguen separadas y requieren sus propios índices HWiNFO.

## Acción de limpieza de memoria retirada

El panel ya no ofrece el botón `Clear` ni envía `!CommandMeasure RunMemClean "Run"`. Esa acción no tenía una medida `RunMemClean` configurada en el skin actual; retirarla evita ofrecer una operación que no puede ejecutarse. No se implementa un limpiador alternativo ni se modifica la telemetría de memoria.

## Verificación

`node --test @Resources/web/tests/*.test.cjs` usa dobles del host: no verifica COM, el plugin instalado, sensores ni el renderizado nativo. La suite local y la verificación independiente pasaron 24/24 pruebas; las cinco pruebas nuevas del puente también pasaron de forma aislada.

La prueba separada en Rainmeter 4.5.28.3936 con la DLL x64 publicada de WebView2 v1.0.0 confirmó carga y descarga del plugin, pero no obtuvo el resultado estructurado de CPU/DOM. El primer intento no registró el skin nuevo; después del refresco autorizado, un intento rechazó la ruta de salida de `!WriteKeyValue`. La última corrección del canal de resultados tampoco produjo lecturas verificables. Esos intentos no validaron el renderizado, los sensores ni el refresco completo del dashboard. Posteriormente, el usuario confirmó que el dashboard nativo funciona y señaló la franja blanca inferior. La disponibilidad de la DLL y las pruebas con dobles por sí solas no verifican los sensores ni el renderizado.
