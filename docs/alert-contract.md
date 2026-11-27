# Contrato de alertas

Un solo vocabulario entre escritor, observador y CSS:

| Pieza | Archivo | Papel |
| --- | --- | --- |
| Cálculo | `@Resources/web/alert-helper.js` | `computeState(valor, cfg)` devuelve `normal`, `warn` o `crit`; `assignState` lo escribe en `data-alert`. |
| Observador | `@Resources/web/alert-text.js` | Observa `data-alert` y deja una sola clase de texto: `normal`→`.text-normal`, `warn`→`.text-alerta`, `crit`→`.text-peligro`. |
| Color | `@Resources/web/style.css` | Define esas tres clases (`--text-normal/alerta/peligro`). |

`data-state` ya no participa en las alertas: pertenece a los tokens de UI de `DataState`.

## Espacio usado del disco (`disk-usedPct`)

Política elegida: **sin umbral, siempre `normal`**. `@Resources/web/alert-config.js` la declara de forma explícita (`direction: 'none'`); una clave ausente produce el mismo resultado. Es una decisión de producto, no una evaluación: `normal` significa «sin umbral definido», no «espacio sano». No se fijan cifras para esta clave.

No confundir con claves existentes y distintas: `disk-freePct` (espacio libre, `low_is_bad` 20/10) y `disk-usagePct` (actividad/tiempo de disco, `high_is_bad` 80/95). Un 90 % usado equivale a 10 % libre, pero solo `disk-freePct` lo evalúa como crítico.
