# Migración a WebView2

El destino es [NSTechBytes/WebView2 v1.0.0](https://github.com/NSTechBytes/WebView2/releases/tag/v1.0.0). La integración nativa aún requiere validación en Windows; no se afirma que exista un instalador o distribución verificados.

## Requisitos y configuración

Se necesitan Windows, Rainmeter, el runtime WebView2 y el plugin compatible. Los sensores HWiNFO dependen de la configuración del equipo. El skin utiliza:

```ini
[Web]
Measure=Plugin
Plugin=WebView2
URL=file:///#CURRENTPATH#index.html
```

El plugin registra `RainmeterAPI` síncronamente; no necesita la opción antigua `HostObject`.

## Contrato de medidas

El host nuevo ofrece `ReplaceVariables`, no `GetMeasure`. El adaptador mantiene el camino anterior para hosts que sí ofrecen `GetMeasure`. Para números consulta `[MeasureName:32]`, formato decimal fijo de hasta 32 posiciones; no es acceso al double original. Valores por debajo de 1e-32 pueden redondearse, y JavaScript también limita precisión y rango. Para texto consulta `[MeasureName]`, conservando incluso texto vacío. Las lecturas son actuales aunque el wrapper se reutilice.

Referencias sin resolver, números vacíos o inválidos y errores del host producen el valor de compatibilidad 0 o cadena vacía con marca de no disponible y diagnóstico deduplicado; ese 0 no representa un dato válido.

## Verificación

`node --test @Resources/web/tests/*.test.cjs` usa dobles del host: no verifica COM, el plugin instalado, sensores ni el renderizado nativo. La suite local y la verificación independiente pasaron 24/24 pruebas; las cinco pruebas nuevas del puente también pasaron de forma aislada.

La prueba separada en Rainmeter 4.5.28.3936 con la DLL x64 publicada de WebView2 v1.0.0 confirmó carga y descarga del plugin, pero no obtuvo el resultado estructurado de CPU/DOM. El primer intento no registró el skin nuevo; después del refresco autorizado, un intento rechazó la ruta de salida de `!WriteKeyValue`. La última corrección del canal de resultados tampoco produjo lecturas verificables. No se validaron el renderizado, los sensores ni el refresco completo del dashboard.

La aceptación nativa sigue pendiente: revisar la consola de WebView2 y comprobar medidas independientes de HWiNFO, su representación en la interfaz y los sensores configurados en ese equipo. La disponibilidad de la DLL y las pruebas con dobles no bastan para declarar el reemplazo validado.
