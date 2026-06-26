/* ==========================================================================
   LÓGICA DEL SIMULADOR - FISICA INTERACTIVA EN VIVO (EDICIÓN REVISADA 2)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // --- ENRUTAMIENTO DE PESTAÑAS (SPA) ---
  const navTabs = document.querySelectorAll(".nav-tab");
  const tabPanels = document.querySelectorAll(".tab-panel");

  navTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      navTabs.forEach(t => t.classList.remove("active"));
      tabPanels.forEach(p => p.classList.remove("active"));

      tab.classList.add("active");
      const targetPanel = document.getElementById(`panel-${tab.dataset.tab}`);
      if (targetPanel) {
        targetPanel.classList.add("active");
      }
    });
  });

  // --- INICIALIZACIÓN DE ECUACIONES EN KATEX ---
  function renderStaticEquations() {
    try {
      // Pestaña 2: Panel Matemático
      katex.render("P(N_1) = \\frac{1}{2^N} \\frac{N!}{N_1! N_2!}", document.getElementById("equation-prob-latex"), { displayMode: true });
      katex.render("\\Delta \\approx \\frac{1.3}{\\sqrt{N}}", document.getElementById("equation-stirling-latex"), { displayMode: true });
      
      // Pestaña 5: Biografías de Historia
      katex.render("S = k_B \\ln \\Omega", document.getElementById("history-boltzmann-eq"), { displayMode: true });
      katex.render("f(v) = 4\\pi \\left(\\frac{m}{2\\pi k_B T}\\right)^{3/2} v^2 e^{-\\frac{mv^2}{2k_BT}}", document.getElementById("history-maxwell-eq"), { displayMode: true });
    } catch (e) {
      console.error("Error al renderizar KaTeX estático:", e);
    }
  }

  // Escáner dinámico para fórmulas inline de LaTeX en notas e info
  function renderInlineEquations() {
    document.querySelectorAll(".math-inline").forEach(el => {
      const formula = el.textContent;
      try {
        katex.render(formula, el, { displayMode: false });
      } catch (err) {
        console.error("Error renderizando KaTeX inline:", formula, err);
      }
    });
  }

  renderStaticEquations();
  renderInlineEquations();


  // ==========================================================================
  // PEQUEÑA FISICA 2D & SIMULACIÓN 1: MÁQUINA DE GALTON (TABLERO INCLINABLE)
  // ==========================================================================
  const canvasGalton = document.getElementById("canvas-galton");
  const ctxGalton = canvasGalton.getContext("2d");
  canvasGalton.width = 800;
  canvasGalton.height = 450;

  const widthG = canvasGalton.width;
  const heightG = canvasGalton.height;
  const dividerX = widthG / 2;

  // Variables de control físico
  let N = 50; 
  let particles = [];
  let apertureWidth = 0.4;
  let isGaltonPlaying = true;
  
  // Inclinación Humana
  let tiltAngle = 0; 
  let targetTiltAngle = 0; 
  let isShaking = false;
  let shakeFrame = 0;
  const shakeDuration = 180; 
  let operationCount = 0;
  let galtonHistory = [];

  // Elementos DOM
  const valN1 = document.getElementById("val-n1");
  const valN2 = document.getElementById("val-n2");
  const valFrac = document.getElementById("val-frac");
  const labelNBalls = document.getElementById("label-n-balls");
  const valAperture = document.getElementById("val-aperture");
  const sliderAperture = document.getElementById("slider-aperture");
  const segmentBtns = document.querySelectorAll(".btn-segment");
  const btnMix = document.getElementById("btn-mix");
  const btnPauseGalton = document.getElementById("btn-pause-galton");
  const btnResetGalton = document.getElementById("btn-reset-galton");
  const tableBodyGalton = document.getElementById("table-body-galton");
  const btnExportCSV = document.getElementById("btn-export-csv");
  const galtonOverlay = document.getElementById("galton-overlay");
  const galtonStatusText = document.getElementById("galton-status-text");
  const galtonStatusDot = document.querySelector("#galton-status-bar .status-dot");
  const galtonAngleLabel = document.getElementById("galton-angle-label");
  const galtonTiltWrapper = document.getElementById("galton-tilt-wrapper");
  const btnTiltLeft = document.getElementById("btn-tilt-left");
  const btnTiltCenter = document.getElementById("btn-tilt-center");
  const btnTiltRight = document.getElementById("btn-tilt-right");

  // Clase Ball
  class Ball {
    constructor(x, y, r) {
      this.x = x;
      this.y = y;
      this.r = r;
      this.vx = (Math.random() - 0.5) * 1.0;
      this.vy = (Math.random() - 0.5) * 1.0;
      this.mass = r * r;
      this.color = "hsl(" + (35 + Math.random() * 30) + ", 100%, 55%)"; // Neon Gold/Orange
    }

    update(gx, gy, friction) {
      if (isShaking) {
        const intensity = 4.0;
        this.vx += (Math.random() - 0.5) * intensity;
        this.vy += (Math.random() - 0.65) * intensity;
      } else {
        this.vx += gx;
        this.vy += gy;
      }

      this.vx *= friction;
      this.vy *= friction;

      this.x += this.vx;
      this.y += this.vy;

      this.resolveWallCollisions();
    }

    resolveWallCollisions() {
      const e = 0.55;

      if (this.x - this.r < 0) {
        this.x = this.r;
        this.vx = -this.vx * e;
      } else if (this.x + this.r > widthG) {
        this.x = widthG - this.r;
        this.vx = -this.vx * e;
      }

      if (this.y - this.r < 0) {
        this.y = this.r;
        this.vy = -this.vy * e;
      } else if (this.y + this.r > heightG) {
        this.y = heightG - this.r;
        this.vy = -this.vy * e;
        if (Math.abs(this.vy) < 0.2) this.vy = 0;
        if (Math.abs(this.vx) < 0.1) this.vx = 0;
      }

      const centerY = heightG / 2;
      const gapHalf = (heightG * apertureWidth) / 2;
      const gapTop = centerY - gapHalf;
      const gapBottom = centerY + gapHalf;

      const collidesWithWall = Math.abs(this.x - dividerX) < this.r;
      const insideGap = this.y > gapTop && this.y < gapBottom;

      if (collidesWithWall && !insideGap) {
        if (this.x < dividerX) {
          this.x = dividerX - this.r;
          this.vx = -this.vx * e;
        } else {
          this.x = dividerX + this.r;
          this.vx = -this.vx * e;
        }
      } else if (collidesWithWall && insideGap) {
        const distTop = Math.hypot(this.x - dividerX, this.y - gapTop);
        if (distTop < this.r) {
          const angle = Math.atan2(this.y - gapTop, this.x - dividerX);
          this.x = dividerX + Math.cos(angle) * this.r;
          this.y = gapTop + Math.sin(angle) * this.r;
          this.vx = Math.cos(angle) * Math.abs(this.vx) * e;
          this.vy = Math.sin(angle) * Math.abs(this.vy) * e;
        }
        const distBottom = Math.hypot(this.x - dividerX, this.y - gapBottom);
        if (distBottom < this.r) {
          const angle = Math.atan2(this.y - gapBottom, this.x - dividerX);
          this.x = dividerX + Math.cos(angle) * this.r;
          this.y = gapBottom + Math.sin(angle) * this.r;
          this.vx = Math.cos(angle) * Math.abs(this.vx) * e;
          this.vy = Math.sin(angle) * Math.abs(this.vy) * e;
        }
      }
    }

    draw(ctx) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = isShaking ? 18 : 6;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
  }

  function initGaltonParticles() {
    particles = [];
    let r = 10;
    if (N === 10) r = 15;
    if (N === 50) r = 10;
    if (N === 100) r = 7.5;

    for (let i = 0; i < N; i++) {
      const x = 50 + Math.random() * 280;
      const y = 100 + Math.random() * 250;
      particles.push(new Ball(x, y, r));
    }
    updateGaltonCounts();
    updateMathPanel();
  }

  function updateGaltonCounts() {
    let n1 = 0;
    particles.forEach(p => {
      if (p.x < dividerX) n1++;
    });
    const n2 = N - n1;
    const frac = n1 / N;

    valN1.textContent = n1;
    valN2.textContent = n2;
    valFrac.textContent = frac.toFixed(2);
  }

  function startShaking() {
    if (isShaking) return;
    isShaking = true;
    isGaltonPlaying = true;
    shakeFrame = shakeDuration;
    galtonOverlay.classList.add("hidden");
    galtonStatusText.textContent = "Agitando la bandeja (humano)...";
    galtonStatusDot.className = "status-dot orange";
    btnMix.disabled = true;
  }

  function stopShaking() {
    isShaking = false;
    btnMix.disabled = false;
    galtonStatusText.textContent = "Agitación finalizada. Colocando horizontal...";
    galtonStatusDot.className = "status-dot blue";

    setTiltAngle(0);
    updateActiveTiltButton(btnTiltCenter);

    setTimeout(() => {
      if (!isShaking && Math.abs(tiltAngle) < 0.01) {
        updateGaltonCounts();
        registerGaltonData();
        galtonStatusText.textContent = "Medición registrada en la gráfica.";
        galtonStatusDot.className = "status-dot green";
      }
    }, 2500);
  }

  function registerGaltonData() {
    let n1 = 0;
    particles.forEach(p => {
      if (p.x < dividerX) n1++;
    });
    const n2 = N - n1;
    const frac = n1 / N;
    const deviation = Math.abs(frac - 0.5);
    operationCount++;

    const record = { op: operationCount, n1, n2, frac, deviation };
    galtonHistory.push(record);

    const emptyRow = tableBodyGalton.querySelector(".empty-row");
    if (emptyRow) emptyRow.remove();

    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>#${record.op}</strong></td>
      <td>${record.n1}</td>
      <td>${record.n2}</td>
      <td class="text-purple"><strong>${record.frac.toFixed(3)}</strong></td>
      <td class="text-amber">${record.deviation.toFixed(3)}</td>
    `;
    tableBodyGalton.insertBefore(row, tableBodyGalton.firstChild);

    updateMathPanel();
  }

  function setTiltAngle(rad) {
    targetTiltAngle = rad;
    const degrees = Math.round(rad * (180 / Math.PI));
    galtonAngleLabel.textContent = `Ángulo: ${degrees}°`;
    galtonTiltWrapper.style.transform = `rotate(${degrees}deg)`;
  }

  function updateActiveTiltButton(activeBtn) {
    [btnTiltLeft, btnTiltCenter, btnTiltRight].forEach(b => b.classList.remove("active"));
    activeBtn.classList.add("active");
  }

  // Eventos de inclinación
  btnTiltLeft.addEventListener("click", () => {
    setTiltAngle(-20 * Math.PI / 180);
    updateActiveTiltButton(btnTiltLeft);
    galtonOverlay.classList.add("hidden");
  });
  btnTiltCenter.addEventListener("click", () => {
    setTiltAngle(0);
    updateActiveTiltButton(btnTiltCenter);
  });
  btnTiltRight.addEventListener("click", () => {
    setTiltAngle(20 * Math.PI / 180);
    updateActiveTiltButton(btnTiltRight);
    galtonOverlay.classList.add("hidden");
  });
  btnMix.addEventListener("click", () => {
    startShaking();
  });

  // Dibujar Galton
  function drawGalton() {
    ctxGalton.clearRect(0, 0, widthG, heightG);

    const grad = ctxGalton.createLinearGradient(0, 0, 0, heightG);
    grad.addColorStop(0, "#020408");
    grad.addColorStop(1, "#070c18");
    ctxGalton.fillStyle = grad;
    ctxGalton.fillRect(0, 0, widthG, heightG);

    const centerY = heightG / 2;
    const gapHalf = (heightG * apertureWidth) / 2;
    const gapTop = centerY - gapHalf;
    const gapBottom = centerY + gapHalf;

    ctxGalton.strokeStyle = "rgba(255, 255, 255, 0.35)"; // Highly visible border
    ctxGalton.lineWidth = 8;
    ctxGalton.lineCap = "round";

    ctxGalton.beginPath(); ctxGalton.moveTo(dividerX, 0); ctxGalton.lineTo(dividerX, gapTop); ctxGalton.stroke();
    ctxGalton.beginPath(); ctxGalton.moveTo(dividerX, gapBottom); ctxGalton.lineTo(dividerX, heightG); ctxGalton.stroke();

    ctxGalton.fillStyle = "#a855f7"; // Neon Purple Hex
    ctxGalton.beginPath();
    ctxGalton.arc(dividerX, gapTop, 6, 0, Math.PI * 2);
    ctxGalton.arc(dividerX, gapBottom, 6, 0, Math.PI * 2);
    ctxGalton.fill();

    tiltAngle += (targetTiltAngle - tiltAngle) * 0.1;

    if (isShaking) {
      shakeFrame--;
      const shakeAmt = Math.sin(shakeFrame * 0.6) * (15 * Math.PI / 180);
      tiltAngle = shakeAmt;
      galtonTiltWrapper.style.transform = `rotate(${Math.round(shakeAmt * (180 / Math.PI))}deg)`;
      
      if (shakeFrame <= 0) {
        stopShaking();
      }
    }

    const gMag = 0.15;
    const gx = gMag * Math.sin(tiltAngle);
    const gy = gMag * Math.cos(tiltAngle);
    const friction = 0.985;

    if (isGaltonPlaying) {
      particles.forEach(p => p.update(gx, gy, friction));
      resolveParticleCollisions(particles);
    }

    particles.forEach(p => p.draw(ctxGalton));

    ctxGalton.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctxGalton.font = "800 24px Outfit";
    ctxGalton.textAlign = "center";
    ctxGalton.fillText("CÁMARA 1 (IZQ)", widthG / 4, heightG - 30);
    ctxGalton.fillText("CÁMARA 2 (DER)", (3 * widthG) / 4, heightG - 30);
  }

  btnPauseGalton.addEventListener("click", () => {
    isGaltonPlaying = !isGaltonPlaying;
    btnPauseGalton.innerHTML = isGaltonPlaying ? '<i class="fa-solid fa-pause"></i> Pausar Simulación' : '<i class="fa-solid fa-play"></i> Reanudar';
    btnPauseGalton.className = isGaltonPlaying ? "btn btn-secondary" : "btn btn-primary";
  });

  btnResetGalton.addEventListener("click", () => {
    isShaking = false;
    isGaltonPlaying = true;
    btnMix.disabled = false;
    btnPauseGalton.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar Simulación';
    btnPauseGalton.className = "btn btn-secondary";
    galtonOverlay.classList.remove("hidden");
    galtonStatusText.textContent = "Reseteado. Bolas cargadas a la izquierda.";
    galtonStatusDot.className = "status-dot green";

    setTiltAngle(0);
    updateActiveTiltButton(btnTiltCenter);

    operationCount = 0;
    galtonHistory = [];
    tableBodyGalton.innerHTML = `
      <tr class="empty-row">
        <td colspan="5">Aún no hay mediciones. Inclina o agita el tablero.</td>
      </tr>
    `;

    initGaltonParticles();
  });

  sliderAperture.addEventListener("input", (e) => {
    const val = parseInt(e.target.value);
    apertureWidth = val / 100;
    valAperture.textContent = `${val}%`;
  });

  segmentBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      segmentBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      N = parseInt(btn.dataset.val);
      labelNBalls.textContent = `${N} bolas`;
      initGaltonParticles();
    });
  });

  function loopGalton() {
    drawGalton();
    if (!isShaking && isGaltonPlaying) {
      updateGaltonCounts();
    }
    requestAnimationFrame(loopGalton);
  }


  // ==========================================================================
  // PANEL MATEMÁTICO EN VIVO - KATEX DINÁMICO (TAB 2)
  // ==========================================================================
  function updateMathPanel() {
    let n1 = parseInt(valN1.textContent) || 0;
    const n2 = N - n1;
    const deltaStirling = 1.3 / Math.sqrt(N);
    const prob = calculateProbability(N, n1);
    const probPercentage = prob * 100;

    const lnOmega = lnCombinations(N, n1);
    const omega = Math.exp(lnOmega);
    const totalMicrostates = Math.pow(2, N);

    try {
      const probText = `P(${n1}) = \\frac{1}{2^{${N}}} \\frac{${N}!}{${n1}! \\cdot ${n2}!} \\approx ${probPercentage.toFixed(5)}\\%`;
      katex.render(probText, document.getElementById("equation-prob-substituted"), { displayMode: true });

      const stirlingText = `\\Delta \\approx \\frac{1.3}{\\sqrt{${N}}} \\approx ${deltaStirling.toFixed(3)}`;
      katex.render(stirlingText, document.getElementById("equation-stirling-substituted"), { displayMode: true });
    } catch (e) {
      console.error("Error al renderizar KaTeX dinámico:", e);
    }

    const calcProbSteps = document.getElementById("calc-prob-steps");
    calcProbSteps.innerHTML = `
      <div class="step-line">Multiplicidad molecular (&Omega;): <span class="math-var">${N}!</span> / (<span class="math-var">${n1}!</span> &middot; <span class="math-var">${n2}!</span>) &approx; <span class="text-white">${omega > 1e6 ? omega.toExponential(3) : Math.round(omega)}</span> combinaciones.</div>
      <div class="step-line">Estados posibles (2<sup>N</sup>): 2<sup>${N}</sup> &approx; <span class="text-purple">${totalMicrostates > 1e6 ? totalMicrostates.toExponential(3) : totalMicrostates}</span></div>
      <div class="step-line">Cálculo de probabilidad: &Omega; / 2<sup>N</sup> = <span class="step-result">${probPercentage.toFixed(5)}%</span></div>
    `;

    const calcStirlingSteps = document.getElementById("calc-stirling-steps");
    const deltaPercent = deltaStirling * 100;
    const lowerBound = Math.max(0, 0.5 - deltaStirling);
    const upperBound = Math.min(1, 0.5 + deltaStirling);

    calcStirlingSteps.innerHTML = `
      <div class="step-line">Desviación estándar relativa (&Delta;): <span class="step-result">&plusmn; ${deltaStirling.toFixed(3)}</span> (&plusmn; ${deltaPercent.toFixed(1)}%)</div>
      <div class="step-line">Fracción esperada en ranura 1: <span class="text-amber">[${lowerBound.toFixed(2)} a ${upperBound.toFixed(2)}]</span></div>
    `;

    document.getElementById("fact-val-n").textContent = N;
    document.getElementById("fact-val-n1n2").textContent = `${n1} - ${n2}`;
    document.getElementById("fact-val-microstates").textContent = totalMicrostates.toExponential(3);
    document.getElementById("fact-val-multiplicity").textContent = omega > 1e6 ? omega.toExponential(3) : Math.round(omega);
    document.getElementById("fact-val-prob").textContent = probPercentage < 0.0001 ? probPercentage.toExponential(4) + "%" : probPercentage.toFixed(5) + "%";
    
    const entropyOverKb = lnOmega < 0 ? 0 : lnOmega;
    document.getElementById("fact-val-entropy").textContent = entropyOverKb.toFixed(2);
  }


  // ==========================================================================
  // SIMULACIÓN 2: CONDUCCIÓN TÉRMICA & RED ROJA ENLACE DINÁMICO (TAB 3)
  // ==========================================================================
  const canvasThermal = document.getElementById("canvas-thermal");
  const ctxThermal = canvasThermal.getContext("2d");
  canvasThermal.width = 800;
  canvasThermal.height = 450;

  const widthT = canvasThermal.width;
  const heightT = canvasThermal.height;

  let initialTempA = 100.0;
  let initialTempB = 20.0;
  let simulationSpeed = 1.0;
  let isConductionPlaying = false;
  let thermalTime = 0;
  let thermalHistory = [];

  const rows = 8;
  const cols = 8;
  let atomsA = [];
  let atomsB = [];
  let selectedAtom = null;

  const valTempA = document.getElementById("val-temp-a");
  const valTempB = document.getElementById("val-temp-b");
  const valThermalState = document.getElementById("val-thermal-state");
  const sliderTempA = document.getElementById("slider-temp-a");
  const valSliderTempA = document.getElementById("val-slider-temp-a");
  const sliderTempB = document.getElementById("slider-temp-b");
  const valSliderTempB = document.getElementById("val-slider-temp-b");
  const sliderThermalSpeed = document.getElementById("slider-thermal-speed");
  const valThermalSpeed = document.getElementById("val-thermal-speed");
  const btnPlayThermal = document.getElementById("btn-play-thermal");
  const btnResetThermal = document.getElementById("btn-reset-thermal");
  const atomTooltip = document.getElementById("atom-tooltip");

  class Atom {
    constructor(x0, y0, row, col, side, initialTemp) {
      this.x0 = x0;
      this.y0 = y0;
      this.x = x0;
      this.y = y0;
      this.row = row;
      this.col = col;
      this.side = side;
      this.T = initialTemp;
      this.phaseX = Math.random() * Math.PI * 2;
      this.phaseY = Math.random() * Math.PI * 2;
      this.freq = 0.12 + Math.random() * 0.06;
    }

    update() {
      const scale = 0.85;
      const amplitude = scale * Math.sqrt(Math.max(0, this.T));

      // Escala con la velocidad de simulación ampliada (hasta 10x)
      this.phaseX += this.freq * simulationSpeed;
      this.phaseY += this.freq * simulationSpeed;

      this.x = this.x0 + amplitude * Math.sin(this.phaseX);
      this.y = this.y0 + amplitude * Math.cos(this.phaseY);
    }

    draw(ctx) {
      const maxRange = 150.0;
      const hue = Math.max(0, Math.min(200, 200 - (this.T / maxRange) * 200));
      const color = `hsl(${hue}, 100%, 50%)`;

      ctx.beginPath();
      ctx.arc(this.x, this.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = this.T * 0.12;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
  }

  function initThermalLattice() {
    atomsA = [];
    atomsB = [];
    thermalTime = 0;
    thermalHistory = [];
    selectedAtom = null;
    atomTooltip.classList.add("hidden");

    const startYA = 65, startYB = 65;
    const endYA = 385, endYB = 385;
    const widthSolid = 290;
    const stepX = widthSolid / (cols - 1);
    const stepY = (endYA - startYA) / (rows - 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = 85 + c * stepX;
        const y0 = startYA + r * stepY;
        atomsA.push(new Atom(x0, y0, r, c, 'A', initialTempA));
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = 425 + c * stepX;
        const y0 = startYB + r * stepY;
        atomsB.push(new Atom(x0, y0, r, c, 'B', initialTempB));
      }
    }

    recordThermalTemperatures();
    updateThermalUI();
  }

  function recordThermalTemperatures() {
    let sumA = 0;
    atomsA.forEach(a => sumA += a.T);
    const avgA = sumA / atomsA.length;

    let sumB = 0;
    atomsB.forEach(a => sumB += a.T);
    const avgB = sumB / atomsB.length;

    thermalHistory.push({
      time: thermalTime,
      tempA: avgA,
      tempB: avgB
    });
  }

  function updateThermalUI() {
    let sumA = 0;
    atomsA.forEach(a => sumA += a.T);
    const avgA = sumA / atomsA.length;

    let sumB = 0;
    atomsB.forEach(a => sumB += a.T);
    const avgB = sumB / atomsB.length;

    valTempA.textContent = avgA.toFixed(1);
    valTempB.textContent = avgB.toFixed(1);

    const grad = avgA - avgB;
    if (grad > 50) {
      valThermalState.textContent = "Gradiente Alto";
      valThermalState.className = "indicator badge-purple";
    } else if (grad > 5) {
      valThermalState.textContent = "Conduciendo...";
      valThermalState.className = "indicator badge-right";
    } else {
      valThermalState.textContent = "Equilibrio Térmico";
      valThermalState.className = "indicator badge-left";
    }
  }

  function computeThermalConduction() {
    const k_internal = 0.08;
    const k_boundary = 0.04;
    // Escala del diferencial de tiempo con la velocidad del tiempo (hasta 10x)
    const dt = 0.1 * simulationSpeed;

    const dT_A = new Array(atomsA.length).fill(0);
    const dT_B = new Array(atomsB.length).fill(0);

    for (let i = 0; i < atomsA.length; i++) {
      const a = atomsA[i];
      if (a.col < cols - 1) {
        const neighbor = atomsA[i + 1];
        const flow = k_internal * (neighbor.T - a.T) * dt;
        dT_A[i] += flow;
        dT_A[i + 1] -= flow;
      }
      if (a.row < rows - 1) {
        const neighbor = atomsA[i + cols];
        const flow = k_internal * (neighbor.T - a.T) * dt;
        dT_A[i] += flow;
        dT_A[i + cols] -= flow;
      }
    }

    for (let i = 0; i < atomsB.length; i++) {
      const b = atomsB[i];
      if (b.col < cols - 1) {
        const neighbor = atomsB[i + 1];
        const flow = k_internal * (neighbor.T - b.T) * dt;
        dT_B[i] += flow;
        dT_B[i + 1] -= flow;
      }
      if (b.row < rows - 1) {
        const neighbor = atomsB[i + cols];
        const flow = k_internal * (neighbor.T - b.T) * dt;
        dT_B[i] += flow;
        dT_B[i + cols] -= flow;
      }
    }

    for (let r = 0; r < rows; r++) {
      const idxA = r * cols + (cols - 1);
      const idxB = r * cols + 0;

      const atomA = atomsA[idxA];
      const atomB = atomsB[idxB];

      const flow = k_boundary * (atomB.T - atomA.T) * dt;
      dT_A[idxA] += flow;
      dT_B[idxB] -= flow;
    }

    for (let i = 0; i < atomsA.length; i++) atomsA[i].T += dT_A[i];
    for (let i = 0; i < atomsB.length; i++) atomsB[i].T += dT_B[i];

    thermalTime += dt;
  }

  function drawThermal() {
    ctxThermal.clearRect(0, 0, widthT, heightT);

    const gradBg = ctxThermal.createLinearGradient(0, 0, 0, heightT);
    gradBg.addColorStop(0, "#030712");
    gradBg.addColorStop(1, "#0a1128");
    ctxThermal.fillStyle = gradBg;
    ctxThermal.fillRect(0, 0, widthT, heightT);

    // DIBUJAR CONEXIONES TÉRMICAS CON COLOR ROJO DINÁMICO (VISIBILIDAD MEJORADA)
    // Entre más diferencia de temperatura local haya (más transferencia/conducción),
    // el enlace brilla con mayor espesor y color rojo sólido.
    
    // Red A
    for (let i = 0; i < atomsA.length; i++) {
      const a = atomsA[i];
      if (a.col < cols - 1) {
        const n = atomsA[i + 1];
        const diff = Math.abs(a.T - n.T);
        const alpha = Math.min(0.85, 0.12 + (diff / 80) * 0.73);
        ctxThermal.strokeStyle = diff > 2.0 ? `rgba(239, 68, 68, ${alpha})` : "rgba(255, 77, 109, 0.12)";
        ctxThermal.lineWidth = diff > 2.0 ? 1.5 + (diff / 80) * 2.0 : 1.5;
        ctxThermal.beginPath(); ctxThermal.moveTo(a.x, a.y); ctxThermal.lineTo(n.x, n.y); ctxThermal.stroke();
      }
      if (a.row < rows - 1) {
        const n = atomsA[i + cols];
        const diff = Math.abs(a.T - n.T);
        const alpha = Math.min(0.85, 0.12 + (diff / 80) * 0.73);
        ctxThermal.strokeStyle = diff > 2.0 ? `rgba(239, 68, 68, ${alpha})` : "rgba(255, 77, 109, 0.12)";
        ctxThermal.lineWidth = diff > 2.0 ? 1.5 + (diff / 80) * 2.0 : 1.5;
        ctxThermal.beginPath(); ctxThermal.moveTo(a.x, a.y); ctxThermal.lineTo(n.x, n.y); ctxThermal.stroke();
      }
    }

    // Red B
    for (let i = 0; i < atomsB.length; i++) {
      const b = atomsB[i];
      if (b.col < cols - 1) {
        const n = atomsB[i + 1];
        const diff = Math.abs(b.T - n.T);
        const alpha = Math.min(0.85, 0.12 + (diff / 80) * 0.73);
        ctxThermal.strokeStyle = diff > 2.0 ? `rgba(239, 68, 68, ${alpha})` : "rgba(0, 245, 255, 0.12)";
        ctxThermal.lineWidth = diff > 2.0 ? 1.5 + (diff / 80) * 2.0 : 1.5;
        ctxThermal.beginPath(); ctxThermal.moveTo(b.x, b.y); ctxThermal.lineTo(n.x, n.y); ctxThermal.stroke();
      }
      if (b.row < rows - 1) {
        const n = atomsB[i + cols];
        const diff = Math.abs(b.T - n.T);
        const alpha = Math.min(0.85, 0.12 + (diff / 80) * 0.73);
        ctxThermal.strokeStyle = diff > 2.0 ? `rgba(239, 68, 68, ${alpha})` : "rgba(0, 245, 255, 0.12)";
        ctxThermal.lineWidth = diff > 2.0 ? 1.5 + (diff / 80) * 2.0 : 1.5;
        ctxThermal.beginPath(); ctxThermal.moveTo(b.x, b.y); ctxThermal.lineTo(n.x, n.y); ctxThermal.stroke();
      }
    }

    // Enlaces de la frontera de contacto
    for (let r = 0; r < rows; r++) {
      const atomA = atomsA[r * cols + (cols - 1)];
      const atomB = atomsB[r * cols + 0];
      const diff = Math.abs(atomA.T - atomB.T);
      const alpha = Math.min(0.9, 0.15 + (diff / 80) * 0.75);
      
      ctxThermal.lineWidth = diff > 2.0 ? 1.5 + (diff / 80) * 2.5 : 1.0;
      ctxThermal.strokeStyle = diff > 2.0 ? `rgba(239, 68, 68, ${alpha})` : "rgba(255, 255, 255, 0.25)";
      ctxThermal.setLineDash(diff > 2.0 ? [] : [2, 4]);

      ctxThermal.beginPath();
      ctxThermal.moveTo(atomA.x, atomA.y);
      ctxThermal.lineTo(atomB.x, atomB.y);
      ctxThermal.stroke();
    }
    ctxThermal.setLineDash([]);

    ctxThermal.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctxThermal.lineWidth = 4;
    ctxThermal.beginPath(); ctxThermal.moveTo(widthT / 2, 40); ctxThermal.lineTo(widthT / 2, heightT - 40); ctxThermal.stroke();

    ctxThermal.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctxThermal.font = "800 16px Outfit";
    ctxThermal.textAlign = "center";
    ctxThermal.fillText("PLACA DE CONTACTO TÉRMICO", widthT / 2, 30);

    if (isConductionPlaying) {
      computeThermalConduction();
      if (Math.round(thermalTime * 10) % 5 === 0) {
        recordThermalTemperatures();
      }
    }

    atomsA.forEach(a => { a.update(); a.draw(ctxThermal); });
    atomsB.forEach(b => { b.update(); b.draw(ctxThermal); });

    if (selectedAtom) {
      ctxThermal.beginPath();
      ctxThermal.arc(selectedAtom.x, selectedAtom.y, 16, 0, Math.PI * 2);
      ctxThermal.strokeStyle = "#ffffff";
      ctxThermal.lineWidth = 2;
      ctxThermal.setLineDash([4, 4]);
      ctxThermal.stroke();
      ctxThermal.setLineDash([]);
      updateTooltipPosition();
    }
  }

  // Soporte de clics y gestos táctiles (compatible con cualquier celular)
  function handleThermalClick(clientX, clientY) {
    const rect = canvasThermal.getBoundingClientRect();
    const scaleX = canvasThermal.width / rect.width;
    const scaleY = canvasThermal.height / rect.height;
    
    const clickX = (clientX - rect.left) * scaleX;
    const clickY = (clientY - rect.top) * scaleY;

    let closest = null;
    let minDist = 25;

    [...atomsA, ...atomsB].forEach(atom => {
      const dist = Math.hypot(atom.x - clickX, atom.y - clickY);
      if (dist < minDist) {
        minDist = dist;
        closest = atom;
      }
    });

    if (closest) {
      selectedAtom = closest;
      showTooltip(closest);
    } else {
      selectedAtom = null;
      atomTooltip.classList.add("hidden");
    }
  }

  canvasThermal.addEventListener("click", (e) => {
    handleThermalClick(e.clientX, e.clientY);
  });

  canvasThermal.addEventListener("touchstart", (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    handleThermalClick(touch.clientX, touch.clientY);
  }, { passive: false });



  function showTooltip(atom) {
    const sideName = atom.side === 'A' ? "Sólido Caliente (A)" : "Sólido Frío (B)";
    const sideColorClass = atom.side === 'A' ? "text-rose" : "text-cyan";
    const kineticEnergy = (atom.T * 0.086).toFixed(3);

    atomTooltip.innerHTML = `
      <div class="tooltip-title ${sideColorClass}">${sideName}</div>
      <div style="font-size:0.8rem; margin-bottom: 6px;">Átomo [${atom.row}, ${atom.col}]</div>
      <div style="margin-bottom:4px;">Temp. Local: <strong>${atom.T.toFixed(1)}°C</strong></div>
      <div style="margin-bottom:8px;">Energía Cinética: <strong class="text-white">${kineticEnergy} eV</strong></div>
      <div style="border-top:1px solid rgba(255,255,255,0.1); padding-top:6px; font-size:0.72rem; color:var(--text-muted); line-height:1.3;">
        <strong>Temperatura:</strong> Medida de la energía cinética media del movimiento atómico desordenado.
      </div>
    `;

    atomTooltip.classList.remove("hidden");
    updateTooltipPosition();
  }

  function updateTooltipPosition() {
    if (!selectedAtom) return;

    const rect = canvasThermal.getBoundingClientRect();
    const scaleX = rect.width / canvasThermal.width;
    const scaleY = rect.height / canvasThermal.height;

    const tooltipX = rect.left + window.scrollX + (selectedAtom.x + 20) * scaleX;
    const tooltipY = rect.top + window.scrollY + (selectedAtom.y - 40) * scaleY;

    atomTooltip.style.left = `${tooltipX}px`;
    atomTooltip.style.top = `${tooltipY}px`;
  }

  btnPlayThermal.addEventListener("click", () => {
    isConductionPlaying = !isConductionPlaying;
    btnPlayThermal.innerHTML = isConductionPlaying ? '<i class="fa-solid fa-pause"></i> Pausar Conducción' : '<i class="fa-solid fa-play"></i> Iniciar Conducción';
    btnPlayThermal.className = isConductionPlaying ? "btn btn-secondary" : "btn btn-primary btn-glow-coral";
  });

  btnResetThermal.addEventListener("click", () => {
    isConductionPlaying = false;
    btnPlayThermal.innerHTML = '<i class="fa-solid fa-play"></i> Iniciar Conducción';
    btnPlayThermal.className = "btn btn-primary btn-glow-coral";
    initThermalLattice();
  });

  sliderTempA.addEventListener("input", (e) => {
    initialTempA = parseFloat(e.target.value);
    valSliderTempA.textContent = `${initialTempA.toFixed(0)}°C`;
    if (!isConductionPlaying) initThermalLattice();
  });

  sliderTempB.addEventListener("input", (e) => {
    initialTempB = parseFloat(e.target.value);
    valSliderTempB.textContent = `${initialTempB.toFixed(0)}°C`;
    if (!isConductionPlaying) initThermalLattice();
  });

  sliderThermalSpeed.addEventListener("input", (e) => {
    simulationSpeed = parseFloat(e.target.value);
    valThermalSpeed.textContent = `${simulationSpeed.toFixed(1)}x`;
  });

  function loopThermal() {
    drawThermal();
    if (isConductionPlaying) updateThermalUI();
    requestAnimationFrame(loopThermal);
  }


  // ==========================================================================
  // SIMULACIÓN 3: DIFUSIÓN MOLECULAR DE GAS (TAB 4)
  // ==========================================================================
  const canvasDiffusion = document.getElementById("canvas-diffusion");
  const ctxDiffusion = canvasDiffusion.getContext("2d");
  canvasDiffusion.width = 800;
  canvasDiffusion.height = 450;

  const widthD = canvasDiffusion.width;
  const heightD = canvasDiffusion.height;
  const dividerXD = widthD / 2;

  // Variables
  let N_diff = 50;
  let diffParticles = [];
  let apertureDiff = 0.3;
  let gasTemp = 1.0; 
  let isDiffPlaying = false;
  let diffTime = 0;
  let diffHistory = [];

  const valDiffN1 = document.getElementById("val-diff-n1");
  const valDiffN2 = document.getElementById("val-diff-n2");
  const valDiffFrac = document.getElementById("val-diff-frac");
  const labelDiffN = document.getElementById("label-diff-n");
  const valDiffAperture = document.getElementById("val-diff-aperture");
  const sliderDiffAperture = document.getElementById("slider-diff-aperture");
  const sliderDiffTemp = document.getElementById("slider-diff-temp");
  const valDiffTemp = document.getElementById("val-diff-temp");
  const btnPlayDiffusion = document.getElementById("btn-play-diffusion");
  const btnResetDiffusion = document.getElementById("btn-reset-diffusion");
  const segmentBtnsDiff = document.querySelectorAll(".btn-segment-diff");
  const diffusionOverlay = document.getElementById("diffusion-overlay");
  const diffusionStatusText = document.getElementById("diffusion-status-text");
  const diffusionStatusDot = document.querySelector("#diffusion-status-bar .status-dot");

  class GasParticle {
    constructor(x, y, r) {
      this.x = x;
      this.y = y;
      this.r = r;
      this.mass = r * r;
      const angle = Math.random() * Math.PI * 2;
      const speed = (2.0 + Math.random() * 2.0) * gasTemp;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.color = "hsl(" + (160 + Math.random() * 40) + ", 100%, 55%)"; // Neon Cyan/Green
    }

    update() {
      // Avanzar con la velocidad del tiempo escala (se ajusta dinámicamente)
      this.x += this.vx;
      this.y += this.vy;

      this.resolveWallCollisions();
    }

    resolveWallCollisions() {
      const e = 1.0; 

      if (this.x - this.r < 0) {
        this.x = this.r; this.vx = -this.vx * e;
      } else if (this.x + this.r > widthD) {
        this.x = widthD - this.r; this.vx = -this.vx * e;
      }

      if (this.y - this.r < 0) {
        this.y = this.r; this.vy = -this.vy * e;
      } else if (this.y + this.r > heightD) {
        this.y = heightD - this.r; this.vy = -this.vy * e;
      }

      const centerY = heightD / 2;
      const gapHalf = (heightD * apertureDiff) / 2;
      const gapTop = centerY - gapHalf;
      const gapBottom = centerY + gapHalf;

      const collidesWithWall = Math.abs(this.x - dividerXD) < this.r;
      const insideGap = this.y > gapTop && this.y < gapBottom;

      if (collidesWithWall && !insideGap) {
        if (this.x < dividerXD) {
          this.x = dividerXD - this.r; this.vx = -this.vx * e;
        } else {
          this.x = dividerXD + this.r; this.vx = -this.vx * e;
        }
      } else if (collidesWithWall && insideGap) {
        const distTop = Math.hypot(this.x - dividerXD, this.y - gapTop);
        if (distTop < this.r) {
          const angle = Math.atan2(this.y - gapTop, this.x - dividerXD);
          this.x = dividerXD + Math.cos(angle) * this.r;
          this.y = gapTop + Math.sin(angle) * this.r;
          this.vx = Math.cos(angle) * Math.abs(this.vx) * e;
          this.vy = Math.sin(angle) * Math.abs(this.vy) * e;
        }
        const distBottom = Math.hypot(this.x - dividerXD, this.y - gapBottom);
        if (distBottom < this.r) {
          const angle = Math.atan2(this.y - gapBottom, this.x - dividerXD);
          this.x = dividerXD + Math.cos(angle) * this.r;
          this.y = gapBottom + Math.sin(angle) * this.r;
          this.vx = Math.cos(angle) * Math.abs(this.vx) * e;
          this.vy = Math.sin(angle) * Math.abs(this.vy) * e;
        }
      }
    }

    draw(ctx) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
  }

  function initDiffusionParticles() {
    diffParticles = [];
    diffTime = 0;
    diffHistory = [];
    let r = 9.5;
    if (N_diff === 20) r = 13;
    if (N_diff === 50) r = 9.5;
    if (N_diff === 100) r = 7;

    for (let i = 0; i < N_diff; i++) {
      const x = 30 + Math.random() * 320;
      const y = 30 + Math.random() * 390;
      diffParticles.push(new GasParticle(x, y, r));
    }
    
    recordDiffusionHistory();
    updateDiffusionUI();
  }

  function recordDiffusionHistory() {
    let n1 = 0;
    diffParticles.forEach(p => {
      if (p.x < dividerXD) n1++;
    });
    const frac = n1 / N_diff;
    diffHistory.push({ time: diffTime, frac });
  }

  function updateDiffusionUI() {
    let n1 = 0;
    diffParticles.forEach(p => {
      if (p.x < dividerXD) n1++;
    });
    const n2 = N_diff - n1;
    const frac = n1 / N_diff;

    valDiffN1.textContent = n1;
    valDiffN2.textContent = n2;
    valDiffFrac.textContent = frac.toFixed(2);
  }

  function drawDiffusion() {
    ctxDiffusion.clearRect(0, 0, widthD, heightD);

    const grad = ctxDiffusion.createLinearGradient(0, 0, 0, heightD);
    grad.addColorStop(0, "#020408");
    grad.addColorStop(1, "#081022");
    ctxDiffusion.fillStyle = grad;
    ctxDiffusion.fillRect(0, 0, widthD, heightD);

    const centerY = heightD / 2;
    const gapHalf = (heightD * apertureDiff) / 2;
    const gapTop = centerY - gapHalf;
    const gapBottom = centerY + gapHalf;

    ctxDiffusion.strokeStyle = "rgba(255, 255, 255, 0.35)"; // Highly visible border
    ctxDiffusion.lineWidth = 8;
    ctxDiffusion.lineCap = "round";

    ctxDiffusion.beginPath(); ctxDiffusion.moveTo(dividerXD, 0); ctxDiffusion.lineTo(dividerXD, gapTop); ctxDiffusion.stroke();
    ctxDiffusion.beginPath(); ctxDiffusion.moveTo(dividerXD, gapBottom); ctxDiffusion.lineTo(dividerXD, heightD); ctxDiffusion.stroke();

    ctxDiffusion.fillStyle = "#00f5ff"; // Neon Cyan Hex
    ctxDiffusion.beginPath();
    ctxDiffusion.arc(dividerXD, gapTop, 6, 0, Math.PI * 2);
    ctxDiffusion.arc(dividerXD, gapBottom, 6, 0, Math.PI * 2);
    ctxDiffusion.fill();

    if (isDiffPlaying) {
      diffParticles.forEach(p => p.update());
      resolveParticleCollisions(diffParticles);
      
      diffTime += 0.05;
      if (Math.round(diffTime * 20) % 3 === 0) {
        recordDiffusionHistory();
      }
    }

    diffParticles.forEach(p => p.draw(ctxDiffusion));

    ctxDiffusion.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctxDiffusion.font = "800 20px Outfit";
    ctxDiffusion.textAlign = "center";
    ctxDiffusion.fillText("CÁMARA DE EXPANSIÓN (IZQ)", widthD / 4, heightD - 25);
    ctxDiffusion.fillText("CÁMARA DE VACÍO (DER)", (3 * widthD) / 4, heightD - 25);
  }

  btnPlayDiffusion.addEventListener("click", () => {
    isDiffPlaying = !isDiffPlaying;
    diffusionOverlay.classList.add("hidden");
    btnPlayDiffusion.innerHTML = isDiffPlaying ? '<i class="fa-solid fa-pause"></i> Pausar Difusión' : '<i class="fa-solid fa-play"></i> Iniciar Difusión';
    btnPlayDiffusion.className = isDiffPlaying ? "btn btn-secondary" : "btn btn-primary btn-glow-purple";
    diffusionStatusText.textContent = isDiffPlaying ? "Gas expandiéndose por el orificio..." : "Difusión pausada.";
    diffusionStatusDot.className = isDiffPlaying ? "status-dot orange animate-pulse" : "status-dot blue";
  });

  btnResetDiffusion.addEventListener("click", () => {
    isDiffPlaying = false;
    diffusionOverlay.classList.remove("hidden");
    btnPlayDiffusion.innerHTML = '<i class="fa-solid fa-play"></i> Iniciar Difusión';
    btnPlayDiffusion.className = "btn btn-primary btn-glow-purple";
    diffusionStatusText.textContent = "Reseteado. Todo el gas a la izquierda.";
    diffusionStatusDot.className = "status-dot green";
    initDiffusionParticles();
  });

  sliderDiffAperture.addEventListener("input", (e) => {
    const val = parseInt(e.target.value);
    apertureDiff = val / 100;
    valDiffAperture.textContent = `${val}%`;
    if (!isDiffPlaying) initDiffusionParticles();
  });

  sliderDiffTemp.addEventListener("input", (e) => {
    gasTemp = parseFloat(e.target.value);
    valDiffTemp.textContent = gasTemp === 1.0 ? "Normal (1.0x)" : gasTemp < 1.0 ? `Lento (${gasTemp.toFixed(1)}x)` : `Rápido (${gasTemp.toFixed(1)}x)`;
    
    // Escalar la velocidad en vivo de las partículas activas
    diffParticles.forEach(p => {
      const currentSpeed = Math.hypot(p.vx, p.vy);
      if (currentSpeed > 0) {
        const targetSpeed = (2.0 + Math.random() * 2.0) * gasTemp;
        p.vx = (p.vx / currentSpeed) * targetSpeed;
        p.vy = (p.vy / currentSpeed) * targetSpeed;
      }
    });
  });

  segmentBtnsDiff.forEach(btn => {
    btn.addEventListener("click", () => {
      segmentBtnsDiff.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      N_diff = parseInt(btn.dataset.val);
      labelDiffN.textContent = `${N_diff} moléculas`;
      initDiffusionParticles();
    });
  });

  function loopDiffusion() {
    drawDiffusion();
    if (isDiffPlaying) updateDiffusionUI();
    requestAnimationFrame(loopDiffusion);
  }


  // ==========================================================================
  // MOTOR GRÁFICO INTEGRADO EN VIVO (CANVAS - RENDERING DE LAS 3 GRAFICAS)
  // ==========================================================================
  const canvasChartGalton = document.getElementById("chart-galton");
  const ctxCGalton = canvasChartGalton.getContext("2d");
  canvasChartGalton.width = 550;
  canvasChartGalton.height = 350;

  const canvasChartThermal = document.getElementById("chart-thermal");
  const ctxCThermal = canvasChartThermal.getContext("2d");
  canvasChartThermal.width = 550;
  canvasChartThermal.height = 350;

  const canvasChartDiffusion = document.getElementById("chart-diffusion");
  const ctxCDiffusion = canvasChartDiffusion.getContext("2d");
  canvasChartDiffusion.width = 550;
  canvasChartDiffusion.height = 350;

  function drawChartGalton() {
    const ctx = ctxCGalton;
    const w = canvasChartGalton.width;
    const h = canvasChartGalton.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#020408";
    ctx.fillRect(0, 0, w, h);

    const paddingLeft = 45, paddingBottom = 35, paddingTop = 15, paddingRight = 15;
    const graphWidth = w - paddingLeft - paddingRight;
    const graphHeight = h - paddingTop - paddingBottom;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 10; i++) {
      const val = i / 10;
      const y = paddingTop + graphHeight - val * graphHeight;
      ctx.beginPath(); ctx.moveTo(paddingLeft, y); ctx.lineTo(w - paddingRight, y); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(val.toFixed(1), paddingLeft - 8, y);
    }

    const eqY = paddingTop + graphHeight * 0.5;
    ctx.strokeStyle = "rgba(0, 255, 135, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(paddingLeft, eqY); ctx.lineTo(w - paddingRight, eqY); ctx.stroke();
    ctx.setLineDash([]);

    const deltaStirling = 1.3 / Math.sqrt(N);
    const upperY = paddingTop + graphHeight * (1 - (0.5 + deltaStirling));
    const lowerY = paddingTop + graphHeight * (1 - (0.5 - deltaStirling));
    ctx.fillStyle = "rgba(245, 158, 11, 0.04)";
    ctx.fillRect(paddingLeft, Math.max(paddingTop, upperY), graphWidth, Math.min(graphHeight, lowerY - upperY));

    ctx.strokeStyle = "rgba(245, 158, 11, 0.2)";
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(paddingLeft, upperY); ctx.lineTo(w - paddingRight, upperY); ctx.beginPath(); ctx.moveTo(paddingLeft, lowerY); ctx.lineTo(w - paddingRight, lowerY); ctx.stroke();
    ctx.setLineDash([]);

    const maxOps = Math.max(10, galtonHistory.length);
    for (let i = 0; i <= maxOps; i += Math.max(1, Math.round(maxOps / 10))) {
      const x = paddingLeft + (i / maxOps) * graphWidth;
      ctx.beginPath(); ctx.moveTo(x, paddingTop); ctx.lineTo(x, h - paddingBottom); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "center";
      ctx.fillText(i, x, h - paddingBottom + 12);
    }

    if (galtonHistory.length > 0) {
      ctx.strokeStyle = "#a855f7"; // Neon Purple Hex
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.shadowColor = "rgba(168, 85, 247, 0.4)";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      
      const x0 = paddingLeft;
      const y0 = paddingTop;
      ctx.moveTo(x0, y0);

      galtonHistory.forEach((pt, idx) => {
        const x = paddingLeft + ((idx + 1) / maxOps) * graphWidth;
        const y = paddingTop + graphHeight - pt.frac * graphHeight;
        ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#a855f7"; // Neon Purple Hex
      ctx.lineWidth = 1.5;
      
      ctx.beginPath(); ctx.arc(x0, y0, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      galtonHistory.forEach((pt, idx) => {
        const x = paddingLeft + ((idx + 1) / maxOps) * graphWidth;
        const y = paddingTop + graphHeight - pt.frac * graphHeight;
        ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
    }

    ctx.fillStyle = "#ffffff"; ctx.font = "600 10px Outfit"; ctx.textAlign = "center";
    ctx.fillText("Número de Mezclas (Operaciones)", paddingLeft + graphWidth / 2, h - 5);
  }

  function drawChartThermal() {
    const ctx = ctxCThermal;
    const w = canvasChartThermal.width;
    const h = canvasChartThermal.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#020408";
    ctx.fillRect(0, 0, w, h);

    const paddingLeft = 45, paddingBottom = 35, paddingTop = 15, paddingRight = 15;
    const graphWidth = w - paddingLeft - paddingRight;
    const graphHeight = h - paddingTop - paddingBottom;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;

    for (let t = 0; t <= 160; t += 20) {
      const y = paddingTop + graphHeight - (t / 160) * graphHeight;
      ctx.beginPath(); ctx.moveTo(paddingLeft, y); ctx.lineTo(w - paddingRight, y); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(`${t}°`, paddingLeft - 8, y);
    }

    const eqTemp = (initialTempA + initialTempB) / 2;
    const eqY = paddingTop + graphHeight - (eqTemp / 160) * graphHeight;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(paddingLeft, eqY); ctx.lineTo(w - paddingRight, eqY); ctx.stroke();
    ctx.setLineDash([]);

    let maxTime = 10;
    if (thermalHistory.length > 0) {
      maxTime = Math.max(10, thermalHistory[thermalHistory.length - 1].time);
    }

    for (let i = 0; i <= 10; i++) {
      const tVal = (i / 10) * maxTime;
      const x = paddingLeft + (i / 10) * graphWidth;
      ctx.beginPath(); ctx.moveTo(x, paddingTop); ctx.lineTo(x, h - paddingBottom); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "center";
      ctx.fillText(tVal.toFixed(0), x, h - paddingBottom + 12);
    }

    if (thermalHistory.length > 0) {
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      
      // Caliente (A)
      ctx.strokeStyle = "#ff4d6d"; // Neon Hot Hex
      ctx.shadowColor = "rgba(255, 77, 109, 0.4)";
      ctx.shadowBlur = 5;
      ctx.beginPath();
      thermalHistory.forEach((pt, idx) => {
        const x = paddingLeft + (pt.time / maxTime) * graphWidth;
        const y = paddingTop + graphHeight - (pt.tempA / 160) * graphHeight;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Frío (B)
      ctx.strokeStyle = "#00f5ff"; // Neon Cold Hex
      ctx.shadowColor = "rgba(0, 245, 255, 0.4)";
      ctx.beginPath();
      thermalHistory.forEach((pt, idx) => {
        const x = paddingLeft + (pt.time / maxTime) * graphWidth;
        const y = paddingTop + graphHeight - (pt.tempB / 160) * graphHeight;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = "#ffffff"; ctx.font = "600 10px Outfit"; ctx.textAlign = "center";
    ctx.fillText("Tiempo de Simulación (s)", paddingLeft + graphWidth / 2, h - 5);
  }

  function drawChartDiffusion() {
    const ctx = ctxCDiffusion;
    const w = canvasChartDiffusion.width;
    const h = canvasChartDiffusion.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#020408";
    ctx.fillRect(0, 0, w, h);

    const paddingLeft = 45, paddingBottom = 35, paddingTop = 15, paddingRight = 15;
    const graphWidth = w - paddingLeft - paddingRight;
    const graphHeight = h - paddingTop - paddingBottom;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 10; i++) {
      const val = i / 10;
      const y = paddingTop + graphHeight - val * graphHeight;
      ctx.beginPath(); ctx.moveTo(paddingLeft, y); ctx.lineTo(w - paddingRight, y); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(val.toFixed(1), paddingLeft - 8, y);
    }

    const eqY = paddingTop + graphHeight * 0.5;
    ctx.strokeStyle = "rgba(0, 245, 255, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(paddingLeft, eqY); ctx.lineTo(w - paddingRight, eqY); ctx.stroke();
    ctx.setLineDash([]);

    let maxTime = 10;
    if (diffHistory.length > 0) {
      maxTime = Math.max(10, diffHistory[diffHistory.length - 1].time);
    }

    for (let i = 0; i <= 10; i++) {
      const tVal = (i / 10) * maxTime;
      const x = paddingLeft + (i / 10) * graphWidth;
      ctx.beginPath(); ctx.moveTo(x, paddingTop); ctx.lineTo(x, h - paddingBottom); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "center";
      ctx.fillText(tVal.toFixed(0), x, h - paddingBottom + 12);
    }

    if (diffHistory.length > 0) {
      ctx.strokeStyle = "#00f5ff"; // Neon Cold Hex
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "rgba(0, 245, 255, 0.4)";
      ctx.shadowBlur = 5;
      ctx.beginPath();

      diffHistory.forEach((pt, idx) => {
        const x = paddingLeft + (pt.time / maxTime) * graphWidth;
        const y = paddingTop + graphHeight - pt.frac * graphHeight;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = "#ffffff"; ctx.font = "600 10px Outfit"; ctx.textAlign = "center";
    ctx.fillText("Tiempo de Expansión (s)", paddingLeft + graphWidth / 2, h - 5);
  }

  function loopCharts() {
    drawChartGalton();
    drawChartThermal();
    drawChartDiffusion();
    requestAnimationFrame(loopCharts);
  }


  // ==========================================================================
  // CUESTIONARIO DINÁMICO SHUFFLED - 20 PREGUNTAS (TAB 5)
  // ==========================================================================
  const quizQuestions = [
    {
      question: "¿Por qué disminuyen las fluctuaciones estadísticas al aumentar el número de partículas (N)?",
      options: [
        "Porque el aumento de volumen frena el movimiento atómico caótico.",
        "Porque la anchura relativa de la distribución estadística decae proporcionalmente a la raíz cuadrada de N (1/√N).",
        "Porque a mayor escala, la gravedad anula el comportamiento colisional de los átomos."
      ],
      correct: 1,
      explanation: "En estadística, el error relativo decae como 1/√N. Con N=10, la fluctuación es del 41%, pero con N=10^23 es infinitesimal (10^-11.5%), de modo que los sistemas macroscópicos parecen deterministicos."
    },
    {
      question: "¿Qué representa físicamente la fórmula de Boltzmann S = k_B ln Ω?",
      options: [
        "El trabajo termodinámico disipado por una compuerta neumática.",
        "El flujo de energía cinética neto que se desplaza de una cámara a otra.",
        "La entropía como una medida directa de la multiplicidad microscópica (Ω) de un macroestado."
      ],
      correct: 2,
      explanation: "Ω es la multiplicidad (número de microestados compatibles con el macroestado). La entropía mide el desorden porque un macroestado desordenado tiene muchísimas más combinaciones microscópicas disponibles."
    },
    {
      question: "¿Cómo interviene el Demonio de Maxwell en la comprensión de la Segunda Ley?",
      options: [
        "Demuestra que registrar y borrar información disipa calor al ambiente, salvando la validez de la segunda ley.",
        "Es la prueba física de que la entropía del universo se puede reducir a cero de forma espontánea.",
        "Permite el diseño de refrigeradores magnéticos que no consumen energía eléctrica."
      ],
      correct: 0,
      explanation: "Según el principio de Landauer, borrar 1 bit de información disipa k_B * T * ln(2) de calor. Como el Demonio debe recopilar y posteriormente borrar información en su memoria, aumenta la entropía total."
    },
    {
      question: "En conducción térmica molecular, ¿cuándo se alcanza el equilibrio?",
      options: [
        "Cuando el sólido caliente agota por completo toda su energía cinética residual.",
        "Cuando la energía cinética media (temperatura) se iguala en toda la red, cesando el flujo neto de calor.",
        "Cuando las fuerzas de cohesión nuclear del cristal se equilibran debido a la presión interna."
      ],
      correct: 1,
      explanation: "La temperatura representa la energía cinética media del movimiento desordenado. El equilibrio térmico ocurre al igualarse la energía cinética media de ambos cuerpos, cesando la transferencia neta."
    },
    {
      question: "¿Qué hace que un proceso macroscópico sea calificado como irreversible?",
      options: [
        "La existencia de leyes dinámicas que prohíben la reversibilidad temporal de las colisiones moleculares.",
        "La inmensa improbabilidad estadística de regresar espontáneamente a un microestado ordenado.",
        "La fricción atómica cuántica que disipa la masa total de las partículas al expandirse."
      ],
      correct: 1,
      explanation: "Las colisiones microscópicas son reversibles en el tiempo. Pero el estado desordenado es tan infinitamente más probable que regresar al orden inicial de forma espontánea tardaría trillones de veces la edad del universo."
    },
    {
      question: "¿Cuál es el enunciado de la Segunda Ley de la Termodinámica en términos de entropía?",
      options: [
        "La entropía de un sistema cerrado y sus alrededores siempre tiende a disminuir con el tiempo.",
        "La entropía de un sistema aislado siempre tiende a aumentar o mantenerse constante en procesos reversibles.",
        "La entropía es constante en todos los procesos de transferencia de calor."
      ],
      correct: 1,
      explanation: "La entropía de un sistema aislado siempre crece en procesos espontáneos (irreversibles). Esto define el sentido de la evolución natural (flecha del tiempo)."
    },
    {
      question: "En la expansión libre de un gas ideal (Difusión), ¿qué ocurre con la entropía?",
      options: [
        "Disminuye porque las partículas ahora tienen más espacio para distribuirse.",
        "Permanece constante ya que la temperatura del gas no varía en el vacío.",
        "Aumenta debido al incremento del volumen disponible y la consecuente cantidad de microestados accesibles."
      ],
      correct: 2,
      explanation: "Al expandirse el gas, el número de configuraciones espaciales (microestados Ω) se incrementa de forma gigantesca, lo que eleva la entropía estadística del gas."
    },
    {
      question: "¿Qué es la temperatura de un gas desde el punto de vista de la teoría cinética?",
      options: [
        "Una medida directa de la energía cinética promedio de traslación de sus moléculas.",
        "El número total de colisiones que ocurren en las fronteras por segundo.",
        "La fuerza atractiva residual ejercida por los electrones de valencia enlazados."
      ],
      correct: 0,
      explanation: "Físicamente, la temperatura absoluta mide la agitación térmica, la cual equivale a la energía cinética media del movimiento molecular desordenado (E_c = 3/2 * k_B * T)."
    },
    {
      question: "¿Cuál es la diferencia entre un microestado y un macroestado?",
      options: [
        "El microestado es visible al ojo humano y el macroestado requiere microscopio.",
        "El microestado especifica la posición y velocidad exacta de cada partícula; el macroestado define variables promediadas como P, V y T.",
        "No existe diferencia; son sinónimos utilizados en la física clásica."
      ],
      correct: 1,
      explanation: "El macroestado es el estado del sistema descrito por variables macroscópicas. El microestado es la configuración específica microscópica de todas las moléculas."
    },
    {
      question: "¿Por qué una taza rota no se reconstruye espontáneamente?",
      options: [
        "Porque las leyes de Newton impiden que los objetos sólidos ganen velocidad de la nada.",
        "Porque el estado roto posee infinitamente más microestados (multiplicidad Ω) que el estado ordenado original de la taza armada.",
        "Porque la gravedad terrestre ejerce una atracción que frena los bordes asimétricos."
      ],
      correct: 1,
      explanation: "No es imposible por las leyes de la cinemática, sino estadísticamente inviable. Hay billones de formas de ordenar los fragmentos en el suelo y una sola forma de ordenarlos en la taza armada."
    },
    {
      question: "¿Qué constante física vincula la temperatura absoluta con la energía térmica a nivel molecular?",
      options: [
        "La constante de Planck (h).",
        "La constante gravitacional de Cavendish (G).",
        "La constante de Boltzmann (k_B)."
      ],
      correct: 2,
      explanation: "La constante de Boltzmann (k_B = 1.38 x 10^-23 J/K) relaciona la energía térmica del movimiento con la temperatura termodinámica."
    },
    {
      question: "¿Qué establece la aproximación de Stirling en física estadística?",
      options: [
        "Que la entropía es nula a temperaturas cercanas al cero absoluto.",
        "Que los factoriales de números gigantescos se pueden calcular mediante ln(N!) ≈ N ln(N) - N.",
        "Que la conductividad térmica es inversamente proporcional al calor específico del metal."
      ],
      correct: 1,
      explanation: "Calcular 10^23! es computacionalmente imposible directamente. La aproximación de Stirling permite simplificar factoriales de números gigantes de forma muy exacta."
    },
    {
      question: "¿Qué es el límite termodinámico?",
      options: [
        "El régimen donde el número de partículas tiende a infinito y las fluctuaciones relativas tienden a cero.",
        "La máxima temperatura a la cual un sólido cristalino puede conservar su estructura rígida.",
        "La velocidad límite de las moléculas en condiciones de vacío perfecto."
      ],
      correct: 0,
      explanation: "En el límite termodinámico (N → ∞), las fluctuaciones se vuelven nulas y el comportamiento macroscópico probabilístico se vuelve determinista."
    },
    {
      question: "¿Qué establece la hipótesis ergódica de Boltzmann?",
      options: [
        "Que la energía térmica se destruye lentamente debido a la gravedad cuántica.",
        "Que en un periodo largo, un sistema pasa por todos sus microestados accesibles con igual probabilidad.",
        "Que las moléculas de un gas ideal nunca chocan entre sí."
      ],
      correct: 1,
      explanation: "La ergodicidad asume que el promedio temporal de las propiedades de un sistema es idéntico al promedio sobre todos los microestados posibles del ensamble."
    },
    {
      question: "¿Cómo se origina microscópicamente la presión de un gas en las paredes de un contenedor?",
      options: [
        "Por la fricción del aire al enfriarse en los bordes del metal.",
        "A través del cambio de momento lineal de las moléculas al colisionar elásticamente contra la pared.",
        "Debido a la fuerza gravitatoria acumulada por la densidad del gas."
      ],
      correct: 1,
      explanation: "Cada molécula que choca contra la pared experimenta un rebote elástico, ejerciendo una pequeña fuerza. La suma de todas estas fuerzas microscópicas por unidad de área es la presión."
    },
    {
      question: "Si mezclamos agua fría y agua caliente, la entropía total del sistema final:",
      options: [
        "Aumenta, ya que el estado térmico mezclado posee mayor multiplicidad estadística.",
        "Disminuye, debido a que las temperaturas se promedian y reducen el desorden.",
        "Permanece constante al ser un proceso reversible térmico."
      ],
      correct: 0,
      explanation: "Mezclar fluidos es un proceso irreversible. Las combinaciones microscópicas del agua promediada son mucho mayores que el orden inicial de cámaras caliente y fría por separado."
    },
    {
      question: "¿Qué es el cero absoluto (0 Kelvin) en la física clásica?",
      options: [
        "La temperatura teórica donde cesa por completo todo movimiento y vibración molecular desordenada.",
        "La temperatura donde el agua alcanza su máxima densidad cristalina.",
        "El punto de fusión espontánea del Helio en estado gaseoso."
      ],
      correct: 0,
      explanation: "El cero absoluto representa el límite térmico inferior donde la energía cinética media del movimiento atómico desordenado llega a su valor mínimo posible (cero en física clásica)."
    },
    {
      question: "Las colisiones moleculares individuales en un gas ideal son conceptualmente:",
      options: [
        "Totalmente inelásticas y absorben energía del entorno.",
        "Perfectamente elásticas y reversibles en el tiempo.",
        "Gobernadas por la viscosidad macroscópica del fluido."
      ],
      correct: 1,
      explanation: "Las leyes del choque de dos esferas elásticas son simétricas en el tiempo. La irreversibilidad es un fenómeno emergente colectivo que nace del número masivo de partículas, no de las colisiones en sí."
    },
    {
      question: "¿Qué relación hay entre la entropía termodinámica y la de la información de Shannon?",
      options: [
        "Son equivalentes; ambas miden la falta de información o incertidumbre sobre el microestado exacto del sistema.",
        "Son opuestas; la termodinámica mide la energía y la de Shannon la masa de datos.",
        "No guardan ninguna relación matemática o física."
      ],
      correct: 0,
      explanation: "La entropía de Shannon mide la incertidumbre de un mensaje. La entropía física es la constante de Boltzmann multiplicada por la entropía de Shannon del microestado molecular."
    },
    {
      question: "¿Por qué el calor fluye espontáneamente del cuerpo caliente al frío y nunca al revés?",
      options: [
        "Porque las leyes dinámicas de Newton prohíben que las partículas frías ganen energía.",
        "Porque es la dirección estadística que maximiza la probabilidad combinatoria y la entropía total.",
        "Debido a que los átomos calientes experimentan una atracción electromagnética hacia los fríos."
      ],
      correct: 1,
      explanation: "La transferencia de caliente a frío aumenta el desorden microscópico total. El flujo inverso reduciría la entropía del universo sin un trabajo externo, lo cual es estadísticamente imposible."
    }
  ];

  // Algoritmo Fisher-Yates para barajar el cuestionario
  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  // Renderizar Cuestionario Dinámico de 20 Preguntas
  function buildDynamicQuiz() {
    const quizContainer = document.getElementById("quiz-container");
    const scoreCorrect = document.getElementById("quiz-correct");
    const scoreTotal = document.getElementById("quiz-total");
    const progressBarFill = document.getElementById("quiz-progress");

    // Vaciar por si acaso
    quizContainer.innerHTML = "";

    // Barajar
    shuffleArray(quizQuestions);

    let correctCount = 0;
    let answeredCount = 0;

    scoreCorrect.textContent = "0";
    scoreTotal.textContent = quizQuestions.length;
    progressBarFill.style.width = "0%";

    quizQuestions.forEach((qObj, qIdx) => {
      const card = document.createElement("div");
      card.className = "quiz-card";
      card.dataset.q = qIdx;

      // Pregunta
      const qTitle = document.createElement("div");
      qTitle.className = "quiz-question";
      qTitle.textContent = `${qIdx + 1}. ${qObj.question}`;
      card.appendChild(qTitle);

      // Opciones
      const optionsDiv = document.createElement("div");
      optionsDiv.className = "quiz-options";

      qObj.options.forEach((optText, optIdx) => {
        const optBtn = document.createElement("button");
        optBtn.className = "option-btn";
        optBtn.textContent = optText;
        
        optBtn.addEventListener("click", () => {
          if (card.classList.contains("answered")) return;
          card.classList.add("answered");
          answeredCount++;

          const isCorrect = optIdx === qObj.correct;
          const btns = optionsDiv.querySelectorAll(".option-btn");
          btns.forEach(b => b.disabled = true);

          if (isCorrect) {
            optBtn.classList.add("correct");
            card.classList.add("correct-answered");
            correctCount++;
            scoreCorrect.textContent = correctCount;
            feedbackDiv.textContent = `¡Correcto! ${qObj.explanation}`;
            feedbackDiv.className = "quiz-feedback correct-feedback";
          } else {
            optBtn.classList.add("incorrect");
            card.classList.add("incorrect-answered");
            btns.forEach((b, idx) => {
              if (idx === qObj.correct) b.classList.add("correct");
            });
            feedbackDiv.textContent = `Incorrecto. ${qObj.explanation}`;
            feedbackDiv.className = "quiz-feedback incorrect-feedback";
          }

          feedbackDiv.classList.remove("hidden");
          progressBarFill.style.width = `${(answeredCount / quizQuestions.length) * 100}%`;
        });

        optionsDiv.appendChild(optBtn);
      });

      card.appendChild(optionsDiv);

      // Feedback didáctico
      const feedbackDiv = document.createElement("div");
      feedbackDiv.className = "quiz-feedback hidden";
      card.appendChild(feedbackDiv);

      quizContainer.appendChild(card);
    });
  }

  // Lanzar creación del quiz dinámico
  buildDynamicQuiz();

  // Bloqueo de desplazamiento por arrastre en los canvas
  [canvasGalton, canvasThermal, canvasDiffusion].forEach(canvas => {
    canvas.addEventListener("touchstart", (e) => { e.preventDefault(); }, { passive: false });
    canvas.addEventListener("touchmove", (e) => { e.preventDefault(); }, { passive: false });
  });

  // --- INICIO DE SIMULACIONES Y ANIMACIONES SIMULTÁNEAS EN SEGUNDO PLANO ---
  initGaltonParticles();
  initThermalLattice();
  initDiffusionParticles();

  loopGalton();
  loopThermal();
  loopDiffusion();
  loopCharts();
});


// ==========================================================================
// AUXILIARES MATEMÁTICOS DE COMBINATORIA Y LOGARITMOS (EVITA OVERFLOWS EN N=100)
// ==========================================================================
function lnFact(n) {
  let sum = 0;
  for (let i = 1; i <= n; i++) sum += Math.log(i);
  return sum;
}

function lnCombinations(n, k) {
  if (k < 0 || k > n) return -Infinity;
  return lnFact(n) - lnFact(k) - lnFact(n - k);
}

function calculateProbability(n, n1) {
  const lnP = lnCombinations(n, n1) - n * Math.log(2);
  return Math.exp(lnP);
}

// ==========================================================================
// COLISIÓN ELÁSTICA ENTRE PARTÍCULAS (CON PREVENCIÓN DE DIVISIONES POR CERO)
// ==========================================================================
function resolveParticleCollisions(ballArray) {
  const len = ballArray.length;
  for (let i = 0; i < len; i++) {
    const b1 = ballArray[i];
    for (let j = i + 1; j < len; j++) {
      const b2 = ballArray[j];
      const dx = b2.x - b1.x;
      const dy = b2.y - b1.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b1.r + b2.r;
      
      if (dist < minDist) {
        let nx = 0;
        let ny = 0;
        let actualDist = dist;
        
        if (dist === 0) {
          const angle = Math.random() * Math.PI * 2;
          nx = Math.cos(angle);
          ny = Math.sin(angle);
          actualDist = 0.001;
        } else {
          nx = dx / dist;
          ny = dy / dist;
        }
        
        const overlap = minDist - actualDist;
        const totalMass = b1.mass + b2.mass;
        const b1Ratio = b2.mass / totalMass;
        const b2Ratio = b1.mass / totalMass;
        
        b1.x -= nx * overlap * b1Ratio;
        b1.y -= ny * overlap * b1Ratio;
        b2.x += nx * overlap * b2Ratio;
        b2.y += ny * overlap * b2Ratio;
        
        const rvx = b2.vx - b1.vx;
        const rvy = b2.vy - b1.vy;
        
        const velAlongNormal = rvx * nx + rvy * ny;
        
        if (velAlongNormal < 0) {
          const e = (b1.constructor.name === "GasParticle") ? 1.0 : 0.6;
          const impulseScalar = -(1 + e) * velAlongNormal / (1 / b1.mass + 1 / b2.mass);
          
          b1.vx -= (impulseScalar / b1.mass) * nx;
          b1.vy -= (impulseScalar / b1.mass) * ny;
          b2.vx += (impulseScalar / b2.mass) * nx;
          b2.vy += (impulseScalar / b2.mass) * ny;
        }
      }
    }
  }
}
