# Retrospectiva: experimentar, estabilizar y cerrar

Este texto resume decisiones y aprendizajes del proyecto. Complementa los artículos originales; no los reemplaza ni convierte sus objetivos históricos en compromisos futuros.

## 1. Una interfaz web dentro de Rainmeter

El punto de partida fue un desafío personal: integrar Rainmeter con HTML, CSS y JavaScript, usando WebView2 como host. El interés no era construir un framework, sino entender el recorrido completo entre una medida del sistema y su representación visual.

El autor corrigió fallos de acceso a datos mediante punteros de memoria en el plugin WebView de _khanhas_, con ayuda de IA, y probó la versión modificada hace unos meses. Esa es la versión utilizada para la integración nativa; el [primer artículo](01-v0.0.1-beginning.md) cuenta su origen. Su código y binario todavía no están publicados: queda por decidir entre este repositorio y un fork del proyecto original. Esta revisión documental no repitió las pruebas en Windows; eso no cambia la corrección y las pruebas ya realizadas por el autor.

## 2. Los mocks dejaron de ser un recurso transitorio

Los datos simulados permitieron trabajar en la interfaz sin depender constantemente de Windows, Rainmeter o sensores reales. El generador pasó de valores estáticos a series con variaciones y picos para explorar el comportamiento visual.

El [artículo sobre mocks](02-v0.0.1-mock.md) desarrolla esa búsqueda de un realismo suficiente para experimentar. No se pretendía construir un simulador físico del hardware.

La demo actual conserva ese beneficio: abrir el HTML en un navegador permite ver el widget en funcionamiento. Los mocks no completan todos sus campos, y los nombres de hardware visibles no son una detección de la máquina que lo abre.

## 3. SVG y actualización coordinada

Los gráficos SVG y las utilidades propias fueron una oportunidad para investigar escalas, buffers circulares y escritura directa sobre el DOM. El patrón Heartbeat organizó la actualización de los bundles alrededor de etapas de medición, cálculo y renderizado.

Los artículos originales relatan las observaciones de rendimiento de aquel momento. No deben leerse como un benchmark reproducido durante esta organización documental, ni como garantía de consumo para cualquier equipo. Tampoco todos los temporizadores del proyecto pertenecen al Heartbeat: el simulador mantiene sus propios ciclos.

## 4. Estabilizar también fue recortar

El [artículo de transición a v0.0.2](03-v0.0.2-awakening.md) refleja el cambio de intención: pasar de un experimento personal a algo que pudiera mostrarse y explicarse. La limpieza y el recorte de funcionalidades fueron parte de ese camino, no pasos obligatorios hacia un producto más grande.

Los registros de estabilización también documentaron problemas concretos: nombres de medidas y selectores de disco que no coincidían, índices de hilos duplicados y funciones repetidas. El aprendizaje general fue que una integración depende tanto de esos contratos pequeños como de sus componentes principales.

## 5. La documentación también necesitó un cierre

Durante el desarrollo se exploraron propuestas y pruebas de concepto que no forman parte del arranque actual, descrito en el [mapa técnico](../architecture.md):

- **Direccionamiento declarativo:** se propuso resolver destinos en orden `data-target` JSON → atributos paralelos `data-target-panel`/`data-target-subpanel` → fallback `data-subpanel` y panel activo. Quedó como propuesta sin implementar, no como contrato de la navegación actual.
- **Hidratación de gráficos:** se exploró generar SVG desde `data-graph` para reducir marcado repetido. [`graph-hydrator.js`](../../@Resources/web/graph-hydrator.js) existe, pero el HTML actual no lo carga y contiene sus SVG; no se atribuye una causa ni una fecha a ese cambio.
- **Estado por tokens:** el piloto de `DataState` proponía tokens como `active`, `selected` y `open`, con una posible extensión a ARIA. [`data-state.js`](../../@Resources/web/data-state.js) tampoco se carga hoy; esa PoC no describe el sistema actual de alertas.

El roadmap buscaba consolidar utilidades, revisar el fork y facilitar distribución y configuración. Explica una intención de aquella etapa, no una lista de errores confirmados ni un compromiso de completar cada función. El cierre con alcance reducido deja esas ampliaciones fuera del proyecto terminado.

Por eso esta organización separa dos lecturas:

- **El README y el índice documental** presentan lo que alguien puede explorar ahora.
- **El DevLog** conserva el recorrido, incluso cuando un capítulo describe una idea abandonada o un objetivo que después cambió.

Esta retrospectiva resume el sentido de esas decisiones, no una lista de tareas pendientes.

## Estado final

El autor da por terminado el proyecto en su alcance actual, después de recortar funcionalidades y cerrar esta etapa de aprendizaje. Las menciones a roadmaps y versiones futuras en los artículos originales pertenecen al momento en que fueron escritos.

La presentación pública busca que se pueda ver el resultado, probar la demo y entender el recorrido. La documentación técnica detallada y una posible reestructuración del código quedan fuera de este cierre documental.

## Lecturas de origen

- [Comienzos del proyecto](01-v0.0.1-beginning.md).
- [Sí, Mocking Data. No es broma.](02-v0.0.1-mock.md).
- [Transición a v0.0.2: Awakening y Nuevo Enfoque](03-v0.0.2-awakening.md).

[Volver al DevLog](README.md) · [Documentación](../README.md) · [Proyecto](../../README.md)
