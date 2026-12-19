# Documentación

Este espacio separa **cómo funciona el widget actual** de **cómo se llegó hasta él**.

## Probar el proyecto

Empezá por el [README principal](../README.md): incluye la demo en navegador, una captura y la diferencia entre los datos simulados y la integración con Rainmeter.

## Cómo funciona hoy

El [mapa técnico actual](architecture.md) sigue el arranque desde `index.html`: datos simulados y nativos, puente, Heartbeat, bundles, gráficos y responsables del DOM. También distingue módulos presentes que no se cargan en ese recorrido.

## Material para una futura guía

Las [notas provisionales de configuración](configuration-notes.md) describen las fuentes de datos y los ajustes de cada máquina. La versión modificada del plugin fue probada por el autor, pero su código y binario siguen sin publicarse. Las notas no sustituyen una guía de instalación ni ofrecen índices de sensores universales; esta revisión documental no repitió las pruebas en Windows.

## Historia del desarrollo

El [DevLog](devlog/README.md) conserva los artículos originales del autor, escritos durante el desarrollo. Sus ejemplos y decisiones pertenecen a la versión que relata cada capítulo; no son instrucciones de instalación vigentes.

| Lectura | Qué cuenta |
| --- | --- |
| [Comienzos](devlog/01-v0.0.1-beginning.md) | La integración inicial, SVG y el ciclo de actualización. |
| [Mocking Data](devlog/02-v0.0.1-mock.md) | Cómo los datos simulados permitieron desarrollar y explorar la interfaz. |
| [Awakening](devlog/03-v0.0.2-awakening.md) | La transición hacia limpieza y estabilización. |
| [Retrospectiva](devlog/retrospective.md) | Decisiones, aprendizajes y cierre del alcance del proyecto. |

## Alcance de esta documentación

Esta publicación reúne la presentación del widget, el mapa técnico del arranque actual y su historia. Las guías detalladas de instalación, configuración y resolución de problemas quedan para una etapa posterior; las notas provisionales no las sustituyen.
