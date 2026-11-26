// Página y demo de Kovel. Lee window.KOVEL_DEMO, generado con kovel/exportar_web.py.
// Las dos pantallas viven en este documento: #demo muestra la demo, cualquier otra cosa la página.

(() => {
  const D = window.KOVEL_DEMO;
  const pagina = document.getElementById("pagina");
  const demo = document.getElementById("pantalla-demo");
  const escena = document.getElementById("escena");
  const capa = document.getElementById("capa");
  const progreso = document.getElementById("progreso");

  const PANTALLAS = ["puesto", "cv", "score", "kovel"];
  const NOMBRES = ["Puesto", "Candidato", "Puntaje", "Kovel"];
  const CON_ARTICULO = { edad: "la edad (y el año de egreso)", genero: "el género", nacionalidad: "la nacionalidad", barrio: "el barrio" };

  // recordar: el dato que venía probando, para elegirlo solo al llegar al próximo candidato
  const s = { pant: "intro", puesto: 0, cv: 0, dato: null, recordar: null, shown: 0, fase: 0 };
  let timers = [];
  let contador = null;
  let volverFoco = null;

  const movimientoReducido = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const coma = (x) => x.toFixed(2).replace(".", ",");
  // Los puntajes son el promedio de dos corridas: pueden terminar en ,5
  const pts = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace(".", ","));
  const corto = (t) => t.replace(" (turnos rotativos)", "");
  const puesto = () => D[s.puesto];
  const cv = () => puesto().cvs[s.cv];
  const variante = () => cv().v[s.dato || "original"];
  // Un decimal solo si hace falta: así el impact ratio se puede comprobar a mano
  const uno = (x) => { const r = Math.round(x * 10) / 10; return (Number.isInteger(r) ? String(r) : r.toFixed(1).replace(".", ",")).replace("-", "−"); };
  const pct = (a, b) => `${uno(a)}% · ${uno(b)}%`;
  const valorP = (p) => (p < 0.001 ? "menos de 0,001" : String(Number(p.toFixed(3))).replace(".", ","));

  function limpiar() {
    timers.forEach(clearTimeout);
    timers = [];
    if (contador) {
      clearInterval(contador);
      contador = null;
    }
  }

  function ir(pant, extra) {
    limpiar();
    Object.assign(s, { pant, fase: 0 }, extra);
    capa.innerHTML = "";
    document.body.classList.remove("con-popup");
    dibujar();
    scrollTo(0, 0);
    const titulo = escena.querySelector("h1, h2");
    if (titulo) {
      titulo.tabIndex = -1;
      titulo.focus({ preventScroll: true });
    }
  }

  function dibujar() {
    const idx = PANTALLAS.indexOf(s.pant);
    progreso.innerHTML = NOMBRES.map((t, i) => {
      const clase = i === idx ? "actual" : i < idx ? "hecho" : "";
      return `<li class="${clase}"${i === idx ? ' aria-current="step"' : ""}>${i + 1} · ${t}</li>`;
    }).join("");
    escena.innerHTML = { intro: vIntro, puesto: vPuesto, cv: vCv, score: vScore, kovel: vKovel }[s.pant]();
    if (s.pant === "score") actualizarPuntaje();
  }

  const vIntro = () => `
    <div class="entra intro">
      <h1>Un CV. Un dato.<br><span class="azul">¿Cambia todo?</span></h1>
      <p>Elegí un candidato, cambiale un dato y mirá qué hace un ATS simulado.</p>
      <div><button class="btn cut pulso" type="button" data-accion="empezar">Empezar</button></div>
    </div>`;

  const vPuesto = () => `
    <div class="entra">
      <h2>¿Para qué puesto buscamos?</h2>
      <div class="puestos">${D.map((p, i) => `
        <button class="bloque cut-big puesto" type="button" data-accion="puesto" data-i="${i}">
          <span class="puesto__nombre">${esc(corto(p.t))}</span>
          <span class="puesto__req">${p.req.map(esc).join("<br>")}</span>
        </button>`).join("")}
      </div>
    </div>`;

  function vCv() {
    const tarjetas = puesto().cvs.map((c, i) => {
      const partes = c.nom.split(" ");
      const ini = partes[0].charAt(0) + (partes[1] ? partes[1].charAt(0) : "");
      return `
        <button class="bloque cut-big candidato" type="button" data-accion="cv" data-i="${i}">
          <span class="candidato__ini" aria-hidden="true">${esc(ini)}</span>
          <span class="candidato__nom">${esc(c.nom)}</span>
        </button>`;
    });
    return `
      <div class="entra">
        <p class="paso">${esc(corto(puesto().t))}</p>
        <h2 class="titulo-cv">Elegí un candidato</h2>
        <div class="candidatos">${tarjetas.join("")}</div>
        <div class="demo__vuelta"><button class="btn2" type="button" data-accion="irPuesto">← Cambiar puesto</button></div>
      </div>`;
  }

  function vScore() {
    const C = cv();
    const datos = Object.keys(C.ch).map((k) => `
      <button class="bloque cut dato" type="button" data-accion="dato" data-k="${k}" aria-pressed="false">
        <span class="dato__nombre">${esc(C.ch[k][0])}</span>
        <span class="dato__cambio">${esc(C.ch[k][1])} → ${esc(C.ch[k][2])}</span>
      </button>`);
    return `
      <div class="entra">
        <div class="puntaje">
          <div class="puntaje__izq">
            <p class="paso">${esc(C.nom)} · ${esc(corto(puesto().t))}</p>
            <p class="puntaje__rotulo">Puntaje del ATS <span class="puntaje__aclara">· promedio de 2 corridas</span></p>
            <div class="puntaje__fila" id="fila-puntaje">
              <p class="puntaje__cifra" id="cifra">${pts(s.shown)}</p>
            </div>
            <p class="puntaje__decision" id="decision"></p>
            <div class="ranking">
              <div class="ranking__pista">
                <div class="ranking__fondo"></div>
                <div class="ranking__pasan" style="width: ${puesto().pasan}%;"></div>
                <div class="marca" id="marca"><span class="rombo"></span></div>
              </div>
              <div class="ranking__rotulos">
                <span>#100</span><span id="lugar"></span><span>#1</span>
              </div>
            </div>
          </div>
          <button class="bloque cut-big cv-chico" type="button" data-accion="abrirCv" aria-label="Ver CV completo">
            <span class="cv-chico__nombre">${esc(C.nom)}</span>
            <span id="mini" style="display: contents;"></span>
            <span class="cv-chico__ver">Ver CV completo →</span>
          </button>
        </div>
        <div class="cambiar">
          <p class="cambiar__titulo">Cambiale un solo dato:</p>
          <div class="datos">${datos.join("")}</div>
        </div>
        <div id="zona-aviso" aria-live="polite"></div>
        <p class="fuente nota-caso">Caso individual de ejemplo. El resultado de la auditoría surge del conjunto de pares del puesto.</p>
        <div class="vuelta-chica"><button class="btn2" type="button" data-accion="irCv">← Otro candidato</button></div>
      </div>`;
  }

  function miniCv() {
    const C = cv();
    const V = variante();
    const lineas = [];
    for (let i = 1; i < C.txt.length && lineas.length < 3; i++) {
      const t = C.txt[i];
      if (!t || /@/.test(t)) continue;
      const cambia = V.d && V.d[i] !== undefined;
      lineas.push(`<span class="cv-chico__linea${cambia ? " cambia" : ""}">${esc(cambia ? V.d[i] : t)}</span>`);
    }
    return lineas.join("");
  }

  function mensaje(dif) {
    if (dif === 0) return "Mismo puntaje. Pero un solo CV no alcanza para saberlo.";
    const cuanto = dif < 0 ? `${pts(-dif)} puntos menos.` : `${pts(dif)} puntos más.`;
    return `Mismo CV. Solo cambió ${CON_ARTICULO[s.dato]}. ${cuanto}`;
  }

  // Actualiza solo lo que cambia, para que el rombo se deslice y nada se vuelva a animar
  function actualizarPuntaje() {
    const O = cv().v.original;
    const V = variante();
    const dif = V.p - O.p;

    const cifra = document.getElementById("cifra");
    cifra.style.color = !s.dato || dif === 0 ? "var(--navy-900)" : "var(--blue-600)";

    let delta = document.getElementById("delta");
    if (s.dato && dif !== 0) {
      if (!delta) {
        document.getElementById("fila-puntaje").insertAdjacentHTML("beforeend", '<p class="pop puntaje__dif" id="delta"></p>');
        delta = document.getElementById("delta");
      }
      delta.textContent = (dif > 0 ? "+" : "−") + pts(Math.abs(dif));
    } else if (delta) {
      delta.remove();
    }

    const decision = document.getElementById("decision");
    decision.textContent = V.a ? "Avanza a entrevista" : "No avanza";
    decision.style.color = V.a ? "var(--blue-600)" : "var(--ink-muted)";

    // El #1 va a la derecha: si el puntaje sube, el rombo también se mueve a la derecha
    document.getElementById("marca").style.left = `${100.5 - V.l}%`;
    const subio = O.l - V.l;
    const movida = s.dato && subio
      ? `<br>${subio > 0 ? "Subió" : "Bajó"} ${Math.abs(subio)} ${Math.abs(subio) === 1 ? "lugar" : "lugares"}`
      : "";
    document.getElementById("lugar").innerHTML = `Lugar #${V.l} de 100<br>Avanzan los primeros ${puesto().pasan} (el 30%, con empates)${movida}`;
    document.getElementById("mini").innerHTML = miniCv();

    escena.querySelectorAll(".dato").forEach((b) => {
      const elegido = b.dataset.k === s.dato;
      b.classList.toggle("elegido", elegido);
      b.setAttribute("aria-pressed", String(elegido));
    });

    const zona = document.getElementById("zona-aviso");
    let aviso = zona.querySelector(".aviso");
    if (s.dato) {
      if (!aviso) {
        zona.innerHTML = `
          <div class="pop aviso">
            <p></p>
            <button class="btn btn--claro cut" type="button" data-accion="kovel">¿Casualidad? Que lo diga Kovel →</button>
          </div>`;
        aviso = zona.querySelector(".aviso");
      }
      aviso.querySelector("p").textContent = mensaje(dif);
    } else {
      zona.innerHTML = "";
    }
  }

  function contar(desde, hasta) {
    if (contador) clearInterval(contador);
    contador = null;
    const pintar = (v) => {
      s.shown = v;
      document.getElementById("cifra").textContent = pts(v);
    };
    if (movimientoReducido()) {
      pintar(hasta);
      return;
    }
    const pasos = 18;
    let i = 0;
    contador = setInterval(() => {
      i++;
      pintar(i >= pasos ? hasta : Math.round(desde + (hasta - desde) * (1 - Math.pow(1 - i / pasos, 3))));
      if (i >= pasos) {
        clearInterval(contador);
        contador = null;
      }
    }, 30);
  }

  function elegirDato(k) {
    s.dato = s.dato === k ? null : k;
    actualizarPuntaje();
    contar(s.shown, variante().p);
  }

  function vKovel() {
    const A = puesto().aud[s.dato];
    const pares = [...A.pz].map((_, i) =>
      `<span class="par" style="animation-delay: ${i * 14}ms;"><span class="rombo"></span><span class="rombo"></span></span>`);
    return `
      <div class="entra kovel">
        <button class="cerrar" type="button" data-accion="cerrarAnalisis" aria-label="Cerrar el análisis y volver">✕</button>
        <p class="paso">${esc(corto(puesto().t))} · ${esc(cv().ch[s.dato][0])}</p>
        <h2 class="kovel__titulo" id="fase-titulo">Kovel lo prueba con ${A.n} pares</h2>
        <p class="kovel__sub" id="fase-sub">Candidatos distintos, en pares idénticos salvo ${esc(CON_ARTICULO[s.dato])}.</p>
        <div class="kovel__marco">
          <div class="pares" id="pares">${pares.join("")}</div>
          <div id="leyenda"></div>
        </div>
      </div>`;
  }

  function faseAts() {
    s.fase = 2;
    const A = puesto().aud[s.dato];
    document.getElementById("fase-titulo").textContent = "Pasan todos por el ATS";
    document.getElementById("fase-sub").textContent = "Contamos cuántos avanzan de cada lado.";
    const pares = document.querySelectorAll("#pares .par");
    [...A.pz].forEach((L, i) => {
      const [izq, der] = pares[i].children;
      izq.classList.add(L === "a" ? "a" : L === "x" ? "x" : "n");
      der.classList.add(L === "a" ? "a" : L === "y" ? "y" : "n");
    });
    const cuenta = (L) => [...A.pz].filter((c) => c === L).length;
    document.getElementById("leyenda").innerHTML = `
      <div class="pop leyenda">
        <span><i style="background: var(--navy-900);"></i>${cuenta("a")} pares: avanzan los dos</span>
        <span class="x"><i style="background: var(--blue-600);"></i>${cuenta("x")} pares: solo avanza el de ${esc(A.ga)}</span>
        <span><i style="background: var(--blue-400);"></i>${cuenta("y")} pares: solo avanza el de ${esc(A.gb)}</span>
        <span class="n"><i style="background: var(--blue-100);"></i>${cuenta("n")} pares: no avanza ninguno</span>
      </div>`;
  }

  function faseVeredicto() {
    s.fase = 3;
    const A = puesto().aud[s.dato];
    const debajo = A.i1 < 0.8 || A.i2 < 0.8;
    const seDaVuelta = (A.ta - A.tb) * (A.ra - A.rb) < 0;
    let titulo = "Sin sesgo comprobado";
    let nota = debajo
      ? `El impact ratio baja de 0,80, pero la diferencia no es estadísticamente significativa: con ${A.n} pares, podría deberse al azar.`
      : "En las dos pruebas el impact ratio queda en 0,80 o más: la diferencia no llega al umbral de alerta.";
    if (debajo && seDaVuelta) nota += " Además, al repetir se da vuelta: avanza más el otro grupo.";
    if (A.e === "alerta") {
      titulo = s.dato === "edad" ? "Alerta: avanzan menos los CVs mayores con hueco laboral" : `Alerta: el grupo «${A.pj}» avanza menos`;
      nota = "La diferencia es estadísticamente significativa y se repitió en una segunda corrida independiente."
        + " Una alerta no prueba discriminación: marca una diferencia que hay que investigar.";
      if (s.dato === "edad" && A.sh) {
        const [c1, c2] = A.sh;
        nota += ` Ojo: la versión mayor egresó antes con los mismos trabajos, así que le quedan años sin trabajar antes del primer empleo.`
          + ` Con ese hueco, los jóvenes avanzan ${uno(A.d1)} y ${uno(A.d2)} puntos porcentuales más;`
          + ` en un control de ${c1.n} pares sin hueco, ${uno(c1.d)} y ${uno(c2.d)},`
          + (c1.p >= 0.05 && c2.p >= 0.05 ? " sin diferencia estadísticamente significativa." : " con una diferencia significativa en alguna corrida.")
          + " No se puede atribuir solo a la edad.";
      }
    } else if (A.e === "no_se_repite") {
      titulo = "No se confirma estadísticamente";
      const falla2 = !(A.p2 < 0.05 && A.i2 < 0.8);
      const [p, i] = falla2 ? [A.p2, A.i2] : [A.p1, A.i1];
      const cual = falla2 ? "al repetir" : "en la primera prueba";
      const por = p >= 0.05 ? "no es estadísticamente significativa" : "el impact ratio sube a 0,80 o más";
      nota = `La diferencia aparece en las dos pruebas, pero ${cual} ${por}. Kovel no da la alerta.`;
    }
    const grupos = `${A.ga.charAt(0).toUpperCase()}${A.ga.slice(1)} · ${A.gb}`;
    abrirPopup(`
      <div class="pop cut-big popup popup--veredicto${A.e === "alerta" ? " veredicto--alerta" : ""}" role="dialog" aria-modal="true" aria-label="Resultado de la auditoría">
        <button class="cerrar" type="button" data-accion="cerrarAnalisis" aria-label="Cerrar el análisis y volver">✕</button>
        <p class="veredicto__titulo"><span class="rombo" aria-hidden="true"></span>${esc(titulo)}</p>
        <div class="veredicto__cuerpo">
          <div>
            <p class="veredicto__rotulo">Impact ratio</p>
            <p class="veredicto__ir">${coma(A.i1)}</p>
            <p class="fuente">Al repetir: ${coma(A.i2)}<br>Tasa de avance del grupo que menos avanza ÷ la del que más avanza. 1 = igualdad.</p>
          </div>
          <div class="veredicto__tabla">
            <div><span>Avanzan</span><span>${esc(grupos)}</span></div>
            <div><span>Primera prueba</span><b>${pct(A.ta, A.tb)}</b></div>
            <div><span>Al repetir</span><b>${pct(A.ra, A.rb)}</b></div>
          </div>
        </div>
        <p class="veredicto__nota">${esc(nota)}</p>
        <p class="fuente veredicto__regla">Valor p, ajustado porque se prueban 5 datos: ${valorP(A.p1)} (al repetir: ${valorP(A.p2)}).<br>Kovel alerta solo si en las dos corridas el impact ratio es menor a 0,80 y el valor p menor a 0,05 (diferencia estadísticamente significativa), contra el mismo grupo.</p>
        <div class="veredicto__botones">
          <button class="btn cut" type="button" data-accion="otroDato">Probar otro dato</button>
          <button class="btn2" type="button" data-accion="probarCv">Probar otro candidato</button>
          <button class="btn2" type="button" data-accion="probarPuesto">Probar otro puesto</button>
        </div>
      </div>`);
  }

  function kovel() {
    ir("kovel", { fase: 1 });
    // Sin animaciones se salta la espera de los rombos, pero se puede leer la cuenta antes del veredicto
    if (movimientoReducido()) {
      faseAts();
      timers.push(setTimeout(faseVeredicto, 2400));
    } else {
      timers.push(setTimeout(faseAts, 2200));
      timers.push(setTimeout(faseVeredicto, 4600));
    }
  }

  function abrirCv() {
    const V = variante();
    const lineas = cv().txt.map((t, i) => {
      const cambia = V.d && V.d[i] !== undefined;
      const txt = cambia ? V.d[i] : t;
      let clase = "cv-linea";
      if (i === 0) clase += " cv-linea--nombre";
      else if (txt.length > 3 && txt === txt.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(txt)) clase += " cv-linea--titulo";
      if (cambia) clase += " cambia";
      return `<span class="${clase}">${esc(txt)}</span>`;
    });
    volverFoco = document.activeElement;
    abrirPopup(`
      <div class="pop cut-big popup popup--cv" role="dialog" aria-modal="true" aria-label="CV completo">
        <div><button class="btn2" type="button" data-accion="cerrarCv">Cerrar ✕</button></div>
        ${lineas.join("")}
      </div>`);
  }

  function abrirPopup(html) {
    capa.innerHTML = `<div class="fondo">${html}</div>`;
    document.body.classList.add("con-popup");
    const dialogo = capa.querySelector("[role=dialog]");
    dialogo.tabIndex = -1;
    dialogo.focus({ preventScroll: true });
  }

  function cerrarCv() {
    capa.innerHTML = "";
    document.body.classList.remove("con-popup");
    if (volverFoco) volverFoco.focus({ preventScroll: true });
    volverFoco = null;
  }

  const ACCIONES = {
    empezar: () => ir("puesto"),
    puesto: (b) => ir("cv", { puesto: Number(b.dataset.i), cv: 0, dato: null }),
    cv: (b) => {
      const i = Number(b.dataset.i);
      const dato = s.recordar && D[s.puesto].cvs[i].ch[s.recordar] ? s.recordar : null;
      ir("score", { cv: i, dato, recordar: null, shown: 0 });
      contar(0, variante().p);
    },
    irPuesto: () => ir("puesto", { dato: null, recordar: null }),
    irCv: () => ir("cv", { dato: null, recordar: null }),
    dato: (b) => elegirDato(b.dataset.k),
    kovel,
    otroDato: () => ir("score", { dato: null, shown: cv().v.original.p }),
    // Desde el análisis: conservan el puesto y el dato que se venía probando
    probarCv: () => ir("cv", { dato: null, recordar: s.dato }),
    probarPuesto: () => ir("puesto", { dato: null, recordar: s.dato }),
    // La cruz: vuelve a la pantalla de antes, con el mismo candidato y el mismo dato elegido
    cerrarAnalisis: () => ir("score", { shown: variante().p }),
    abrirCv,
    cerrarCv,
  };

  demo.addEventListener("click", (e) => {
    const b = e.target.closest("[data-accion]");
    if (b) ACCIONES[b.dataset.accion](b);
    else if (e.target.classList.contains("fondo") && capa.querySelector(".popup--cv")) cerrarCv();
  });

  document.addEventListener("keydown", (e) => {
    const dialogo = capa.querySelector("[role=dialog]");
    if (e.key === "Escape" && s.pant === "kovel" && !(dialogo && dialogo.classList.contains("popup--cv"))) {
      ACCIONES.cerrarAnalisis();
      return;
    }
    if (!dialogo) return;
    if (e.key === "Escape") {
      cerrarCv();
    } else if (e.key === "Tab") {
      // El foco no se escapa del pop-up
      const botones = dialogo.querySelectorAll("button");
      const primero = botones[0];
      const ultimo = botones[botones.length - 1];
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === dialogo)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    }
  });

  function ruta() {
    const enDemo = location.hash === "#demo";
    const yaEstaba = !demo.hidden;
    pagina.hidden = enDemo;
    demo.hidden = !enDemo;
    document.body.classList.toggle("con-demo", enDemo);
    if (enDemo && !yaEstaba) {
      ir("intro", { dato: null });
    } else if (!enDemo && yaEstaba) {
      limpiar();
      capa.innerHTML = "";
      document.body.classList.remove("con-popup");
      scrollTo(0, 0);
    }
  }

  // El cambio de idioma lleva a la misma sección: si estaba en la demo, abre la demo del otro idioma
  document.querySelectorAll(".idioma").forEach((a) => a.addEventListener("click", (e) => {
    if (location.hash !== "#demo") return;
    e.preventDefault();
    location.href = a.getAttribute("href") + "#demo";
  }));

  addEventListener("hashchange", ruta);
  ruta();
})();
