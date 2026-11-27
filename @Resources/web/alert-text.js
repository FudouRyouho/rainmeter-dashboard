/**
 * Helper de texto: aplica clases de color según `data-alert` en cada ítem.
 * `data-alert` es el único contrato de severidad: lo escribe
 * `AlertHelper.assignState` con `normal | warn | crit`. (`data-state` queda
 * reservado a los tokens de UI de `DataState`.) Ver docs/alert-contract.md.
 *
 * data-alert → clase (nombres de clase CSS sin cambios):
 *  - normal → .text-normal
 *  - warn   → .text-alerta
 *  - crit   → .text-peligro
 */
(function () {
  const MAP = { normal: 'text-normal', warn: 'text-alerta', crit: 'text-peligro' };

  /**
   * Aplica la clase de color correspondiente al estado del elemento.
   * @param {Element} el
   */
  function apply(el) {
    if (!el) return;
    const state = el.getAttribute('data-alert');
    if (!state) return;
    el.classList.remove('text-normal', 'text-alerta', 'text-peligro');
    el.classList.add(MAP[state] || 'text-normal');
  }

  /** Escanea el documento y aplica clases a todos los elementos con `data-alert`. */
  function scan() {
    document.querySelectorAll('[data-alert]').forEach(apply);
  }

  // Observa cambios de `data-alert` en todo el árbol
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes' && m.attributeName === 'data-alert') {
        apply(/** @type {Element} */ (m.target));
      }
    }
  });

  function start() {
    if (!document.body) return;
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-alert'] });
    scan();
  }

  // Inicia cuando el documento esté listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  // Exponer API mínima por si se requiere re-escaneo manual
  window.AlertText = { scan };
})();