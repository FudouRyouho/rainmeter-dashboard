# Heartbeat

`Heartbeat` ejecuta las fases `measure`, `compute` y `render` en ese orden en cada ciclo. Dentro de cada fase, `order` menor se ejecuta primero; con igual prioridad se conserva el orden de registro.

```js
heartbeat.subscribe({ id: 'cpu-m', phase: 'measure', run: measure });
heartbeat.subscribe({ id: 'cpu-c', phase: 'compute', run: compute, order: 10, divider: 2 });
heartbeat.unsubscribe('cpu-m');
```

Los identificadores deben ser estables y distintos; registrar nuevamente el mismo ID reemplaza su callback. `divider` determina la frecuencia en ciclos (por defecto 1); `-1` desactiva la suscripción. `order` por defecto es 100. La forma heredada recibe el **nombre de fase**, no el ID, como primer argumento:

```js
heartbeat.subscribe('measure', measure, { id: 'cpu-m', order: 10 });
```

En esa forma `phase` dentro de opciones no selecciona la fase. La instrumentación expone tiempos por fase en `heartbeat.metrics.lastTick.phases`.
