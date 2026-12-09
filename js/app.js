/* FilaCero · prototipo funcional del MVP
 * Todo corre en el navegador. Los datos se guardan en localStorage,
 * por lo que la vista del estudiante y la de la cafetería se sincronizan
 * entre pestañas del mismo navegador. Ver README para pasar a un backend.
 */
(() => {
  'use strict';

  // ---------------- Configuración ----------------
  const PIN_CAFETERIA = '2468';
  const STORAGE_KEY = 'filacero_v1';
  const SESSION_KEY = 'filacero_sesion';

  const MENU = [
    { id: 'p1', nombre: 'Torta de jamón', precio: 45, cat: 'Comida', emoji: '🥪' },
    { id: 'p2', nombre: 'Chilaquiles', precio: 60, cat: 'Comida', emoji: '🍳' },
    { id: 'p3', nombre: 'Enchiladas', precio: 65, cat: 'Comida', emoji: '🌯' },
    { id: 'p4', nombre: 'Molletes', precio: 40, cat: 'Comida', emoji: '🍞' },
    { id: 'p5', nombre: 'Sincronizada', precio: 35, cat: 'Comida', emoji: '🧀' },
    { id: 'p6', nombre: 'Ensalada', precio: 55, cat: 'Comida', emoji: '🥗' },
    { id: 'b1', nombre: 'Café americano', precio: 25, cat: 'Bebidas', emoji: '☕' },
    { id: 'b2', nombre: 'Agua del día', precio: 20, cat: 'Bebidas', emoji: '🥤' },
    { id: 'b3', nombre: 'Jugo de naranja', precio: 30, cat: 'Bebidas', emoji: '🍊' },
    { id: 's1', nombre: 'Fruta picada', precio: 30, cat: 'Snacks', emoji: '🍉' },
    { id: 's2', nombre: 'Galletas', precio: 18, cat: 'Snacks', emoji: '🍪' },
    { id: 's3', nombre: 'Papas', precio: 20, cat: 'Snacks', emoji: '🥔' }
  ];

  const FRANJAS = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
                   '12:00', '12:30', '13:00', '13:30', '14:00', '15:00', '16:00'];

  const ESTADOS = {
    recibido: 'Recibido',
    preparacion: 'En preparación',
    listo: 'Listo para recoger',
    entregado: 'Entregado'
  };

  const METAS = {
    adopcion: 30, reduccion: 50, recompra: 40, puntualidad: 90, satisfaccion: 4, finalizacion: 70
  };

  // ---------------- Datos ----------------
  const vacio = () => ({
    usuarios: [], pedidos: [], encuestas: [], eventos: [],
    config: { capacidad: 5, agotados: [], invitados: '', minFila: '', minFilacero: '' }
  });

  let db = cargar();
  let sesion = cargarSesion();
  let carrito = {};
  let franjaElegida = null;
  let filtro = 'Todo';
  let cafeAutenticada = false;
  const estadosVistos = {};

  function cargar() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return vacio();
      const d = JSON.parse(raw);
      const base = vacio();
      return { ...base, ...d, config: { ...base.config, ...(d.config || {}) } };
    } catch (e) { return vacio(); }
  }
  function guardar() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch (e) { toast('No se pudieron guardar los datos'); }
  }
  function cargarSesion() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
  }
  function guardarSesion() {
    try {
      if (sesion) localStorage.setItem(SESSION_KEY, JSON.stringify(sesion));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* sin almacenamiento */ }
  }

  // ---------------- Utilidades ----------------
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const dinero = (n) => '$' + n.toLocaleString('es-MX');
  const hoy = () => new Date().toLocaleDateString('en-CA');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (a, b) => (b > 0 ? (a / b) * 100 : null);
  const fmt = (n, d = 1) => (n === null || isNaN(n) ? '—' : n.toFixed(d));

  // Día de servicio: hoy si todavía queda algún horario, si no el siguiente día hábil
  function fechaServicio() {
    const ahora = new Date();
    const f = hoy();
    if (FRANJAS.some((fr) => horaDeFranja(f, fr) - ahora >= 10 * 60 * 1000)) return f;
    const d = new Date(); d.setDate(d.getDate() + 1);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return d.toLocaleDateString('en-CA');
  }
  function etiquetaFecha(f) {
    if (f === hoy()) return 'hoy';
    const [y, m, d] = f.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function horaDeFranja(fecha, franja) {
    const [h, m] = franja.split(':').map(Number);
    const [y, mo, d] = fecha.split('-').map(Number);
    return new Date(y, mo - 1, d, h, m);
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  function notificar(msg) {
    toast(msg);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('FilaCero', { body: msg }); } catch (e) { /* no disponible */ }
    }
  }

  function evento(tipo, extra = {}) {
    db.eventos.push({ tipo, usuarioId: sesion?.id || null, fecha: new Date().toISOString(), ...extra });
    guardar();
  }

  // ---------------- Navegación ----------------
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + b.dataset.view));
    render();
  }));

  // ---------------- Registro ----------------
  $('#ver-aviso').addEventListener('click', (e) => { e.preventDefault(); $('#dlg-aviso').showModal(); });

  $('#form-registro').addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = $('#reg-nombre').value.trim();
    const correo = $('#reg-correo').value.trim().toLowerCase();
    if (!nombre || !correo) return;
    let u = db.usuarios.find((x) => x.correo === correo);
    if (!u) {
      u = { id: uid(), nombre, correo, avisoAceptado: new Date().toISOString(), creado: new Date().toISOString() };
      db.usuarios.push(u);
      guardar();
    }
    sesion = { id: u.id };
    guardarSesion();
    evento('registro_o_entrada');
    render();
  });

  $('#cerrar-sesion').addEventListener('click', () => {
    sesion = null; carrito = {}; franjaElegida = null;
    guardarSesion();
    render();
  });

  // ---------------- Menú y carrito ----------------
  function renderFiltros() {
    const cats = ['Todo', ...new Set(MENU.map((p) => p.cat))];
    $('#filtros').innerHTML = cats.map((c) =>
      `<button class="chip ${c === filtro ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $$('#filtros .chip').forEach((b) => b.addEventListener('click', () => { filtro = b.dataset.cat; renderMenu(); renderFiltros(); }));
  }

  function renderMenu() {
    const lista = MENU.filter((p) => filtro === 'Todo' || p.cat === filtro);
    $('#menu').innerHTML = lista.map((p) => {
      const agotado = db.config.agotados.includes(p.id);
      return `<div class="producto ${agotado ? 'agotado' : ''}">
        <span class="emoji" aria-hidden="true">${p.emoji}</span>
        <strong>${esc(p.nombre)}</strong>
        <span class="precio">${dinero(p.precio)}</span>
        <button class="btn small" data-add="${p.id}" ${agotado ? 'disabled' : ''}>${agotado ? 'Agotado' : 'Agregar'}</button>
      </div>`;
    }).join('');
    $$('[data-add]').forEach((b) => b.addEventListener('click', () => cambiarCantidad(b.dataset.add, 1)));
  }

  function cambiarCantidad(id, delta) {
    const estabaVacio = Object.keys(carrito).length === 0;
    carrito[id] = (carrito[id] || 0) + delta;
    if (carrito[id] <= 0) delete carrito[id];
    if (estabaVacio && delta > 0) evento('inicio_pedido');
    renderCarrito();
  }

  function totalCarrito() {
    return Object.entries(carrito).reduce((s, [id, c]) => s + MENU.find((p) => p.id === id).precio * c, 0);
  }

  function pedidosEnFranja(fecha, franja) {
    return db.pedidos.filter((p) => p.fecha === fecha && p.franja === franja).length;
  }

  function renderCarrito() {
    const items = Object.entries(carrito);
    $('#cart-items').innerHTML = items.length
      ? items.map(([id, c]) => {
          const p = MENU.find((x) => x.id === id);
          return `<div class="cart-item">
            <span>${esc(p.nombre)}</span>
            <span class="qty">
              <button data-menos="${id}" aria-label="Quitar uno">−</button>
              <span>${c}</span>
              <button data-mas="${id}" aria-label="Agregar uno">+</button>
              <span>${dinero(p.precio * c)}</span>
            </span>
          </div>`;
        }).join('')
      : '<p class="vacio">Todavía no agregas nada.</p>';
    $$('[data-menos]').forEach((b) => b.addEventListener('click', () => cambiarCantidad(b.dataset.menos, -1)));
    $$('[data-mas]').forEach((b) => b.addEventListener('click', () => cambiarCantidad(b.dataset.mas, 1)));
    $('#cart-total').textContent = dinero(totalCarrito());

    const ahora = new Date();
    const f = fechaServicio();
    $('#dia-servicio').textContent = f === hoy() ? 'Pedido para hoy' : 'Pedido para el ' + etiquetaFecha(f);
    $('#franjas').innerHTML = FRANJAS.map((fr) => {
      const usados = pedidosEnFranja(f, fr);
      const lleno = usados >= db.config.capacidad;
      const pasado = horaDeFranja(f, fr) - ahora < 10 * 60 * 1000;
      const libres = Math.max(db.config.capacidad - usados, 0);
      const disabled = lleno || pasado;
      if (disabled && franjaElegida === fr) franjaElegida = null;
      return `<button class="franja ${franjaElegida === fr ? 'active' : ''}" data-franja="${fr}" ${disabled ? 'disabled' : ''}>
        ${fr}<small>${pasado ? 'Ya pasó' : lleno ? 'Lleno' : libres + ' lugares'}</small>
      </button>`;
    }).join('');
    $$('[data-franja]').forEach((b) => b.addEventListener('click', () => { franjaElegida = b.dataset.franja; renderCarrito(); }));

    $('#confirmar').disabled = !(items.length && franjaElegida);
  }

  $('#confirmar').addEventListener('click', () => {
    if (!Object.keys(carrito).length || !franjaElegida) return;
    const fecha = fechaServicio();
    if (pedidosEnFranja(fecha, franjaElegida) >= db.config.capacidad) {
      toast('Ese horario se acaba de llenar. Elige otro.');
      franjaElegida = null; renderCarrito(); return;
    }
    const numeroDia = db.pedidos.filter((p) => p.fecha === fecha).length + 1;
    const pedido = {
      id: uid(),
      numero: 'F-' + String(numeroDia).padStart(3, '0'),
      usuarioId: sesion.id,
      items: Object.entries(carrito).map(([id, cant]) => {
        const p = MENU.find((x) => x.id === id);
        return { id, nombre: p.nombre, precio: p.precio, cant };
      }),
      total: totalCarrito(),
      fecha,
      franja: franjaElegida,
      estado: 'recibido',
      creado: new Date().toISOString(),
      listoEn: null,
      entregadoEn: null
    };
    db.pedidos.push(pedido);
    guardar();
    estadosVistos[pedido.id] = 'recibido';
    carrito = {}; franjaElegida = null;
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    toast(`Pedido ${pedido.numero} confirmado. Recógelo ${etiquetaFecha(pedido.fecha) === 'hoy' ? 'hoy' : 'el ' + etiquetaFecha(pedido.fecha)} a las ${pedido.franja}.`);
    render();
  });

  // ---------------- Mis pedidos y encuesta ----------------
  function renderMisPedidos() {
    const mios = db.pedidos.filter((p) => p.usuarioId === sesion.id).slice().reverse();
    $('#mis-pedidos').innerHTML = mios.length ? mios.map((p) => {
      const tieneEncuesta = db.encuestas.some((e) => e.pedidoId === p.id);
      return `<div class="pedido">
        <div class="row" style="justify-content:space-between">
          <span class="num">${esc(p.numero)}</span>
          <span class="badge ${p.estado}">${ESTADOS[p.estado]}</span>
        </div>
        <div class="muted tiny">${esc(etiquetaFecha(p.fecha))} · Recoger a las ${esc(p.franja)}</div>
        <ul>${p.items.map((i) => `<li>${i.cant} × ${esc(i.nombre)}</li>`).join('')}</ul>
        <strong>${dinero(p.total)}</strong> <span class="muted tiny">a pagar al recoger</span>
        ${p.estado === 'entregado' && !tieneEncuesta ? `<button class="btn small block" data-encuesta="${p.id}">Contestar encuesta</button>` : ''}
        ${tieneEncuesta ? '<p class="muted tiny">Gracias por tu opinión.</p>' : ''}
      </div>`;
    }).join('') : '<p class="vacio">Aquí aparecerán tus pedidos.</p>';
    $$('[data-encuesta]').forEach((b) => b.addEventListener('click', () => abrirEncuesta(b.dataset.encuesta)));
  }

  let encuestaPedido = null;
  const respuestas = {};
  $$('.stars').forEach((cont) => {
    const name = cont.dataset.name;
    cont.innerHTML = [1, 2, 3, 4, 5].map((n) => `<button type="button" data-v="${n}">${n}</button>`).join('');
    cont.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      respuestas[name] = Number(b.dataset.v);
      cont.querySelectorAll('button').forEach((x) => x.classList.toggle('active', Number(x.dataset.v) <= respuestas[name]));
    }));
  });

  function abrirEncuesta(pedidoId) {
    encuestaPedido = pedidoId;
    $('#form-encuesta').reset();
    delete respuestas.facilidad; delete respuestas.tiempo;
    $$('.stars button').forEach((x) => x.classList.remove('active'));
    $('#dlg-encuesta').showModal();
  }

  $('#enviar-encuesta').addEventListener('click', (e) => {
    const form = $('#form-encuesta');
    if (!respuestas.facilidad || !respuestas.tiempo) {
      e.preventDefault(); toast('Califica las preguntas 1 y 2.'); return;
    }
    if (!form.reportValidity()) { e.preventDefault(); return; }
    const fd = new FormData(form);
    db.encuestas.push({
      id: uid(), pedidoId: encuestaPedido, usuarioId: sesion.id,
      facilidad: respuestas.facilidad, tiempo: respuestas.tiempo,
      correcto: fd.get('correcto'), volveria: fd.get('volveria'),
      comentario: (fd.get('comentario') || '').toString().trim(),
      fecha: new Date().toISOString()
    });
    guardar();
    toast('¡Gracias! Encuesta enviada.');
    setTimeout(render, 0);
  });

  function revisarAvisos() {
    if (!sesion) return;
    const enVistaEstudiante = $('#view-estudiante').classList.contains('active');
    db.pedidos.filter((p) => p.usuarioId === sesion.id).forEach((p) => {
      const antes = estadosVistos[p.id];
      if (antes && antes !== p.estado) {
        if (p.estado === 'listo' && enVistaEstudiante) notificar(`Tu pedido ${p.numero} ya está listo. Pasa al mostrador de FilaCero.`);
        if (p.estado === 'entregado' && !db.encuestas.some((e) => e.pedidoId === p.id)) {
          if (enVistaEstudiante && !$('#dlg-encuesta').open) abrirEncuesta(p.id);
        }
      }
      estadosVistos[p.id] = p.estado;
    });
  }

  // ---------------- Panel de la cafetería ----------------
  $('#form-cafe').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('#cafe-pin').value === PIN_CAFETERIA) {
      cafeAutenticada = true; $('#cafe-pin').value = ''; render();
    } else {
      toast('PIN incorrecto');
    }
  });
  $('#salir-cafe').addEventListener('click', () => { cafeAutenticada = false; render(); });

  $('#capacidad').addEventListener('change', (e) => {
    const v = Math.max(1, Math.min(50, Number(e.target.value) || 1));
    db.config.capacidad = v; guardar(); render();
  });

  function cambiarEstado(id, estado) {
    const p = db.pedidos.find((x) => x.id === id);
    if (!p) return;
    p.estado = estado;
    if (estado === 'listo' && !p.listoEn) p.listoEn = new Date().toISOString();
    if (estado === 'entregado') {
      if (!p.listoEn) p.listoEn = new Date().toISOString();
      p.entregadoEn = new Date().toISOString();
    }
    guardar(); render();
  }

  function renderPanel() {
    $('#capacidad').value = db.config.capacidad;
    const nombre = (uid) => db.usuarios.find((u) => u.id === uid)?.nombre || 'Usuario';
    const fechas = [...new Set(db.pedidos.map((p) => p.fecha))].filter((f) => f >= hoy()).sort();
    $('#tablero').innerHTML = fechas.length ? fechas.map((f) => {
      const delDia = db.pedidos.filter((p) => p.fecha === f);
      const franjas = FRANJAS.filter((fr) => delDia.some((p) => p.franja === fr));
      return `<div class="dia"><h3 class="dia-titulo">Pedidos para ${esc(etiquetaFecha(f))}</h3><div class="tablero">` + franjas.map((fr) => {
        const lista = delDia.filter((p) => p.franja === fr);
        const pendientes = lista.filter((p) => p.estado !== 'entregado').length;
        return `<div class="columna">
          <h3><span>${fr}</span><span class="muted tiny">${pendientes} ${pendientes === 1 ? "pendiente" : "pendientes"}</span></h3>
          ${lista.map((p) => `<div class="orden">
            <div class="row" style="justify-content:space-between">
              <strong>${esc(p.numero)}</strong>
              <span class="badge ${p.estado}">${ESTADOS[p.estado]}</span>
            </div>
            <div class="muted tiny">${esc(nombre(p.usuarioId))} · ${dinero(p.total)}</div>
            <div>${p.items.map((i) => `${i.cant} × ${esc(i.nombre)}`).join(', ')}</div>
            <div class="acciones">
              ${p.estado === 'recibido' ? `<button class="btn small" data-estado="preparacion" data-id="${p.id}">Preparar</button>` : ''}
              ${p.estado === 'preparacion' ? `<button class="btn small primary" data-estado="listo" data-id="${p.id}">Marcar listo</button>` : ''}
              ${p.estado === 'listo' ? `<button class="btn small primary" data-estado="entregado" data-id="${p.id}">Entregado y cobrado</button>` : ''}
            </div>
          </div>`).join('')}
        </div>`;
      }).join('') + '</div></div>';
    }).join('') : '<p class="vacio">No hay pedidos pendientes todavía.</p>';
    $$('[data-estado]').forEach((b) => b.addEventListener('click', () => cambiarEstado(b.dataset.id, b.dataset.estado)));

    $('#inventario').innerHTML = MENU.map((p) => {
      const agotado = db.config.agotados.includes(p.id);
      return `<div class="inv-item">
        <span>${p.emoji} ${esc(p.nombre)}</span>
        <button class="btn small ${agotado ? 'danger' : ''}" data-toggle="${p.id}">${agotado ? 'Agotado' : 'Disponible'}</button>
      </div>`;
    }).join('');
    $$('[data-toggle]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.toggle;
      const a = db.config.agotados;
      db.config.agotados = a.includes(id) ? a.filter((x) => x !== id) : [...a, id];
      guardar(); render();
    }));
  }

  // ---------------- Indicadores ----------------
  ['invitados', 'min-fila', 'min-filacero'].forEach((id) => {
    const key = { invitados: 'invitados', 'min-fila': 'minFila', 'min-filacero': 'minFilacero' }[id];
    $('#' + id).addEventListener('input', (e) => { db.config[key] = e.target.value; guardar(); renderKpis(); });
  });

  function calcular() {
    const pedidos = db.pedidos;
    const porUsuario = {};
    pedidos.forEach((p) => { porUsuario[p.usuarioId] = (porUsuario[p.usuarioId] || 0) + 1; });
    const conPedido = Object.keys(porUsuario).length;
    const conDosOMas = Object.values(porUsuario).filter((n) => n >= 2).length;
    const invitados = Number(db.config.invitados) || 0;
    const listos = pedidos.filter((p) => p.listoEn);
    const aTiempo = listos.filter((p) => new Date(p.listoEn) <= horaDeFranja(p.fecha, p.franja)).length;
    const inicios = db.eventos.filter((e) => e.tipo === 'inicio_pedido').length;
    const enc = db.encuestas;
    const promSat = enc.length ? enc.reduce((s, e) => s + (e.facilidad + e.tiempo) / 2, 0) / enc.length : null;
    const fila = Number(db.config.minFila), fc = Number(db.config.minFilacero);
    const reduccion = fila > 0 && db.config.minFilacero !== '' ? ((fila - fc) / fila) * 100 : null;

    return {
      pedidos: pedidos.length, usuarios: db.usuarios.length, conPedido, conDosOMas, invitados,
      adopcion: invitados ? pct(conPedido, invitados) : null,
      reduccion,
      recompra: pct(conDosOMas, conPedido),
      puntualidad: pct(aTiempo, listos.length), aTiempo, listos: listos.length,
      satisfaccion: promSat,
      finalizacion: inicios ? Math.min(pct(pedidos.length, inicios), 100) : null, inicios,
      encuestas: enc.length,
      correcto: pct(enc.filter((e) => e.correcto === 'si').length, enc.length),
      volveria: pct(enc.filter((e) => e.volveria === 'si').length, enc.length),
      ticket: pedidos.length ? pedidos.reduce((s, p) => s + p.total, 0) / pedidos.length : null
    };
  }

  function tarjeta(titulo, valor, sufijo, meta, detalle) {
    let estado = '<span class="estado na">Sin datos suficientes</span>';
    if (valor !== null && meta !== undefined) {
      estado = valor >= meta ? '<span class="estado ok">Cumple la meta</span>' : '<span class="estado no">No cumple la meta</span>';
    } else if (valor !== null) estado = '';
    return `<div class="kpi">
      <div class="muted">${titulo}</div>
      <div class="valor">${fmt(valor)}${valor !== null ? sufijo : ''}</div>
      ${meta !== undefined ? `<div class="meta">Meta: ${meta}${sufijo}</div>` : ''}
      <div class="meta">${detalle}</div>
      ${estado}
    </div>`;
  }

  function renderKpis() {
    const k = calcular();
    $('#invitados').value = db.config.invitados;
    $('#min-fila').value = db.config.minFila;
    $('#min-filacero').value = db.config.minFilacero;
    $('#kpis').innerHTML = [
      tarjeta('Adopción', k.adopcion, '%', METAS.adopcion, `${k.conPedido} estudiantes con pedido de ${k.invitados || '—'} invitados`),
      tarjeta('Reducción del tiempo de espera', k.reduccion, '%', METAS.reduccion, 'Con los tiempos capturados arriba'),
      tarjeta('Recompra', k.recompra, '%', METAS.recompra, `${k.conDosOMas} de ${k.conPedido} volvieron a pedir`),
      tarjeta('Puntualidad', k.puntualidad, '%', METAS.puntualidad, `${k.aTiempo} de ${k.listos} pedidos listos a tiempo`),
      tarjeta('Satisfacción promedio', k.satisfaccion, '', METAS.satisfaccion, `${k.encuestas} encuestas, escala del 1 al 5`),
      tarjeta('Pedidos terminados', k.finalizacion, '%', METAS.finalizacion, `${k.pedidos} confirmados de ${k.inicios} iniciados`),
      tarjeta('Pedidos completos y correctos', k.correcto, '%', undefined, 'Según la encuesta'),
      tarjeta('Lo volverían a usar', k.volveria, '%', undefined, 'Respondieron que sí'),
      `<div class="kpi"><div class="muted">Totales</div><div class="valor">${k.pedidos}</div>
        <div class="meta">pedidos · ${k.usuarios} usuarios registrados</div>
        <div class="meta">Compra promedio: ${k.ticket === null ? '—' : dinero(Math.round(k.ticket))}</div></div>`
    ].join('');
  }

  function csv(filas) {
    return filas.map((f) => f.map((v) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(',')).join('\n');
  }

  function descargar(nombre, contenido) {
    const blob = new Blob(['﻿' + contenido], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  $('#exportar').addEventListener('click', () => {
    const pedidos = [['numero', 'usuario', 'fecha', 'franja', 'productos', 'total', 'estado', 'creado', 'listo_en', 'entregado_en', 'a_tiempo']]
      .concat(db.pedidos.map((p) => [p.numero, p.usuarioId, p.fecha, p.franja,
        p.items.map((i) => `${i.cant}x ${i.nombre}`).join(' | '), p.total, p.estado, p.creado, p.listoEn || '', p.entregadoEn || '',
        p.listoEn ? (new Date(p.listoEn) <= horaDeFranja(p.fecha, p.franja) ? 'si' : 'no') : '']));
    const encuestas = [['pedido', 'usuario', 'facilidad', 'tiempo', 'correcto', 'volveria', 'comentario', 'fecha']]
      .concat(db.encuestas.map((e) => [db.pedidos.find((p) => p.id === e.pedidoId)?.numero || '', e.usuarioId,
        e.facilidad, e.tiempo, e.correcto, e.volveria, e.comentario, e.fecha]));
    if (db.pedidos.length + db.encuestas.length === 0) { toast('Todavía no hay datos para descargar.'); return; }
    descargar('filacero_pedidos.csv', csv(pedidos));
    setTimeout(() => descargar('filacero_encuestas.csv', csv(encuestas)), 400);
  });

  $('#borrar').addEventListener('click', () => {
    if (!confirm('Se borrarán todos los usuarios, pedidos y encuestas de este navegador. ¿Continuar?')) return;
    db = vacio(); sesion = null; carrito = {}; franjaElegida = null;
    guardar(); guardarSesion();
    toast('Datos borrados.');
    render();
  });

  // ---------------- Render general ----------------
  function render() {
    const usuario = sesion && db.usuarios.find((u) => u.id === sesion.id);
    if (sesion && !usuario) { sesion = null; guardarSesion(); }

    $('#registro').classList.toggle('hidden', !!usuario);
    $('#app-estudiante').classList.toggle('hidden', !usuario);
    if (usuario) {
      $('#nombre-usuario').textContent = usuario.nombre.split(' ')[0];
      renderFiltros(); renderMenu(); renderCarrito(); renderMisPedidos();
      revisarAvisos();
    }

    $('#login-cafe').classList.toggle('hidden', cafeAutenticada);
    $('#panel-cafe').classList.toggle('hidden', !cafeAutenticada);
    if (cafeAutenticada) renderPanel();

    renderKpis();
  }

  // Sincroniza cuando otra pestaña cambia los datos
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) { db = cargar(); render(); }
    if (e.key === SESSION_KEY) { sesion = cargarSesion(); render(); }
  });
  // Actualiza horarios disponibles cada minuto
  setInterval(() => { if (sesion) renderCarrito(); }, 60 * 1000);

  // Marca los estados actuales como vistos para no notificar pedidos viejos
  if (sesion) db.pedidos.filter((p) => p.usuarioId === sesion.id).forEach((p) => { estadosVistos[p.id] = p.estado; });
  render();
})();
