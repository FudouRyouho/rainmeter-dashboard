// Translate canonical and legacy alert attributes to the existing text colors.
(function () {
  const MAP = { normal: 'text-normal', warn: 'text-alerta', crit: 'text-peligro', alerta: 'text-alerta', peligro: 'text-peligro' };

  function apply(el, attribute) {
    if (!el) return;
    const state = el.getAttribute(attribute);
    if (!state) return;
    el.classList.remove('text-normal', 'text-alerta', 'text-peligro');
    el.classList.add(MAP[state] || 'text-normal');
  }

  function scan() {
    document.querySelectorAll('[data-alert], [data-state]').forEach(el => {
      apply(el, el.hasAttribute('data-alert') ? 'data-alert' : 'data-state');
    });
  }

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes') apply(m.target, m.attributeName);
    }
  });

  function start() {
    if (!document.body) return;
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-alert', 'data-state'] });
    scan();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  window.AlertText = { scan };
})();
