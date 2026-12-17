/**
 * Rainmeter bridge and UI helpers for legacy measure objects and synchronous
 * WebView2 value expansion. Native reads remain distinct from browser mocks.
 */

(function (window) {
  'use strict';

  // Rainmeter communication.

  var _measureCache = {};

  // Diagnostics are deduplicated by kind|stage|name|message and kept in local JS state.
  var _diagSeen = {};
  var _diagnostics = [];

  function reportDiagnostic(kind, stage, name, error, text) {
    var msg = error ? String((error && error.message) || error) : '';
    var key = [kind, stage, name || '', msg].join('|');
    if (_diagSeen[key]) return;
    _diagSeen[key] = true;
    var record = { kind: kind, stage: stage, name: name || null, error: error || null, message: text };
    _diagnostics.push(record);
    try {
      console.warn('%c[RainmeterAPI] ' + text + ' (stage: ' + stage + (name ? ', measure: ' + name : '') + (msg ? ', error: ' + msg : '') + ')',
        'color: #ff9800; font-weight: bold;', error || '');
    } catch (e) { }
  }

  function makeFallback() {
    return {
      __isFallback: true,
      GetMeasure: function() { return { GetValue: function(){return 0;}, GetString: function(){return "";}, Update: function(){} }; },
      Execute: function(b) { console.log("[RM Fallback] Execute:", b); }
    };
  }

  function contract(api) {
    try { if (typeof api.GetMeasure === 'function') return 'legacy'; } catch (e) { }
    try { if (typeof api.ReplaceVariables === 'function') return 'replace'; } catch (e) { }
    return null;
  }

  // Returns { api, fallback, kind, stage, error }. Fallback status is tracked here,
  // never read from the (possibly COM-backed) api object.
  function discoverAPI() {
    var kind = 'missing-bridge', stage = 'window', error = null, errorStage = null;
    try {
      if (window.RainmeterAPI && contract(window.RainmeterAPI)) return { api: window.RainmeterAPI, fallback: false };
      if (window.RM && contract(window.RM)) return { api: window.RM, fallback: false };

      var wv = window.chrome && window.chrome.webview;
      if (wv) {
        kind = 'bridge-discovery-failed'; stage = 'chrome.webview.hostObjects';
        var sync = wv.hostObjects && wv.hostObjects.sync;
        if (sync) {
          var aliases = ['RM', 'RainmeterAPI', 'Rainmeter'];
          for (var i = 0; i < aliases.length; i++) {
            stage = 'hostObjects.sync.' + aliases[i];
            try {
              var proxy = sync[aliases[i]];
              if (proxy && contract(proxy)) return { api: proxy, fallback: false };
            } catch (e) {
              if (!errorStage) { error = e; errorStage = stage; }
            }
          }
        }
      }
    } catch (e) { error = e; }
    return { api: makeFallback(), fallback: true, kind: kind, stage: errorStage || stage, error: error };
  }

  function findNativeAPI() { return discoverAPI().api; }

  function describeUnavailable(d) {
    if (d.kind === 'bridge-discovery-failed') {
      return 'No disponible: usando fallback; el transporte WebView existe pero no se encontró el host nativo, las medidas son no disponibles (no son 0 válidos).';
    }
    return 'No disponible: usando fallback; no hay puente Rainmeter, las medidas son no disponibles (no son 0 válidos).';
  }

  function MeasureWrapper(name, nativeObj, unavailable) {
    this.name = name;
    this.native = nativeObj;
    this.ok = !!nativeObj;
    this.unavailable = !!unavailable || !nativeObj;
  }

  MeasureWrapper.prototype.getValue = function () {
    if (!this.native) return 0;
    try { return this.native.GetValue(); } catch (originalError) {
      try { return this.native.GetNumber(); } catch (alternateError) { }
      try {
        var value = this.native.DoubleValue;
        if (value !== undefined) return value;
      } catch (propertyError) { }
      reportDiagnostic('measure-unavailable', 'getValue', this.name, originalError, 'Medida no disponible: se devuelve 0 por compatibilidad');
      return 0;
    }
  };

  MeasureWrapper.prototype.getString = function () {
    if (!this.native) return "";
    try { return this.native.GetString(); } catch (originalError) {
      try {
        var value = this.native.StringValue;
        if (value !== undefined) return value;
      } catch (propertyError) { }
      reportDiagnostic('measure-unavailable', 'getString', this.name, originalError, 'Medida no disponible: se devuelve "" por compatibilidad');
      return "";
    }
  };

  MeasureWrapper.prototype.getNumber = function() { return this.getValue(); };

  MeasureWrapper.prototype.update = function () {
    // Rainmeter updates measures each cycle; do not flood it with update bangs.
  };

  var Rainmeter = {
    _api: null,
    
    getMeasure: function (name) {
      if (!this._api) { var d0 = discoverAPI(); this._api = d0.api; this._fallback = d0.fallback; }
      if (!this._api) return new MeasureWrapper(name, null);

      if (_measureCache[name]) return _measureCache[name];

      if (this._fallback) {
        reportDiagnostic('measure-unavailable', 'GetMeasure', name, null, 'Medida no disponible: no hay puente nativo');
        return (_measureCache[name] = new MeasureWrapper(name, this._api.GetMeasure(name), true));
      }

      if (contract(this._api) === 'replace') {
        var api = this._api;
        var adapted = new MeasureWrapper(name, {});
        function readValue(numeric) {
          var ref = '[' + name + (numeric ? ':32' : '') + ']';
          try {
            if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error('Invalid measure name');
            var result = api.ReplaceVariables(ref);
            if (typeof result !== 'string' || result === ref || (numeric && (!result.trim() || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(result.trim()) || !isFinite(Number(result))))) {
              throw new Error('Unresolved or invalid measure value');
            }
            adapted.unavailable = false;
            return numeric ? Number(result) : result;
          } catch (e) {
            adapted.unavailable = true;
            reportDiagnostic('measure-unavailable', numeric ? 'getValue' : 'getString', name, e, 'Medida no disponible: lectura falló');
            return numeric ? 0 : '';
          }
        }
        adapted.getValue = function () { return readValue(true); };
        adapted.getString = function () { return readValue(false); };
        return (_measureCache[name] = adapted);
      }

      try {
        var nativeM = this._api.GetMeasure(name);
        if (!nativeM) nativeM = this._api.GetMeasure(name.toLowerCase());
        
        var wrapper = new MeasureWrapper(name, nativeM);
        if (wrapper.ok) _measureCache[name] = wrapper;
        else reportDiagnostic('measure-unavailable', 'GetMeasure', name, null, 'Medida no disponible: el host no devolvió la medida');
        return wrapper;
      } catch (e) {
        reportDiagnostic('measure-unavailable', 'GetMeasure', name, e, 'Medida no disponible: GetMeasure falló');
        return new MeasureWrapper(name, null);
      }
    },

    _retries: 0,

    whenReady: function (cb) {
      var self = this;
      var d = discoverAPI();
      if (d.fallback && this._retries < 10) {
        this._retries++;
        setTimeout(function () { self.whenReady(cb); }, 200);
        return;
      }
      var api = d.api;
      this._api = api;
      this._fallback = d.fallback;
      setTimeout(function () { 
        if (d.fallback) {
          reportDiagnostic(d.kind, d.stage, null, d.error, describeUnavailable(d));
        } else if (!window.__RM_DIAGNOSED) {
          window.__RM_DIAGNOSED = true;
          console.info('%c[RainmeterAPI] Conectado exitosamente.', 'color: #4caf50; font-weight: bold;');
        }
        cb(api); 
      }, 300);
    }
  };

  // --- Capa de UI (Helpers) ---

  function mocksActive() {
    try { return typeof window !== 'undefined' && window.mocks_disabled === false; } catch (e) { return false; }
  }

  function setField(key, value, root) {
    if (mocksActive()) return;
    var ctx = root || document;
    var el = ctx.querySelector('[data-field="' + key + '"]');
    if (!el) {
      var mDot = /^disk(\d+)\.(.+)$/.exec(key);
      var mDash = /^disk-(\d+)-(.+)$/.exec(key);
      var idx = null, rest = null;
      if (mDot) { idx = mDot[1]; rest = mDot[2]; }
      else if (mDash) { idx = mDash[1]; rest = mDash[2]; }
      if (idx !== null && rest) {
        var isTileCtx = (ctx !== document) && ctx.getAttribute && ctx.getAttribute('data-disk') === String(idx);
        if (isTileCtx) { el = ctx.querySelector('[data-field="disk.' + rest + '"]'); }
        if (!el) { el = document.querySelector('[data-disk="' + idx + '"] [data-field="disk.' + rest + '"]'); }
      }
    }
    if (el) el.textContent = String(value);
  }

  function setState(key, value, cfgKey, root) {
    if (mocksActive()) return;
    var ctx = root || document;
    var el = ctx.querySelector('[data-field="' + key + '"]');
    if (!el) {
      var mDot = /^disk(\d+)\.(.+)$/.exec(key);
      var mDash = /^disk-(\d+)-(.+)$/.exec(key);
      var idx = null, rest = null;
      if (mDot) { idx = mDot[1]; rest = mDot[2]; }
      else if (mDash) { idx = mDash[1]; rest = mDash[2]; }
      if (idx !== null && rest) {
        var isTileCtx = (ctx !== document) && ctx.getAttribute && ctx.getAttribute('data-disk') === String(idx);
        if (isTileCtx) { el = ctx.querySelector('[data-field="disk.' + rest + '"]'); }
        if (!el) { el = document.querySelector('[data-disk="' + idx + '"] [data-field="disk.' + rest + '"]'); }
      }
    }
    if (!el) return;
    try { 
      var cfg = window.ALERT_INDEX && window.ALERT_INDEX[cfgKey];
      if (!cfg && cfgKey === 'disk-usedPct') cfg = { direction: 'high_is_bad', warn: 90, crit: 95 };
      var st = window.AlertHelper && window.AlertHelper.computeState(value, cfg);
      if (st) window.AlertHelper.assignState(el, st); 
    } catch (e) { }
  }

  function setPathD(el, d) {
    if (mocksActive()) return;
    if (el) el.setAttribute('d', d);
  }

  function getRightRoot(panelName) {
    try { return document.querySelector('.dashboard-body [data-panel="' + panelName + '"]') || document; } catch(e) { return document; }
  }

  function getRightField(panelName, fieldName) {
    return panelName + '-right-' + fieldName;
  }

  function bytesToGB(x) { return Math.round((Number(x) / 1073741824) * 10) / 10; }
  function bytesToKBps(x) { return Number(x) / 1024; }

  function getMeasures(api, names) {
    return names.map(function (n) { return Rainmeter.getMeasure(n); });
  }

  function updateAll(measures) {
    for (var k in measures) {
      var m = measures[k];
      if (m) {
        if (Array.isArray(m)) {
          for (var i = 0; i < m.length; i++) { if (m[i] && m[i].update) m[i].update(); }
        } else if (typeof m.update === 'function') {
          m.update();
        }
      }
    }
  }

  // Exponer API y utilidades unificadas
  window.Rainmeter = Rainmeter;
  window.RainmeterUtils = {
    getAPI: findNativeAPI,
    getDiagnostics: function () { return _diagnostics.slice(); },
    whenReady: Rainmeter.whenReady.bind(Rainmeter),
    getMeasure: function (api, name) { return Rainmeter.getMeasure(name); },
    getMeasures: getMeasures,
    updateAll: updateAll,
    setField: setField,
    setState: setState,
    setPathD: setPathD,
    getRightRoot: getRightRoot,
    getRightField: getRightField,
    bytesToGB: bytesToGB,
    bytesToKBps: bytesToKBps
  };

})(window);