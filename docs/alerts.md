# Alertas de texto

El escritor publica `data-alert` con `normal`, `warn` o `crit`. El observador aplica respectivamente las clases existentes `text-normal`, `text-alerta` y `text-peligro`. También acepta la entrada heredada `data-state` con `normal`, `alerta` o `peligro`; un cambio posterior en cualquiera de los atributos actualiza el color. En un escaneo inicial prevalece `data-alert` cuando ambos existen.

## Espacio ocupado del disco

Si falta `disk-usedPct` en `ALERT_INDEX`, el porcentaje **ocupado** avisa desde 90 % y es crítico desde 95 %, incluidos ambos límites. No es el porcentaje libre `disk-freePct` ni la actividad `disk-usagePct`; sus configuraciones permanecen independientes.

Una configuración explícita tiene prioridad y usa el formato existente, por ejemplo:

```js
'disk-usedPct': { direction: 'high_is_bad', warn: 85, crit: 92 },
```

En este ejemplo 85 % ya es aviso y 92 % ya es crítico.
