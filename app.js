/* Organiza tus Finanzas · en solo 5 minutos al día
   App genérica: cualquier moneda, ingresos de varias fuentes y frecuencias.
   Todo se guarda en el dispositivo (localStorage). Sin servidores ni claves bancarias. */
'use strict';
(function () {
  const KEY = 'otf-app-v1';
  const APP = document.getElementById('app');

  /* ---------------- catálogos ---------------- */
  const MONEDAS = {
    MXN: ['es-MX', 'Peso mexicano', 'México'], USD: ['en-US', 'Dólar estadounidense', 'Estados Unidos / Ecuador / El Salvador / Panamá'],
    ARS: ['es-AR', 'Peso argentino', 'Argentina'], COP: ['es-CO', 'Peso colombiano', 'Colombia'], CLP: ['es-CL', 'Peso chileno', 'Chile'],
    PEN: ['es-PE', 'Sol peruano', 'Perú'], UYU: ['es-UY', 'Peso uruguayo', 'Uruguay'], PYG: ['es-PY', 'Guaraní', 'Paraguay'],
    BOB: ['es-BO', 'Boliviano', 'Bolivia'], GTQ: ['es-GT', 'Quetzal', 'Guatemala'], HNL: ['es-HN', 'Lempira', 'Honduras'],
    NIO: ['es-NI', 'Córdoba', 'Nicaragua'], CRC: ['es-CR', 'Colón', 'Costa Rica'], DOP: ['es-DO', 'Peso dominicano', 'República Dominicana'],
    VES: ['es-VE', 'Bolívar', 'Venezuela'], EUR: ['es-ES', 'Euro', 'España / Europa'], BRL: ['pt-BR', 'Real', 'Brasil'], CAD: ['en-CA', 'Dólar canadiense', 'Canadá']
  };
  const FREQ = {
    semanal: { n: 'Semanal', ppm: 52 / 12, per: 'semana', cada: 'cada semana' },
    catorcenal: { n: 'Catorcenal', ppm: 26 / 12, per: 'catorcena', cada: 'cada 14 días' },
    quincenal: { n: 'Quincenal', ppm: 2, per: 'quincena', cada: 'cada quincena' },
    mensual: { n: 'Mensual', ppm: 1, per: 'mes', cada: 'cada mes' }
  };
  const FUENTES = [
    { k: 'empleo', n: 'Empleo', i: '💼' }, { k: 'negocio', n: 'Negocio', i: '🏪' }, { k: 'freelance', n: 'Freelance / extras', i: '💻' },
    { k: 'renta', n: 'Renta', i: '🏠' }, { k: 'pension', n: 'Pensión / apoyo', i: '🤝' }, { k: 'otro', n: 'Otro ingreso', i: '➕' }
  ];
  const CATS = [
    { k: 'super', n: 'Súper y despensa', i: '🛒', f: 0.08 },
    { k: 'comida', n: 'Comida fuera y antojos', i: '🍔', f: 0.35 },
    { k: 'subs', n: 'Suscripciones y apps', i: '📺', f: 0.4 },
    { k: 'compras', n: 'Compras y ropa', i: '🛍️', f: 0.3 },
    { k: 'salidas', n: 'Salidas y diversión', i: '🎉', f: 0.3 },
    { k: 'otros', n: 'Otros gastos', i: '📦', f: 0.15 }
  ];
  const FIJOS_BASE = ['Renta o hipoteca', 'Luz, agua y gas', 'Internet y celular', 'Transporte o gasolina', 'Escuela o colegiaturas', 'Seguros'];
  const TIPOS = {
    tarjeta: { n: 'Tarjeta de crédito', i: '💳', tasa: 60 },
    tienda: { n: 'Tarjeta de tienda', i: '🏬', tasa: 70 },
    prestamo: { n: 'Préstamo', i: '🏦', tasa: 40 },
    msi: { n: 'Compra a meses sin intereses', i: '🗓️', tasa: 0 }
  };
  const METAS_PRE = [
    { i: '🏖️', n: 'Viaje en familia' }, { i: '🚗', n: 'Comprar un auto' }, { i: '🏠', n: 'Enganche de casa' },
    { i: '🏪', n: 'Poner un negocio' }, { i: '🎓', n: 'Estudios' }, { i: '💍', n: 'Boda' }, { i: '📱', n: 'Celular o compu' }, { i: '✨', n: 'Otra meta' }
  ];
  const PRIOS = { alta: 3, media: 2, baja: 1 };
  const COLORS = { fijos: '#0f2a4a', minimos: '#c2410c', extra: '#e8743b', fondo: '#1f8a5b', metas: '#2f5f8f', dia: '#7fa3c7', libre: '#c9d6e4' };

  /* ---------------- utilidades ---------------- */
  const uid = () => Math.random().toString(36).slice(2, 9);
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseISO = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const hoy = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  let fmtCache = {};
  function fmt(n, s) {
    const src = s || (UI && UI.view === 'wizard' && W ? W : S);
    const code = src && src.perfil ? src.perfil.moneda : 'MXN';
    const loc = (MONEDAS[code] || MONEDAS.MXN)[0];
    const k = code + loc;
    if (!fmtCache[k]) {
      try { fmtCache[k] = new Intl.NumberFormat(loc, { style: 'currency', currency: code, maximumFractionDigits: 0, minimumFractionDigits: 0 }); }
      catch (e) { fmtCache[k] = { format: (x) => '$' + Math.round(x).toLocaleString() }; }
    }
    return fmtCache[k].format(Math.round(n || 0));
  }
  const simbolo = () => fmt(0).replace(/[\d\s.,]/g, '').trim() || '$';
  function mesLabel(m, largo) {
    const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() + m, 1);
    return x.toLocaleDateString('es', { month: largo ? 'long' : 'short', year: 'numeric' }).replace('.', '');
  }
  function durTxt(m) {
    if (m == null || !isFinite(m)) return 'sin fecha';
    if (m <= 0) return 'ya';
    const a = Math.floor(m / 12), r = m % 12;
    if (!a) return m + (m === 1 ? ' mes' : ' meses');
    return a + (a === 1 ? ' año' : ' años') + (r ? ' y ' + r + (r === 1 ? ' mes' : ' meses') : '');
  }
  function monedaAuto() {
    const l = (navigator.language || 'es-MX').toLowerCase();
    const map = { 'es-mx': 'MXN', 'es-ar': 'ARS', 'es-co': 'COP', 'es-cl': 'CLP', 'es-pe': 'PEN', 'es-uy': 'UYU', 'es-py': 'PYG', 'es-bo': 'BOB', 'es-gt': 'GTQ', 'es-hn': 'HNL', 'es-ni': 'NIO', 'es-cr': 'CRC', 'es-do': 'DOP', 'es-ve': 'VES', 'es-es': 'EUR', 'es-us': 'USD', 'en-us': 'USD', 'es-ec': 'USD', 'es-sv': 'USD', 'es-pa': 'USD', 'pt-br': 'BRL', 'en-ca': 'CAD' };
    return map[l] || 'MXN';
  }
  const ICON = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    plan: 'M21 12A9 9 0 1 1 12 3v9z M15 3.5a9 9 0 0 1 5.5 5.5H15z',
    card: 'M2.5 6.5h19v11h-19z M2.5 10.5h19 M6.5 14.5h4',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h3',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plus: 'M12 5v14 M5 12h14', back: 'M15 18l-6-6 6-6', x: 'M18 6 6 18 M6 6l12 12', check: 'M20 6 9 17l-5-5',
    trash: 'M4 7h16 M9 7V4.5h6V7 M6.5 7l1 13h9l1-13', edit: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', next: 'M9 18l6-6-6-6'
  };
  const ic = (k, sz) => `<svg class="i" viewBox="0 0 24 24"${sz ? ` style="width:${sz}px;height:${sz}px"` : ''}><path d="${ICON[k]}"/></svg>`;

  /* ---------------- estado ---------------- */
  function nuevo() {
    return {
      v: 1, creado: iso(hoy()),
      perfil: { moneda: monedaAuto(), plan: 'quincenal', bono: 0 },
      ingresos: [{ id: uid(), tipo: 'empleo', nombre: 'Sueldo', monto: 0, frecuencia: 'quincenal' }],
      fijos: FIJOS_BASE.map((n) => ({ id: uid(), nombre: n, monto: 0 })),
      variables: { super: 0, comida: 0, subs: 0, compras: 0, salidas: 0, otros: 0 },
      deudas: [], ahorro: { fondo: 0 }, metas: [], gastos: [], aportes: [], estrategia: 'avalancha'
    };
  }
  function demo() {
    const s = nuevo();
    s.perfil.moneda = 'MXN'; s.perfil.plan = 'quincenal'; s.perfil.bono = 12000;
    s.ingresos = [{ id: uid(), tipo: 'empleo', nombre: 'Sueldo', monto: 13500, frecuencia: 'quincenal' }, { id: uid(), tipo: 'freelance', nombre: 'Ventas por catálogo', monto: 1800, frecuencia: 'mensual' }];
    const f = [6500, 900, 650, 1600, 0, 0]; s.fijos.forEach((x, i) => (x.monto = f[i]));
    s.variables = { super: 4800, comida: 3200, subs: 780, compras: 1900, salidas: 1500, otros: 900 };
    s.deudas = [
      { id: uid(), tipo: 'tarjeta', nombre: 'Tarjeta principal', saldo: 28400, tasa: 62, minimo: 1500 },
      { id: uid(), tipo: 'tienda', nombre: 'Tarjeta de tienda', saldo: 9600, tasa: 75, minimo: 650 },
      { id: uid(), tipo: 'prestamo', nombre: 'Préstamo personal', saldo: 18000, tasa: 42, minimo: 1200 },
      { id: uid(), tipo: 'msi', nombre: 'Pantalla a meses', mensualidad: 750, meses: 7 }
    ];
    s.ahorro.fondo = 3500;
    s.metas = [
      { id: uid(), icono: '🏖️', nombre: 'Viaje en familia', monto: 35000, ahorrado: 2000, fecha: fechaEn(18), prioridad: 'alta' },
      { id: uid(), icono: '🚗', nombre: 'Enganche del auto', monto: 60000, ahorrado: 0, fecha: fechaEn(30), prioridad: 'media' }
    ];
    s.demo = true;
    return s;
  }
  function fechaEn(meses) { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth() + meses, 1); return x.getFullYear() + '-' + pad(x.getMonth() + 1); }
  function mesesHasta(f) { if (!f) return 12; const [y, m] = f.split('-').map(Number); const d = new Date(); return Math.max(1, (y - d.getFullYear()) * 12 + (m - 1 - d.getMonth())); }

  let S = load();
  let UI = { view: S ? 'inicio' : 'welcome', paso: 1 };
  let W = null;      // borrador del asistente
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v ? migrar(s) : null; } catch (e) { return null; } }
  function migrar(s) {
    const b = nuevo();
    for (const k of Object.keys(b)) if (s[k] == null) s[k] = b[k];
    s.perfil = Object.assign(b.perfil, s.perfil);
    s.variables = Object.assign(b.variables, s.variables);
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar en este dispositivo'); } }

  /* ---------------- periodos ---------------- */
  function periodo(d) {
    d = d || hoy();
    const f = S.perfil.plan, y = d.getFullYear(), m = d.getMonth();
    let a, b;
    if (f === 'mensual') { a = new Date(y, m, 1); b = new Date(y, m + 1, 0); }
    else if (f === 'quincenal') { if (d.getDate() <= 15) { a = new Date(y, m, 1); b = new Date(y, m, 15); } else { a = new Date(y, m, 16); b = new Date(y, m + 1, 0); } }
    else if (f === 'semanal') { a = addDays(d, -((d.getDay() + 6) % 7)); b = addDays(a, 6); }
    else { const anc = parseISO(S.creado); const k = Math.floor((d - anc) / 864e5 / 14); a = addDays(anc, k * 14); b = addDays(a, 13); }
    const o = { month: 'short' };
    const lab = a.getMonth() === b.getMonth() ? a.getDate() + ' – ' + b.getDate() + ' ' + b.toLocaleDateString('es', o).replace('.', '')
      : a.getDate() + ' ' + a.toLocaleDateString('es', o).replace('.', '') + ' – ' + b.getDate() + ' ' + b.toLocaleDateString('es', o).replace('.', '');
    return { id: f + ':' + iso(a), a, b, label: lab };
  }

  /* ---------------- motor de cálculo ---------------- */
  function calc(s) {
    s = s || S;
    const fr = FREQ[s.perfil.plan] || FREQ.quincenal;
    const ingFuentes = s.ingresos.map((x) => ({ ...x, mes: num(x.monto) * (FREQ[x.frecuencia] || FREQ.mensual).ppm }));
    const ing = sum(ingFuentes.map((x) => x.mes));
    const fijos = sum(s.fijos.map((x) => num(x.monto)));
    const varAct = {}, varRec = {}; let va = 0, vr = 0;
    CATS.forEach((c) => { const a = num(s.variables[c.k]); varAct[c.k] = a; varRec[c.k] = Math.round(a * (1 - c.f)); va += a; vr += varRec[c.k]; });
    const rev = s.deudas.filter((d) => d.tipo !== 'msi' && num(d.saldo) > 0).map((d) => {
      const saldo = num(d.saldo), tasa = num(d.tasa);
      let min = num(d.minimo) || Math.max(saldo * 0.05, (saldo * tasa) / 1200 * 1.3);
      min = Math.min(min, saldo * (1 + tasa / 1200));
      return { id: d.id, nombre: d.nombre, tipo: d.tipo, saldo, tasa, minC: min };
    });
    const msi = s.deudas.filter((d) => d.tipo === 'msi' && num(d.meses) > 0 && num(d.mensualidad) > 0)
      .map((d) => ({ id: d.id, nombre: d.nombre, cuota: num(d.mensualidad), meses: Math.round(num(d.meses)) }));
    const interesM = sum(rev.map((d) => (d.saldo * d.tasa) / 1200));
    const minRev = sum(rev.map((d) => d.minC)), msiM = sum(msi.map((d) => d.cuota));
    const minimos = minRev + msiM;
    const P = ing - fijos - vr - minimos;
    const basicos = fijos + varAct.super;
    const fondo = num(s.ahorro.fondo);
    const base = { P, f1: basicos, f3: basicos * 3, fondo, rev, msi };
    const plan = simular(s, base, s.estrategia);
    const alt = simular(s, base, s.estrategia === 'bola' ? 'avalancha' : 'bola');
    const solo = simMinimos(rev);
    const finPlan = rev.length ? Math.max(...plan.ds.map((d) => (d.fin == null ? Infinity : d.fin))) : 0;
    let bonoTip = null;
    const bono = num(s.perfil.bono);
    if (bono > 0 && rev.length && isFinite(finPlan)) {
      const r2 = clone(rev); const tgt = ordenar(r2, s.estrategia)[0]; tgt.saldo = Math.max(0, tgt.saldo - bono);
      const p2 = simular(s, { ...base, rev: r2.filter((d) => d.saldo > 0) }, s.estrategia);
      const f2 = r2.some((d) => d.saldo > 0) ? Math.max(...p2.ds.map((d) => (d.fin == null ? Infinity : d.fin))) : 0;
      bonoTip = { deuda: tgt.nombre, antes: finPlan - f2, ahorro: plan.intTot - p2.intTot };
    }
    return {
      fr, ingFuentes, ing, fijos, varAct, varRec, va, vr, recuperable: va - vr, rev, msi, interesM, minRev, msiM, minimos, P,
      basicos, f1: base.f1, f3: base.f3, fondo, plan, alt, solo, finPlan, bonoTip,
      escapa: interesM + (va - vr), comprometido: ing > 0 ? (fijos + minimos) / ing : 0,
      deudaTotal: sum(rev.map((d) => d.saldo)) + sum(msi.map((d) => d.cuota * d.meses))
    };
  }
  function ordenar(ds, estr) {
    return ds.filter((d) => d.saldo > 0).sort(estr === 'bola' ? (a, b) => a.saldo - b.saldo : (a, b) => (b.r != null ? b.r - a.r : b.tasa - a.tasa) || a.saldo - b.saldo);
  }
  function simular(s, base, estr) {
    const { P, f1, f3 } = base;
    const ds = base.rev.map((d) => ({ id: d.id, nombre: d.nombre, saldo: d.saldo, r: d.tasa / 1200, min: d.minC, fin: d.saldo <= 0 ? 0 : null, int: 0 }));
    const ms = base.msi.map((d) => ({ id: d.id, cuota: d.cuota, meses: d.meses, fin: null }));
    const mt = s.metas.map((m) => ({ id: m.id, monto: num(m.monto), ah: num(m.ahorrado), w: PRIOS[m.prioridad] || 2, fin: num(m.ahorrado) >= num(m.monto) ? 0 : null }));
    let fondo = base.fondo, fin1 = fondo >= f1 ? 0 : null, fin3 = fondo >= f3 ? 0 : null, intTot = 0, m1 = null, mes;
    for (mes = 1; mes <= 480; mes++) {
      let pool = Math.max(0, P);
      for (const x of ms) { if (x.meses > 0) { x.meses--; if (x.meses === 0) x.fin = mes; } else pool += x.cuota; }
      for (const d of ds) {
        if (d.saldo <= 0) { pool += d.min; continue; }
        const i = d.saldo * d.r; d.saldo += i; d.int += i; intTot += i;
        const p = Math.min(d.min, d.saldo); d.saldo -= p; pool += d.min - p;
        if (d.saldo < 0.5) { d.saldo = 0; if (d.fin == null) d.fin = mes; }
      }
      const hayD = ds.some((d) => d.saldo > 0), hayM = mt.some((x) => x.fin == null);
      let wf = fondo < f1 ? 0.3 : fondo < f3 ? 0.15 : 0, wd = hayD ? 0.5 : 0, wm = hayM ? Math.max(0, 1 - wf - wd) : 0;
      if (!hayM && hayD) wd = 1 - wf;
      if (!hayM && !hayD && wf > 0) wf = 1;
      const tot = wf + wd + wm;
      let aF = 0, aD = 0, aM = 0, libre = 0;
      if (tot > 0) { aF = (pool * wf) / tot; aD = (pool * wd) / tot; aM = (pool * wm) / tot; } else libre = pool;
      let pf = Math.min(aF, Math.max(0, f3 - fondo)); fondo += pf;
      let rest = aF - pf + aD; const extra = {};
      for (const d of ordenar(ds, estr)) {
        if (rest <= 0.01) break;
        const p = Math.min(rest, d.saldo); d.saldo -= p; rest -= p; extra[d.id] = (extra[d.id] || 0) + p;
        if (d.saldo < 0.5) { d.saldo = 0; if (d.fin == null) d.fin = mes; }
      }
      rest += aM; const aMeta = {};
      let act = mt.filter((x) => x.fin == null), guard = 0;
      while (rest > 0.01 && act.length && guard++ < 20) {
        const W = sum(act.map((x) => x.w)); let sob = 0;
        for (const x of act) {
          const share = (rest * x.w) / W, p = Math.min(share, x.monto - x.ah);
          x.ah += p; aMeta[x.id] = (aMeta[x.id] || 0) + p; sob += share - p;
          if (x.ah >= x.monto - 0.5) x.fin = mes;
        }
        rest = sob; act = mt.filter((x) => x.fin == null);
      }
      if (rest > 0.01) { const p = Math.min(rest, Math.max(0, f3 - fondo)); fondo += p; pf += p; libre += rest - p; }
      if (fin1 == null && fondo >= f1 - 0.5) fin1 = mes;
      if (fin3 == null && fondo >= f3 - 0.5) fin3 = mes;
      if (mes === 1) m1 = { fondo: pf, extra, extraTot: sum(Object.values(extra)), metas: aMeta, libre };
      const listo = !ds.some((d) => d.saldo > 0) && !ms.some((x) => x.meses > 0) && !mt.some((x) => x.fin == null) && fondo >= f3 - 0.5;
      if (listo) break;
    }
    return { ds, ms, mt, fin1, fin3, intTot, m1: m1 || { fondo: 0, extra: {}, extraTot: 0, metas: {}, libre: 0 } };
  }
  function simMinimos(rev) {
    const ds = rev.map((d) => ({ id: d.id, saldo: d.saldo, r: d.tasa / 1200, min: d.minC, fin: null }));
    let intTot = 0;
    for (let m = 1; m <= 600 && ds.some((d) => d.saldo > 0); m++) {
      for (const d of ds) {
        if (d.saldo <= 0) continue;
        const i = d.saldo * d.r; d.saldo += i; intTot += i; d.saldo -= Math.min(d.min, d.saldo);
        if (d.saldo < 0.5) { d.saldo = 0; d.fin = m; }
      }
    }
    const nunca = ds.some((d) => d.fin == null);
    return { ds, intTot, nunca, fin: nunca ? null : ds.length ? Math.max(...ds.map((d) => d.fin)) : 0 };
  }

  /* ---------------- vistas ---------------- */
  let BIND = null;   // objeto al que escriben los inputs con data-bind
  let SD = null;     // borrador de la hoja (sheet)
  let G = { monto: '', cat: 'comida', nota: '' };

  function render() {
    if (UI.view === 'welcome') { BIND = null; APP.innerHTML = vWelcome(); }
    else if (UI.view === 'wizard') { BIND = W; APP.innerHTML = vWizard(); live(); }
    else {
      const C = calc();
      const views = { inicio: vInicio, plan: vPlan, deudas: vDeudas, metas: vMetas, gastos: vGastos, ajustes: vAjustes };
      BIND = UI.view === 'gastos' ? G : null;
      APP.innerHTML = (views[UI.view] || vInicio)(C) + vTabs();
    }
  }
  function go(view) { UI.view = view; render(); window.scrollTo(0, 0); }

  function vWelcome() {
    return `<div class="welcome fade-in">
      <div class="logo"><i>$</i><div>Organiza tus Finanzas<div class="tiny faint" style="letter-spacing:.08em">EN SOLO 5 MINUTOS AL DÍA</div></div></div>
      <h1>Tu dinero, <em>claro</em> y con un plan.</h1>
      <p class="muted" style="font-size:16px">En 5 minutos ves cuánto se te escapa, cuándo sales de deudas y cuándo llegas a tus metas.</p>
      <div class="pts">
        <div><b class="n">1</b><span>Cargas tus ingresos, gastos y deudas, como cobres: por semana, quincena o mes.</span></div>
        <div><b class="n">2</b><span>La app te arma tu radiografía y un plan para cada pago.</span></div>
        <div><b class="n">3</b><span>Sigues el plan y ves cómo bajan tus deudas y crecen tus ahorros.</span></div>
      </div>
      <button class="btn" data-act="start">Empezar mi plan ${ic('next')}</button>
      <button class="btn ghost" data-act="demo" style="margin-top:6px">Ver un ejemplo primero</button>
      <p class="priv">🔒 Tus datos se quedan solo en tu celular. No pedimos claves de banco.</p>
    </div>`;
  }

  /* ---------- asistente ---------- */
  const PASOS = ['Ingresos', 'Gastos fijos', 'Gastos del día a día', 'Deudas', 'Ahorro y metas'];
  function vWizard() {
    const p = UI.paso;
    const body = [null, wIngresos, wFijos, wVariables, wDeudas, wMetas][p]();
    return `<div class="wz fade-in">
      <div class="row"><span class="step">Paso ${p} de 5 · ${PASOS[p - 1]}</span>${S ? `<button class="link" data-act="wCancel">Cancelar</button>` : ''}</div>
      <div class="prog">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= p ? 'on' : ''}"></i>`).join('')}</div>
      ${body}
    </div>
    <div class="wz-foot">
      ${p > 1 || !S ? `<button class="btn sec2 back" data-act="wBack" aria-label="Atrás">${ic('back')}</button>` : ''}
      <button class="btn" data-act="wNext">${p < 5 ? 'Continuar' : 'Ver mi radiografía'} ${ic('next')}</button>
    </div>`;
  }
  const minp = (path, val, ph) => `<div class="money-in"><span>${esc(simbolo())}</span><input class="in num" inputmode="decimal" data-bind="${path}" data-num value="${num(val) ? num(val) : ''}" placeholder="${ph || '0'}"></div>`;
  const tinp = (path, val, ph) => `<input class="in" data-bind="${path}" value="${esc(val || '')}" placeholder="${esc(ph || '')}">`;
  const seg = (path, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="setv" data-path="${path}" data-val="${v}">${l}</button>`).join('')}</div>`;

  function wIngresos() {
    const monedas = Object.entries(MONEDAS).map(([k, v]) => `<option value="${k}" ${W.perfil.moneda === k ? 'selected' : ''}>${k} · ${v[1]} (${v[2]})</option>`).join('');
    return `<h2>¿Cuánto dinero te entra?</h2>
      <p class="lead">Suma todo lo que cobras: sueldo, negocio, extras. Pon cada ingreso como lo recibes.</p>
      <div class="field"><label>¿En qué moneda cobras?</label><select class="in" data-bind="perfil.moneda" data-rerender>${monedas}</select></div>
      ${W.ingresos.map((x, i) => `<div class="dcard">
        <div class="hd"><b>${(FUENTES.find((f) => f.k === x.tipo) || FUENTES[5]).i} Ingreso ${i + 1}</b>${W.ingresos.length > 1 ? `<button class="rm" data-act="rm" data-list="ingresos" data-id="${x.id}" aria-label="Quitar">${ic('trash')}</button>` : ''}</div>
        <div class="field"><label>¿De dónde viene?</label><div class="chips">${FUENTES.map((f) => `<button class="chip ${x.tipo === f.k ? 'on' : ''}" data-act="setv" data-path="ingresos.${i}.tipo" data-val="${f.k}">${f.i} ${f.n}</button>`).join('')}</div></div>
        <div class="field"><label>¿Cada cuánto lo cobras?</label>${seg('ingresos.' + i + '.frecuencia', x.frecuencia, [['semanal', 'Semana'], ['catorcenal', '14 días'], ['quincenal', 'Quincena'], ['mensual', 'Mes']])}</div>
        <div class="field" style="margin:0"><label>¿Cuánto recibes cada ${FREQ[x.frecuencia].per}?</label>${minp('ingresos.' + i + '.monto', x.monto)}
        <div class="hint">${x.tipo === 'negocio' || x.tipo === 'freelance' ? 'Si varía, pon lo que te queda en promedio, ya descontados los gastos del negocio.' : 'Lo que te depositan, ya con descuentos.'}</div></div>
      </div>`).join('')}
      <button class="btn sec2" data-act="addIngreso">${ic('plus')} Agregar otro ingreso</button>
      <div class="field" style="margin-top:18px"><label>Bono o aguinaldo al año (opcional)</label>${minp('perfil.bono', W.perfil.bono)}<div class="hint">Te diremos cómo usarlo para salir antes de tus deudas.</div></div>
      <div class="field"><label>¿Cada cuánto quieres armar tu plan?</label>${seg('perfil.plan', W.perfil.plan, [['semanal', 'Semana'], ['catorcenal', '14 días'], ['quincenal', 'Quincena'], ['mensual', 'Mes']])}<div class="hint">Lo normal es elegir cada cuánto cobras tu ingreso principal.</div></div>
      <div class="total"><span>Te entra al mes</span><span class="num" data-live="ing"></span></div>`;
  }
  function wFijos() {
    return `<h2>Tus gastos fijos</h2>
      <p class="lead">Lo que pagas sí o sí cada mes. Pon el monto mensual aproximado; si no aplica, déjalo vacío.</p>
      ${W.fijos.map((x, i) => FIJOS_BASE.includes(x.nombre)
        ? `<div class="lrow"><div class="nm">${esc(x.nombre)}</div>${minp('fijos.' + i + '.monto', x.monto)}</div>`
        : `<div class="lrow custom">${tinp('fijos.' + i + '.nombre', x.nombre, 'Ej. Gimnasio')}${minp('fijos.' + i + '.monto', x.monto)}<button class="rm" data-act="rm" data-list="fijos" data-id="${x.id}">${ic('x')}</button></div>`).join('')}
      <button class="btn ghost" data-act="addFijo">${ic('plus')} Agregar otro gasto fijo</button>
      <div class="total"><span>Total fijo al mes</span><span class="num" data-live="fijos"></span></div>`;
  }
  function wVariables() {
    return `<h2>Tu día a día</h2>
      <p class="lead">Calcula cuánto se te va al mes en cada cosa. No tiene que ser exacto: la app lo afina contigo después.</p>
      ${CATS.map((c) => `<div class="lrow"><div class="nm">${c.i} ${c.n}</div>${minp('variables.' + c.k, W.variables[c.k])}</div>`).join('')}
      <div class="total"><span>Total del día a día</span><span class="num" data-live="var"></span></div>`;
  }
  function dFields(d, pre) {
    const t = TIPOS[d.tipo];
    if (d.tipo === 'msi') return `<div class="field"><label>¿Qué compraste?</label>${tinp(pre + 'nombre', d.nombre, 'Ej. Pantalla, refri, celular')}</div>
      <div class="grid2"><div class="field"><label>Pago mensual</label>${minp(pre + 'mensualidad', d.mensualidad)}</div>
      <div class="field"><label>Meses que faltan</label><input class="in num" inputmode="numeric" data-bind="${pre}meses" data-num value="${num(d.meses) || ''}" placeholder="0"></div></div>`;
    return `<div class="field"><label>Nombre</label>${tinp(pre + 'nombre', d.nombre, 'Ej. ' + t.n + ' del banco')}</div>
      <div class="field"><label>¿Cuánto debes hoy?</label>${minp(pre + 'saldo', d.saldo)}</div>
      <div class="grid2"><div class="field"><label>Interés anual %</label><input class="in num" inputmode="decimal" data-bind="${pre}tasa" data-num value="${d.tasa != null && d.tasa !== '' ? num(d.tasa) : ''}" placeholder="${t.tasa}"></div>
      <div class="field"><label>Pago mínimo al mes</label>${minp(pre + 'minimo', d.minimo)}</div></div>
      <div class="hint" style="margin-top:-6px">Los encuentras en tu estado de cuenta. Si no sabes el interés, dejamos ${t.tasa}% que es lo típico.</div>`;
  }
  function wDeudas() {
    return `<h2>¿Qué deudas tienes?</h2>
      <p class="lead">Tarjetas, préstamos y compras a meses. Aquí nadie te juzga: con esto armamos tu salida.</p>
      ${W.deudas.map((d, i) => `<div class="dcard"><div class="hd"><b>${TIPOS[d.tipo].i} ${TIPOS[d.tipo].n}</b><button class="rm" data-act="rm" data-list="deudas" data-id="${d.id}">${ic('trash')}</button></div>${dFields(d, 'deudas.' + i + '.')}</div>`).join('')}
      <div class="field"><label>${W.deudas.length ? 'Agregar otra' : 'Agregar deuda'}</label><div class="chips">${Object.entries(TIPOS).map(([k, t]) => `<button class="chip" data-act="addDeudaW" data-tipo="${k}">${t.i} ${t.n}</button>`).join('')}</div></div>
      ${W.deudas.length ? `<div class="total"><span>Deuda total</span><span class="num" data-live="deuda"></span></div>` : `<div class="alert info">🎉 <div><b>¿No tienes deudas?</b>Perfecto, sigue al siguiente paso.</div></div>`}`;
  }
  function wMetas() {
    return `<h2>Tu colchón y tus sueños</h2>
      <p class="lead">Primero tu fondo para emergencias, luego lo que quieres lograr.</p>
      <div class="field"><label>¿Cuánto tienes ahorrado hoy?</label>${minp('ahorro.fondo', W.ahorro.fondo)}<div class="hint">Lo usamos como tu fondo de emergencia.</div></div>
      ${W.metas.map((m, i) => `<div class="dcard"><div class="hd"><b>${m.icono} Meta</b><button class="rm" data-act="rm" data-list="metas" data-id="${m.id}">${ic('trash')}</button></div>${mFields(m, 'metas.' + i + '.')}</div>`).join('')}
      <div class="field"><label>${W.metas.length ? 'Agregar otra meta' : '¿Qué quieres lograr? (opcional)'}</label><div class="chips">${METAS_PRE.map((p, i) => `<button class="chip" data-act="addMetaW" data-i="${i}">${p.i} ${p.n}</button>`).join('')}</div></div>`;
  }
  function mFields(m, pre) {
    return `<div class="field"><label>Nombre</label>${tinp(pre + 'nombre', m.nombre, 'Ej. Viaje a la playa')}</div>
      <div class="grid2"><div class="field"><label>¿Cuánto necesitas?</label>${minp(pre + 'monto', m.monto)}</div>
      <div class="field"><label>Ya tienes</label>${minp(pre + 'ahorrado', m.ahorrado)}</div></div>
      <div class="grid2"><div class="field"><label>¿En cuántos meses?</label><input class="in num" inputmode="numeric" data-bind="${pre}plazo" data-num value="${num(m.plazo) || ''}" placeholder="12"></div>
      <div class="field"><label>Prioridad</label><select class="in" data-bind="${pre}prioridad">${['alta', 'media', 'baja'].map((p) => `<option value="${p}" ${m.prioridad === p ? 'selected' : ''}>${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}</select></div></div>`;
  }
  function live() {
    if (!W) return;
    const q = (k) => document.querySelector(`[data-live="${k}"]`);
    const ing = sum(W.ingresos.map((x) => num(x.monto) * FREQ[x.frecuencia].ppm));
    if (q('ing')) q('ing').textContent = fmt(ing, W);
    if (q('fijos')) q('fijos').textContent = fmt(sum(W.fijos.map((x) => num(x.monto))), W);
    if (q('var')) q('var').textContent = fmt(sum(CATS.map((c) => num(W.variables[c.k]))), W);
    if (q('deuda')) q('deuda').textContent = fmt(sum(W.deudas.map((d) => (d.tipo === 'msi' ? num(d.mensualidad) * num(d.meses) : num(d.saldo)))), W);
  }

  /* ---------- tabs ---------- */
  function vTabs() {
    const t = [['inicio', 'home', 'Inicio'], ['plan', 'plan', 'Mi plan'], ['deudas', 'card', 'Deudas'], ['metas', 'target', 'Metas'], ['gastos', 'receipt', 'Gastos']];
    return `<nav class="tabs">${t.map(([k, i, n]) => `<button class="${UI.view === k ? 'on' : ''}" data-act="tab" data-v="${k}">${ic(i)}${n}</button>`).join('')}</nav>`;
  }
  function head(t, sub) {
    return `<header class="top"><div><h1>${t}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="iconbtn" data-act="tab" data-v="ajustes" aria-label="Ajustes">${ic('gear')}</button></header>`;
  }

  /* ---------- inicio ---------- */
  function vInicio(C) {
    const per = C.fr.per;
    const fondoPct = C.f3 > 0 ? Math.min(1, C.fondo / C.f3) : 0;
    const metaProx = S.metas.map((m) => ({ m, s: C.plan.mt.find((x) => x.id === m.id) })).filter((x) => x.s && x.s.fin !== 0).sort((a, b) => (a.s.fin ?? 1e9) - (b.s.fin ?? 1e9))[0];
    const comp = Math.round(C.comprometido * 100);
    return head('Hola 👋', 'Tu radiografía de hoy') + `<main class="page fade-in">
      ${S.demo ? `<div class="alert info">👀 <div><b>Estás viendo un ejemplo</b>Cuando quieras, <a class="link" data-act="start" href="#">carga tus números reales</a>.</div></div>` : ''}
      ${instalarBanner()}
      ${C.P < 0 ? alertaNegativo(C) : ''}
      <section class="hero">
        <div class="k">Se te escapa cada mes</div>
        <div class="big serif">${fmt(C.escapa)}</div>
        <p>Son <b>${fmt(C.escapa * 12)} al año</b> que podrían ir a tus metas.</p>
        <div class="split">
          <div><b>${fmt(C.interesM)}</b><span>en intereses</span></div>
          <div><b>${fmt(C.recuperable)}</b><span>en gastos que puedes recortar</span></div>
        </div>
      </section>
      <div class="grid2">
        <div class="card"><div class="k">Libre de deudas</div>
          ${C.rev.length ? `<div class="v" style="font-size:20px;margin-top:4px">${isFinite(C.finPlan) ? cap(mesLabel(C.finPlan)) : 'Sin fecha'}</div>
          <div class="small muted">${C.solo.nunca ? 'Solo con mínimos: <b class="bad">nunca</b>' : isFinite(C.finPlan) && C.solo.fin > C.finPlan ? `<b class="ok">${durTxt(C.solo.fin - C.finPlan)} antes</b>` : ''}</div>`
          : `<div class="v" style="font-size:20px;margin-top:4px">${C.msi.length ? 'Solo meses' : '¡Ya!'}</div><div class="small muted">${C.msi.length ? 'Sin intereses' : 'No tienes deudas'}</div>`}
        </div>
        <div class="card"><div class="k">Ya comprometido</div>
          <div class="v" style="font-size:20px;margin-top:4px">${comp}%</div>
          <div class="bar ${comp > 70 ? 'bad' : comp < 50 ? 'ok' : ''}" style="margin-top:8px"><i style="width:${Math.min(100, comp)}%"></i></div>
          <div class="tiny muted" style="margin-top:6px">de tu ingreso en fijos y deudas</div>
        </div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="row"><div><div class="k">Fondo de emergencia</div><div class="v" style="font-size:20px">${fmt(C.fondo)} <span class="small faint">de ${fmt(C.f3)}</span></div></div><span class="pill ${fondoPct >= 1 ? 'ok' : ''}">${C.basicos > 0 ? (C.fondo / C.basicos).toFixed(1) : 0} meses</span></div>
        <div class="bar ok" style="margin-top:10px"><i style="width:${fondoPct * 100}%"></i></div>
        <div class="tiny muted" style="margin-top:6px">${fondoPct >= 1 ? 'Completo: 3 meses de gastos básicos cubiertos.' : C.plan.fin3 ? 'Lo completas en ' + mesLabel(C.plan.fin3) + '.' : 'Meta: 3 meses de gastos básicos.'}</div>
      </div>
      ${metaProx ? `<div class="card"><div class="row"><div class="row" style="justify-content:flex-start"><span style="font-size:26px">${metaProx.m.icono}</span><div><div class="k">Próxima meta</div><b>${esc(metaProx.m.nombre)}</b></div></div><span class="pill">${metaProx.s.fin ? cap(mesLabel(metaProx.s.fin)) : 'Sin fecha'}</span></div>
        <div class="bar" style="margin-top:10px"><i style="width:${Math.min(100, (num(metaProx.m.ahorrado) / Math.max(1, num(metaProx.m.monto))) * 100)}%"></i></div></div>`
      : `<button class="card row" style="width:100%;text-align:left" data-act="openMeta"><div><div class="k">Metas</div><b>Agrega tu primera meta</b><div class="small muted">Un viaje, un auto, tu negocio…</div></div>${ic('plus')}</button>`}
      ${C.bonoTip && C.bonoTip.antes > 0 ? `<div class="alert info">💡 <div><b>Tip para tu bono</b>Si usas tu bono de ${fmt(num(S.perfil.bono))} en "${esc(C.bonoTip.deuda)}", sales de deudas <b>${durTxt(C.bonoTip.antes)} antes</b> y te ahorras ${fmt(C.bonoTip.ahorro)} en intereses.</div></div>` : ''}
      <button class="btn" data-act="tab" data-v="plan">Ver mi plan para esta ${per} ${ic('next')}</button>
      <p class="legal">Herramienta educativa de organización personal. No es asesoría financiera.</p>
    </main>`;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function alertaNegativo(C) {
    return `<div class="alert bad">⚠️ <div><b>Tus gastos superan tu ingreso por ${fmt(-C.P)} al mes</b>Aun aplicando los recortes sugeridos no alcanza. Revisa tus gastos fijos, busca un ingreso extra o habla con tu banco para reestructurar alguna deuda.</div></div>`;
  }

  /* ---------- plan ---------- */
  function vPlan(C) {
    const fr = C.fr, k = 1 / fr.ppm, per = fr.per, m1 = C.plan.m1;
    const P = periodo();
    const ingP = C.ing * k;
    const parts = [
      ['fijos', 'Gastos fijos', 'Renta, servicios, transporte', C.fijos * k],
      ['minimos', 'Pagos mínimos de deudas', C.rev.length + C.msi.length + ' pagos', C.minimos * k],
      ['extra', 'Extra para salir de deudas', m1.extraTot > 0 ? 'Va a: ' + esc(nombreDeuda(Object.keys(m1.extra)[0])) : 'Sin deudas con interés', m1.extraTot * k],
      ['fondo', 'Fondo de emergencia', 'Tu colchón', m1.fondo * k],
      ['metas', 'Tus metas', S.metas.length ? S.metas.length + (S.metas.length === 1 ? ' meta' : ' metas') : 'Agrega una meta', sum(Object.values(m1.metas)) * k],
      ['dia', 'Día a día', 'Súper, comida, salidas', C.vr * k],
      ['libre', 'Libre para ti', 'Gástalo sin culpa', m1.libre * k]
    ].filter((p) => p[3] > 0.5);
    const total = sum(parts.map((p) => p[3])) || 1;
    const hecho = S.aportes.find((a) => a.periodo === P.id);
    const cortes = CATS.filter((c) => C.varAct[c.k] > 0 && C.varAct[c.k] - C.varRec[c.k] >= 1);
    return head('Mi plan', `Cada ${per} · ${P.label}`) + `<main class="page fade-in">
      ${C.P < 0 ? alertaNegativo(C) : ''}
      <section class="hero">
        <div class="k">Tu ingreso de esta ${per}</div>
        <div class="big serif">${fmt(ingP)}</div>
        <p>Así lo repartes para salir de deudas y avanzar a tus metas.</p>
      </section>
      <div class="card">
        <h3>Reparto de cada ${per}</h3>
        <div class="stackbar">${parts.map((p) => `<i style="width:${(p[3] / total) * 100}%;background:${COLORS[p[0]]}"></i>`).join('')}</div>
        ${parts.map((p) => `<div class="line"><span class="dot" style="background:${COLORS[p[0]]}"></span><div class="t"><b>${p[1]}</b><span>${p[2]}</span></div><div class="a">${fmt(p[3])}<small>${Math.round((p[3] / ingP) * 100)}%</small></div></div>`).join('')}
      </div>
      ${S.metas.length && Object.keys(m1.metas).length ? `<div class="card"><h3>A cada meta esta ${per}</h3>${S.metas.filter((m) => m1.metas[m.id] > 0.5).map((m) => `<div class="line"><div class="ic">${m.icono}</div><div class="t"><b>${esc(m.nombre)}</b><span>Prioridad ${m.prioridad}</span></div><div class="a">${fmt(m1.metas[m.id] * k)}</div></div>`).join('')}</div>` : ''}
      <button class="btn ${hecho ? 'sec2' : ''}" data-act="${hecho ? 'deshacer' : 'aparte'}">${hecho ? ic('check') + ' Ya apartaste esta ' + per + ' · Deshacer' : ic('check') + ' Ya aparté esta ' + per}</button>
      <p class="tiny muted" style="text-align:center;margin:8px 0 0">Al marcarlo sumamos lo apartado a tu fondo y metas, y bajamos tus deudas.</p>
      ${cortes.length ? `<div class="sec">Recortes que te recomiendo</div><div class="card">${cortes.map((c) => `<div class="line"><div class="ic">${c.i}</div><div class="t"><b>${c.n}</b><span>De ${fmt(C.varAct[c.k])} a ${fmt(C.varRec[c.k])} al mes</span></div><div class="a ok">+${fmt(C.varAct[c.k] - C.varRec[c.k])}<small>al mes</small></div></div>`).join('')}
        <div class="total"><span>Recuperas al año</span><span class="ok">${fmt(C.recuperable * 12)}</span></div></div>` : ''}
    </main>`;
  }
  function nombreDeuda(id) { const d = S.deudas.find((x) => x.id === id); return d ? d.nombre || TIPOS[d.tipo].n : ''; }

  /* ---------- deudas ---------- */
  function vDeudas(C) {
    const plan = C.plan, solo = C.solo;
    const orden = ordenar(C.rev.map((d) => ({ ...d, r: d.tasa / 1200 })), S.estrategia);
    const ahorro = solo.nunca ? null : solo.intTot - plan.intTot;
    const altFin = C.rev.length ? Math.max(...C.alt.ds.map((d) => (d.fin == null ? Infinity : d.fin))) : 0;
    return head('Deudas', C.rev.length || C.msi.length ? 'Tu plan para salir' : '') + `<main class="page fade-in">
      ${C.rev.length ? `<section class="hero">
        <div class="k">Debes en total</div>
        <div class="big serif">${fmt(sum(C.rev.map((d) => d.saldo)))}</div>
        <p>Pagas ${fmt(C.interesM)} al mes solo en intereses.</p>
        <div class="split"><div><b>${isFinite(C.finPlan) ? cap(mesLabel(C.finPlan)) : 'Sin fecha'}</b><span>libre con el plan</span></div>
        <div><b>${solo.nunca ? 'Nunca' : cap(mesLabel(solo.fin))}</b><span>solo con mínimos</span></div></div>
      </section>
      ${ahorro > 0 ? `<div class="alert info">💰 <div><b>Te ahorras ${fmt(ahorro)} en intereses</b>comparado con pagar solo el mínimo.</div></div>` : solo.nunca ? `<div class="alert warn">⚠️ <div><b>Con el pago mínimo, tu deuda no baja</b>El mínimo apenas cubre los intereses. El plan sí la liquida.</div></div>` : ''}
      <div class="card"><h3>¿Cuál pagas primero?</h3><p class="small muted" style="margin:4px 0 12px">${S.estrategia === 'bola' ? 'Bola de nieve: liquidas primero la más chica para ver avances rápido.' : 'Avalancha: atacas primero la de interés más alto. Es la que más dinero te ahorra.'}</p>
        ${seg('estrategia', S.estrategia, [['avalancha', 'Avalancha'], ['bola', 'Bola de nieve']]).replace(/data-act="setv"/g, 'data-act="estr"')}
        ${isFinite(altFin) && isFinite(C.finPlan) && altFin !== C.finPlan ? `<p class="tiny muted" style="margin-top:8px">Con ${S.estrategia === 'bola' ? 'avalancha' : 'bola de nieve'} terminarías en ${mesLabel(altFin)}.</p>` : ''}
      </div>
      <div class="sec">Orden de ataque</div>
      ${orden.map((d, i) => { const sd = plan.ds.find((x) => x.id === d.id); const orig = S.deudas.find((x) => x.id === d.id); return `<div class="card">
        <div class="row"><div class="row" style="justify-content:flex-start;gap:12px"><div class="ic" style="width:40px;height:40px;border-radius:13px;background:${i === 0 ? 'var(--navy)' : 'var(--soft)'};color:${i === 0 ? '#fff' : 'var(--steel)'};display:grid;place-items:center;font-weight:800">${i + 1}</div>
        <div><b>${esc(d.nombre || TIPOS[d.tipo].n)}</b><div class="tiny muted">${TIPOS[d.tipo].n} · ${d.tasa}% anual</div></div></div>
        <button class="iconbtn" style="width:36px;height:36px;box-shadow:none;background:var(--soft)" data-act="openDeuda" data-id="${d.id}">${ic('edit', 18)}</button></div>
        <div class="row" style="margin-top:12px"><div><div class="k">Saldo</div><b class="num">${fmt(d.saldo)}</b></div><div><div class="k">Mínimo</div><b class="num">${fmt(d.minC)}</b></div><div style="text-align:right"><div class="k">Liquidas</div><b class="${i === 0 ? 'ok' : ''}">${sd && sd.fin ? cap(mesLabel(sd.fin)) : 'Sin fecha'}</b></div></div>
        ${i === 0 && plan.m1.extraTot > 0 ? `<div class="pill ok" style="margin-top:10px">Aquí va tu extra: ${fmt(plan.m1.extraTot / C.fr.ppm)} cada ${C.fr.per}</div>` : ''}
        ${orig && orig.saldoInicial > d.saldo ? `<div class="bar ok" style="margin-top:10px"><i style="width:${(1 - d.saldo / orig.saldoInicial) * 100}%"></i></div><div class="tiny muted" style="margin-top:4px">Has pagado ${fmt(orig.saldoInicial - d.saldo)}</div>` : ''}
      </div>`; }).join('')}` : `<div class="card empty"><div class="e">🎉</div><b>No tienes deudas con intereses</b><p class="small">Si tienes alguna, agrégala para incluirla en tu plan.</p></div>`}
      ${C.msi.length ? `<div class="sec">Compras a meses sin intereses</div><div class="card">${C.msi.map((d) => `<div class="line"><div class="ic">🗓️</div><div class="t"><b>${esc(d.nombre || 'Compra a meses')}</b><span>${fmt(d.cuota)} al mes · faltan ${d.meses}</span></div><div class="a">${cap(mesLabel(d.meses))}<small>termina</small></div><button class="rm" data-act="openDeuda" data-id="${d.id}">${ic('edit', 18)}</button></div>`).join('')}
        <p class="tiny muted" style="margin-top:8px">No te conviene adelantarlas: no generan intereses. Al terminar, ese dinero se va a tu plan.</p></div>` : ''}
      <button class="btn sec2" data-act="openDeuda">${ic('plus')} Agregar deuda</button>
    </main>`;
  }

  /* ---------- metas ---------- */
  function vMetas(C) {
    const fr = C.fr;
    return head('Metas', 'Lo que vas a lograr') + `<main class="page fade-in">
      ${S.metas.length ? S.metas.map((m) => {
        const sm = C.plan.mt.find((x) => x.id === m.id) || {};
        const falta = Math.max(0, num(m.monto) - num(m.ahorrado));
        const obj = mesesHasta(m.fecha);
        const necesita = falta / (obj * fr.ppm);
        const pct = Math.min(100, (num(m.ahorrado) / Math.max(1, num(m.monto))) * 100);
        const atiempo = sm.fin === 0 || (sm.fin != null && sm.fin <= obj);
        const recibe = (C.plan.m1.metas[m.id] || 0) / fr.ppm;
        return `<div class="card">
          <div class="row" style="justify-content:flex-start;gap:12px"><div style="font-size:30px">${m.icono}</div><div style="flex:1;min-width:0"><b style="font-size:16px">${esc(m.nombre)}</b><div class="tiny muted">${fmt(num(m.ahorrado))} de ${fmt(num(m.monto))} · ${Math.round(pct)}%</div></div></div>
          <span class="pill ${sm.fin === 0 ? 'ok' : atiempo ? 'ok' : 'warn'}" style="margin-top:10px">${sm.fin === 0 ? '¡Lograda!' : atiempo ? '✓ Llegas a tiempo' : sm.fin ? 'Se atrasa ' + durTxt(sm.fin - obj) : 'Sin fecha'}</span>
          <div class="bar" style="margin:12px 0 10px"><i style="width:${pct}%"></i></div>
          ${sm.fin === 0 ? '' : `<div class="row small"><span class="muted">Quieres lograrla</span><b>${cap(mesLabel(obj))}</b></div>
          <div class="row small"><span class="muted">Con tu plan llegas</span><b class="${atiempo ? 'ok' : ''}">${sm.fin ? cap(mesLabel(sm.fin)) : 'Sin fecha'}</b></div>
          <div class="row small"><span class="muted">Para llegar a tiempo necesitas</span><b>${fmt(necesita)} / ${fr.per}</b></div>
          ${!atiempo ? `<div class="alert warn" style="margin:10px 0 0;font-size:13px">💡 <div>Hoy tu plan le da ${fmt(recibe)} cada ${fr.per}${recibe < 1 ? ' (primero salen tus deudas)' : ''}. Para llegar a tiempo: súbele la prioridad, aplica los recortes sugeridos o mueve la fecha a ${mesLabel(sm.fin || obj + 6)}.</div></div>` : ''}`}
          <div class="row" style="margin-top:12px;gap:8px"><button class="btn sm sec2" style="flex:1" data-act="depMeta" data-id="${m.id}">${ic('plus', 18)} Abonar</button><button class="btn sm sec2" style="flex:1" data-act="openMeta" data-id="${m.id}">${ic('edit', 18)} Editar</button></div>
        </div>`;
      }).join('') : `<div class="card empty"><div class="e">🎯</div><b>¿Qué quieres lograr?</b><p class="small">Un viaje, un auto, tu negocio, el enganche de tu casa… Te decimos cuánto apartar y cuándo llegas.</p></div>`}
      <div class="sec">Nueva meta</div>
      <div class="chips">${METAS_PRE.map((p, i) => `<button class="chip" data-act="openMeta" data-pre="${i}">${p.i} ${p.n}</button>`).join('')}</div>
    </main>`;
  }

  /* ---------- gastos ---------- */
  function vGastos(C) {
    const P = periodo(), k = 1 / C.fr.ppm;
    const lista = S.gastos.filter((g) => { const d = parseISO(g.fecha); return d >= P.a && d <= P.b; }).sort((a, b) => (b.fecha + b.id).localeCompare(a.fecha + a.id));
    const porCat = {}; lista.forEach((g) => (porCat[g.cat] = (porCat[g.cat] || 0) + num(g.monto)));
    const gastado = sum(lista.map((g) => num(g.monto))), presu = C.vr * k;
    return head('Gastos', `Esta ${C.fr.per} · ${P.label}`) + `<main class="page fade-in">
      <section class="hero">
        <div class="k">Llevas gastado en el día a día</div>
        <div class="big serif">${fmt(gastado)} <small>de ${fmt(presu)}</small></div>
        <div class="bar" style="background:rgba(255,255,255,.2);margin-top:10px"><i style="width:${Math.min(100, (gastado / Math.max(1, presu)) * 100)}%;background:${gastado > presu ? '#ffb38a' : '#fff'}"></i></div>
        <p style="margin-top:8px">${gastado > presu ? 'Te pasaste por ' + fmt(gastado - presu) + '. Ajusta lo que queda de la ' + C.fr.per + '.' : 'Te quedan ' + fmt(presu - gastado) + ' para esta ' + C.fr.per + '.'}</p>
      </section>
      <div class="card">
        <h3>Anotar un gasto</h3>
        <input class="bigin num" inputmode="decimal" placeholder="${esc(simbolo())}0" data-bind="monto" data-num value="${G.monto || ''}" id="gmonto">
        <div class="gcats">${CATS.map((c) => `<button class="${G.cat === c.k ? 'on' : ''}" data-act="gcat" data-k="${c.k}"><span>${c.i}</span>${c.n.split(' ')[0]}</button>`).join('')}</div>
        <input class="in" placeholder="Nota (opcional)" data-bind="nota" value="${esc(G.nota)}" style="margin-bottom:12px">
        <button class="btn" data-act="addGasto">${ic('plus')} Anotar</button>
      </div>
      <div class="sec">Por categoría</div>
      <div class="card">${CATS.map((c) => { const g = porCat[c.k] || 0, p = C.varRec[c.k] * k; if (!g && !p) return ''; const pc = p > 0 ? (g / p) * 100 : 100; return `<div style="padding:8px 0"><div class="row small"><b>${c.i} ${c.n}</b><span class="num ${g > p ? 'bad' : 'muted'}">${fmt(g)} / ${fmt(p)}</span></div><div class="bar ${g > p ? 'bad' : ''}" style="margin-top:6px"><i style="width:${Math.min(100, pc)}%"></i></div></div>`; }).join('')}</div>
      <div class="sec">Movimientos</div>
      <div class="card">${lista.length ? lista.map((g) => { const c = CATS.find((x) => x.k === g.cat) || CATS[5]; return `<div class="line"><div class="ic">${c.i}</div><div class="t"><b>${esc(g.nota || c.n)}</b><span>${parseISO(g.fecha).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}</span></div><div class="a">${fmt(num(g.monto))}</div><button class="rm" data-act="delGasto" data-id="${g.id}">${ic('x', 18)}</button></div>`; }).join('') : `<div class="empty small">Aún no anotas gastos en esta ${C.fr.per}.</div>`}</div>
    </main>`;
  }

  /* ---------- ajustes ---------- */
  function vAjustes(C) {
    const m = MONEDAS[S.perfil.moneda] || MONEDAS.MXN;
    return `<header class="top"><button class="iconbtn" data-act="tab" data-v="inicio" aria-label="Volver">${ic('back')}</button><h1 style="flex:1">Ajustes</h1></header><main class="page fade-in">
      <div class="card">
        <div class="line"><div class="ic">💱</div><div class="t"><b>Moneda</b><span>${S.perfil.moneda} · ${m[1]}</span></div></div>
        <div class="line"><div class="ic">📅</div><div class="t"><b>Plan</b><span>${FREQ[S.perfil.plan].n} · ${S.ingresos.length} ${S.ingresos.length === 1 ? 'ingreso' : 'ingresos'} · ${fmt(C.ing)} al mes</span></div></div>
        <button class="btn sec2" data-act="editar" style="margin-top:12px">${ic('edit')} Editar mis datos</button>
      </div>
      <div class="sec">Respaldo</div>
      <div class="card stack">
        <p class="small muted">Tus datos viven solo en este celular. Descarga un respaldo para pasarlos a otro dispositivo.</p>
        <button class="btn sec2" data-act="export">Descargar respaldo</button>
        <button class="btn sec2" data-act="import">Cargar respaldo</button>
        <input type="file" id="impfile" accept=".json,application/json" hidden>
      </div>
      <div class="sec">Instalar en tu celular</div>
      <div class="card small muted">
        ${deferredPrompt ? `<button class="btn" data-act="install" style="margin-bottom:10px">Instalar la app</button>` : ''}
        <p><b>iPhone:</b> abre esta página en Safari, toca el botón Compartir y elige "Agregar a inicio".</p>
        <p style="margin-top:6px"><b>Android:</b> en Chrome, toca el menú ⋮ y elige "Instalar app" o "Agregar a pantalla principal".</p>
      </div>
      <div class="sec">Zona de cuidado</div>
      <button class="btn danger" data-act="reset">${ic('trash')} Borrar todos mis datos</button>
      <p class="legal">Organiza tus Finanzas · Herramienta educativa de organización personal. No es asesoría financiera ni crediticia. Los cálculos son estimados.</p>
    </main>`;
  }

  /* ---------- hojas (sheets) ---------- */
  function openSheet(html) { const sh = document.getElementById('sheet'); document.getElementById('sheetBox').innerHTML = html; sh.hidden = false; BIND = SD; }
  function closeSheet() { document.getElementById('sheet').hidden = true; SD = null; BIND = UI.view === 'gastos' ? G : null; }
  function sheetDeuda(id, tipo) {
    const d = id ? clone(S.deudas.find((x) => x.id === id)) : { id: uid(), tipo: tipo || 'tarjeta', nombre: '', saldo: 0, tasa: '', minimo: 0, mensualidad: 0, meses: 0 };
    SD = d;
    openSheet(`<h3>${id ? 'Editar deuda' : 'Nueva deuda'}</h3>
      ${id ? '' : `<div class="field"><label>Tipo</label><div class="chips">${Object.entries(TIPOS).map(([k, t]) => `<button class="chip ${d.tipo === k ? 'on' : ''}" data-act="sdTipo" data-tipo="${k}">${t.i} ${t.n}</button>`).join('')}</div></div>`}
      <div id="sdf">${dFields(d, '')}</div>
      <button class="btn" data-act="saveDeuda" style="margin-top:6px">Guardar</button>
      ${id ? `<button class="btn ghost" data-act="delDeuda" style="color:var(--bad)">${d.tipo === 'msi' ? 'Ya la terminé · Quitar' : 'Ya la liquidé · Quitar'}</button>` : ''}`);
    BIND = SD;
  }
  function sheetMeta(id, pre) {
    let m;
    if (id) { m = clone(S.metas.find((x) => x.id === id)); m.plazo = mesesHasta(m.fecha); }
    else { const p = METAS_PRE[pre || 0]; m = { id: uid(), icono: p.i, nombre: p.n === 'Otra meta' ? '' : p.n, monto: 0, ahorrado: 0, plazo: 12, prioridad: 'media' }; }
    SD = m;
    openSheet(`<h3>${m.icono} ${id ? 'Editar meta' : 'Nueva meta'}</h3>${mFields(m, '')}
      <button class="btn" data-act="saveMeta">Guardar meta</button>
      ${id ? `<button class="btn ghost" data-act="delMeta" style="color:var(--bad)">Eliminar meta</button>` : ''}`);
    BIND = SD;
  }
  function sheetDep(id) {
    const m = S.metas.find((x) => x.id === id); SD = { id, monto: 0 };
    openSheet(`<h3>${m.icono} Abonar a ${esc(m.nombre)}</h3><div class="field"><label>¿Cuánto apartaste?</label>${minp('monto', 0)}</div><button class="btn" data-act="saveDep">Abonar</button>`);
    BIND = SD;
  }

  /* ---------------- acciones ---------------- */
  function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
  function setPath(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]]; a[ks[ks.length - 1]] = v; }

  function validarPaso() {
    if (UI.paso === 1) {
      if (sum(W.ingresos.map((x) => num(x.monto))) <= 0) { toast('Escribe cuánto recibes para continuar'); return false; }
    }
    if (UI.paso === 4) {
      for (const d of W.deudas) {
        if (d.tipo === 'msi' ? !(num(d.mensualidad) > 0 && num(d.meses) > 0) : !(num(d.saldo) > 0)) { toast('Completa los montos de tus deudas o quita las vacías'); return false; }
      }
    }
    return true;
  }
  function normalizar(s) {
    s.fijos = s.fijos.filter((x) => FIJOS_BASE.includes(x.nombre) || (x.nombre || '').trim() || num(x.monto));
    s.ingresos = s.ingresos.filter((x) => num(x.monto) > 0);
    s.ingresos.forEach((x) => { if (!x.nombre) x.nombre = (FUENTES.find((f) => f.k === x.tipo) || FUENTES[5]).n; });
    s.deudas.forEach((d) => {
      if (d.tipo !== 'msi') { if (d.tasa === '' || d.tasa == null) d.tasa = TIPOS[d.tipo].tasa; if (d.saldoInicial == null || num(d.saldo) > num(d.saldoInicial)) d.saldoInicial = num(d.saldo); }
      if (!d.nombre) d.nombre = TIPOS[d.tipo].n;
    });
    s.metas.forEach((m) => { if (m.plazo != null) { m.fecha = fechaEn(Math.max(1, num(m.plazo) || 12)); delete m.plazo; } if (!m.nombre) m.nombre = 'Mi meta'; });
    return s;
  }

  const A = {
    start() { W = S && !S.demo ? clone(S) : nuevo(); W.metas.forEach((m) => (m.plazo = mesesHasta(m.fecha))); delete W.demo; UI.paso = 1; go('wizard'); },
    demo() { S = demo(); save(); go('inicio'); },
    editar() { A.start(); },
    wCancel() { W = null; go('inicio'); },
    wBack() { if (UI.paso > 1) { UI.paso--; render(); window.scrollTo(0, 0); } else if (!S) go('welcome'); },
    wNext() {
      if (!validarPaso()) return;
      if (UI.paso < 5) { UI.paso++; render(); window.scrollTo(0, 0); return; }
      const keep = S && !S.demo ? { gastos: S.gastos, aportes: S.aportes, creado: S.creado } : {};
      S = normalizar(Object.assign(W, keep)); W = null; save(); go('inicio'); toast('¡Listo! Esta es tu radiografía');
    },
    setv(el) { setPath(BIND, el.dataset.path, el.dataset.val); if (UI.view === 'wizard') render(); },
    addIngreso() { W.ingresos.push({ id: uid(), tipo: 'negocio', nombre: '', monto: 0, frecuencia: 'mensual' }); render(); },
    addFijo() { W.fijos.push({ id: uid(), nombre: '', monto: 0 }); render(); },
    addDeudaW(el) { W.deudas.push({ id: uid(), tipo: el.dataset.tipo, nombre: '', saldo: 0, tasa: '', minimo: 0, mensualidad: 0, meses: 0 }); render(); },
    addMetaW(el) { const p = METAS_PRE[+el.dataset.i]; W.metas.push({ id: uid(), icono: p.i, nombre: p.n === 'Otra meta' ? '' : p.n, monto: 0, ahorrado: 0, plazo: 12, prioridad: W.metas.length ? 'media' : 'alta' }); render(); },
    rm(el) { W[el.dataset.list] = W[el.dataset.list].filter((x) => x.id !== el.dataset.id); render(); },
    tab(el) { go(el.dataset.v); },
    estr(el) { S.estrategia = el.dataset.val; save(); render(); },
    openDeuda(el) { sheetDeuda(el.dataset.id); },
    sdTipo(el) { SD.tipo = el.dataset.tipo; document.querySelectorAll('[data-act="sdTipo"]').forEach((b) => b.classList.toggle('on', b === el)); document.getElementById('sdf').innerHTML = dFields(SD, ''); },
    saveDeuda() {
      const d = SD;
      if (d.tipo === 'msi' ? !(num(d.mensualidad) > 0 && num(d.meses) > 0) : !(num(d.saldo) > 0)) return toast('Completa los montos');
      normalizar({ fijos: [], ingresos: [], metas: [], deudas: [d] });
      const i = S.deudas.findIndex((x) => x.id === d.id); if (i >= 0) S.deudas[i] = d; else S.deudas.push(d);
      save(); closeSheet(); render(); toast('Deuda guardada');
    },
    delDeuda() { S.deudas = S.deudas.filter((x) => x.id !== SD.id); save(); closeSheet(); render(); toast('¡Una menos! 🎉'); },
    openMeta(el) { sheetMeta(el.dataset.id, el.dataset.pre != null ? +el.dataset.pre : 0); },
    saveMeta() {
      const m = SD; if (!(num(m.monto) > 0)) return toast('¿Cuánto necesitas para tu meta?');
      normalizar({ fijos: [], ingresos: [], deudas: [], metas: [m] });
      const i = S.metas.findIndex((x) => x.id === m.id); if (i >= 0) S.metas[i] = m; else S.metas.push(m);
      save(); closeSheet(); if (UI.view !== 'metas') UI.view = 'metas'; render(); toast('Meta guardada');
    },
    delMeta() { S.metas = S.metas.filter((x) => x.id !== SD.id); save(); closeSheet(); render(); },
    depMeta(el) { sheetDep(el.dataset.id); },
    saveDep() { const m = S.metas.find((x) => x.id === SD.id); m.ahorrado = num(m.ahorrado) + num(SD.monto); save(); closeSheet(); render(); toast(num(m.ahorrado) >= num(m.monto) ? '¡Meta lograda! 🎉' : 'Abono guardado'); },
    aparte() {
      const C = calc(), k = 1 / C.fr.ppm, m1 = C.plan.m1, P = periodo();
      const reg = { periodo: P.id, fecha: iso(hoy()), fondo: m1.fondo * k, metas: {}, deudas: {} };
      S.ahorro.fondo = num(S.ahorro.fondo) + reg.fondo;
      for (const m of S.metas) { const a = (m1.metas[m.id] || 0) * k; if (a > 0) { m.ahorrado = num(m.ahorrado) + a; reg.metas[m.id] = a; } }
      for (const r of C.rev) {
        const d = S.deudas.find((x) => x.id === r.id); const pago = (r.minC + (m1.extra[r.id] || 0)) * k; const int = (r.saldo * r.tasa / 1200) * k;
        const nuevoS = Math.max(0, r.saldo + int - pago); reg.deudas[r.id] = r.saldo - nuevoS; d.saldo = Math.round(nuevoS);
      }
      S.aportes.push(reg); save(); render(); toast('¡Bien! Esta ' + C.fr.per + ' ya está apartada ✅');
    },
    deshacer() {
      const P = periodo(); const reg = S.aportes.find((a) => a.periodo === P.id); if (!reg) return;
      S.ahorro.fondo = Math.max(0, num(S.ahorro.fondo) - reg.fondo);
      for (const [id, a] of Object.entries(reg.metas)) { const m = S.metas.find((x) => x.id === id); if (m) m.ahorrado = Math.max(0, num(m.ahorrado) - a); }
      for (const [id, a] of Object.entries(reg.deudas)) { const d = S.deudas.find((x) => x.id === id); if (d) d.saldo = Math.round(num(d.saldo) + a); }
      S.aportes = S.aportes.filter((a) => a !== reg); save(); render(); toast('Listo, lo deshicimos');
    },
    gcat(el) { G.cat = el.dataset.k; document.querySelectorAll('[data-act="gcat"]').forEach((b) => b.classList.toggle('on', b === el)); },
    addGasto() {
      if (!(num(G.monto) > 0)) { toast('Escribe el monto'); document.getElementById('gmonto').focus(); return; }
      S.gastos.push({ id: uid(), fecha: iso(hoy()), monto: num(G.monto), cat: G.cat, nota: (G.nota || '').trim() });
      G = { monto: '', cat: G.cat, nota: '' }; save(); render(); toast('Gasto anotado');
    },
    delGasto(el) { S.gastos = S.gastos.filter((g) => g.id !== el.dataset.id); save(); render(); },
    export() {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mis-finanzas-' + iso(hoy()) + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    import() { document.getElementById('impfile').click(); },
    reset() { if (confirm('¿Borrar todos tus datos de este celular? No se puede deshacer.')) { localStorage.removeItem(KEY); S = null; go('welcome'); } },
    closeSheet() { closeSheet(); },
    install() { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.finally(() => { deferredPrompt = null; render(); }); } },
    hideInstall() { localStorage.setItem('otf-noinst', '1'); render(); }
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = A[el.dataset.act]; if (!fn) return;
    e.preventDefault(); fn(el);
  });
  document.addEventListener('input', (e) => {
    const el = e.target; const p = el.dataset && el.dataset.bind; if (!p || !BIND) return;
    setPath(BIND, p, el.hasAttribute('data-num') ? (el.value === '' ? 0 : num(el.value)) : el.value);
    if (UI.view === 'wizard') live();
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'impfile' && el.files[0]) {
      el.files[0].text().then((t) => { const s = JSON.parse(t); if (!s.v || !s.perfil) throw 0; S = migrar(s); save(); go('inicio'); toast('Respaldo cargado'); }).catch(() => toast('Ese archivo no es un respaldo válido'));
      return;
    }
    if (el.dataset && el.dataset.bind && BIND) {
      setPath(BIND, el.dataset.bind, el.tagName === 'SELECT' || !el.hasAttribute('data-num') ? el.value : num(el.value));
      if (el.hasAttribute('data-rerender')) { fmtCache = {}; render(); }
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'gmonto') A.addGasto(); });

  let tt;
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 2600); }

  /* ---------------- instalación ---------------- */
  let deferredPrompt = null;
  const instalada = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
  function instalarBanner() {
    if (instalada() || localStorage.getItem('otf-noinst')) return '';
    const txt = deferredPrompt ? `<button class="btn sm" data-act="install" style="margin-top:8px">Instalar ahora</button>`
      : esIOS() ? 'Toca Compartir y luego "Agregar a inicio".' : 'En el menú del navegador elige "Instalar app" o "Agregar a pantalla principal".';
    return `<div class="alert info">📲 <div style="flex:1"><b>Tenla siempre a la mano</b>${txt}</div><button class="rm" data-act="hideInstall" aria-label="Cerrar">${ic('x', 18)}</button></div>`;
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; if (UI.view === 'inicio' || UI.view === 'ajustes') render(); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {}));
  }

  // ?demo carga el ejemplo; &shot oculta avisos (para capturas); &tab=plan abre una pestaña
  (function () {
    const q = new URLSearchParams(location.search);
    if (!q.has('demo')) return;
    S = demo(); if (q.has('shot')) { delete S.demo; localStorage.setItem('otf-noinst', '1'); }
    save(); UI.view = q.get('tab') || 'inicio';
  })();

  // exponer para pruebas
  window.__otf = { calc: (s) => calc(s || S), demo, nuevo, get S() { return S; } };
  render();
})();
