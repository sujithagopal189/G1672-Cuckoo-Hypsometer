
(() => {
  "use strict";

  const WIDTH = 800;
  const HEIGHT = 600;
  const State = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    GAME_OVER: "GAME_OVER",
    VICTORY: "VICTORY"
  });

  class ParticlePool extends Array {
    clear() {
      this.length = 0;
    }
  }

  class Collision {
    static intersectsAabb(first, second) {
      return first.x < second.x + second.width &&
        first.x + first.width > second.x &&
        first.y < second.y + second.height &&
        first.y + first.height > second.y;
    }
  }

  class CanvasViewport {
    constructor(canvas, context) {
      this.canvas = canvas;
      this.context = context;
      this.resize = this.resize.bind(this);
      if (typeof ResizeObserver !== "undefined") {
        this.observer = new ResizeObserver(this.resize);
        this.observer.observe(canvas);
      } else {
        window.addEventListener("resize", this.resize);
      }
      this.resize();
    }

    resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(WIDTH * ratio);
      this.canvas.height = Math.round(HEIGHT * ratio);
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    pointFromEvent(event) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * WIDTH / rect.width,
        y: (event.clientY - rect.top) * HEIGHT / rect.height
      };
    }
  }

  class CuckooWeight {
    constructor(properties) {
      Object.assign(this, properties);
    }
  }

  class BarometricTube {
    constructor(properties) {
      Object.assign(this, properties);
    }

    isCalibrated(tolerance) {
      return Math.abs(this.level - this.target) <= tolerance;
    }
  }

  class AudioSynth {
    constructor() {
      this.context = null;
    }

    resume() {
      if (!this.context) {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) return;
        this.context = new AudioContextConstructor();
      }
      if (this.context.state === "suspended") this.context.resume();
    }

    tone(frequency, duration, type, volume, slideTo) {
      if (!this.context) return;
      const now = this.context.currentTime;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.context.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    }

    hiss() {
      if (!this.context) return;
      const duration = 0.5;
      const buffer = this.context.createBuffer(1, Math.ceil(this.context.sampleRate * duration), this.context.sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < channel.length; i += 1) channel[i] = Math.random() * 2 - 1;
      const source = this.context.createBufferSource();
      const filter = this.context.createBiquadFilter();
      const gain = this.context.createGain();
      source.buffer = buffer;
      filter.type = "highpass";
      filter.frequency.value = 950;
      gain.gain.setValueAtTime(0.09, this.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.context.destination);
      source.start();
    }
  }

  class CanvasAssets {
    static drawPinecone(ctx, x, y, color) {
      ctx.fillStyle = color;
      ctx.strokeStyle = "#a18a62";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 10);
      ctx.lineTo(x - 11, y - 25);
      ctx.lineTo(x, y - 33);
      ctx.lineTo(x + 11, y - 25);
      ctx.lineTo(x + 16, y - 10);
      ctx.lineTo(x + 9, y + 10);
      ctx.lineTo(x, y + 16);
      ctx.lineTo(x - 9, y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    static drawGear(ctx, gear, elapsed) {
      ctx.save();
      ctx.translate(gear.x, gear.y);
      ctx.rotate(elapsed * gear.speed);
      ctx.fillStyle = "rgba(10, 9, 15, .55)";
      ctx.strokeStyle = "rgba(6, 5, 10, .72)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let tooth = 0; tooth < 48; tooth += 1) {
        const angle = tooth / 48 * Math.PI * 2;
        const radius = tooth % 4 < 2 ? gear.radius : gear.radius * 0.88;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (tooth === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(6, 5, 10, .58)";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(0, 0, gear.radius * 0.62, 0, Math.PI * 2);
      for (let spoke = 0; spoke < 8; spoke += 1) {
        const angle = spoke / 8 * Math.PI * 2;
        ctx.moveTo(Math.cos(angle) * gear.radius * 0.12, Math.sin(angle) * gear.radius * 0.12);
        ctx.lineTo(Math.cos(angle) * gear.radius * 0.62, Math.sin(angle) * gear.radius * 0.62);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const viewport = new CanvasViewport(canvas, ctx);
  const audio = new AudioSynth();
  const levels = [
    { title: "THE ATTIC", requiredSteps: 5, tubeCount: 2, weightCount: 0, pendulumFrequency: 2.4, heatRate: 0.72, pressureSensitivity: 1, targetHeight: 0.74, targetTolerance: 0.035, hazards: [] },
    { title: "CLOCKTOWER", requiredSteps: 6, tubeCount: 2, weightCount: 2, pendulumFrequency: 3, heatRate: 0.82, pressureSensitivity: 1.15, targetHeight: 0.74, targetTolerance: 0.03, hazards: ["weights", "valveJamming"] },
    { title: "THREE-NODE GALLERY", requiredSteps: 7, tubeCount: 3, weightCount: 1, pendulumFrequency: 3.2, heatRate: 0.8, pressureSensitivity: 1.15, targetHeight: 0.72, targetTolerance: 0.03, hazards: ["weights", "swingingWeight", "thermalBleed"] },
    { title: "HIGH BELFRY", requiredSteps: 8, tubeCount: 3, weightCount: 3, pendulumFrequency: 3.6, heatRate: 1.05, pressureSensitivity: 1.45, thinAir: 1.45, targetHeight: 0.72, targetTolerance: 0.022, hazards: ["weights", "drafts"] },
    { title: "GRANDMASTER SHAFT", requiredSteps: 10, tubeCount: 3, weightCount: 4, pendulumFrequency: 2.8, heatRate: 0.9, pressureSensitivity: 1.5, thinAir: 1.28, targetHeight: 0.7, targetTolerance: 0.02, hazards: ["weights", "cascade", "gears"] }
  ];
  let currentLevel = 1;
  let selectedLevel = 1;
  let level = levels[0];
  const tubes = [];
  const weights = [];
  const dustPuffs = new ParticlePool();
  const bubbles = new ParticlePool();
  const steamParticles = new ParticlePool();
  const glassShards = new ParticlePool();
  const sparks = new ParticlePool();
  const popups = new ParticlePool();
  let state = State.MENU;
  let pressure = 0;
  let elapsed = 0;
  let previousFrame = 0;
  let elevationStep = 0;
  let nextNodeIndex = 0;
  let pendulumAngle = 0;
  let pendulumFrequency = 2.4;
  let pendulumPhase = 0;
  let pendulumCentered = true;
  let valveFlash = 0;
  let valveJammed = false;
  let tickTimer = 0;
  let tickIndex = 0;
  let overheatShown = false;
  let levelTransition = 0;
  let carriageBounce = 0;
  let draftClock = 0;
  let gustActive = false;
  let shielding = false;
  let cascadeClock = 0;
  let cascadeActive = false;
  let precisionStreak = 0;
  let bestPrecisionStreak = 0;
  let totalAccurateReadings = 0;
  let precisionMultiplier = 1;
  let runStartedAt = 0;
  let totalStepsCaptured = 0;

  function configureLevel(levelNumber) {
    currentLevel = Math.max(1, Math.min(levels.length, levelNumber));
    level = levels[currentLevel - 1];
    pendulumFrequency = level.pendulumFrequency;
    pendulumPhase = 0;
    tubes.length = 0;
    valveJammed = false;
    draftClock = 0;
    gustActive = false;
    shielding = false;
    cascadeClock = 0;
    cascadeActive = false;
    for (let i = 0; i < level.tubeCount; i += 1) {
      const staggered = level.tubeCount === 3;
      const columns = staggered
        ? [
          { x: 300, top: 210, bottom: 432, width: 38 },
          { x: 381, top: 180, bottom: 288, width: 38 },
          { x: 462, top: 210, bottom: 432, width: 38 }
        ]
        : [
          { x: 326, top: 198, bottom: 432, width: 45 },
          { x: 432, top: 198, bottom: 432, width: 45 }
        ];
      const column = columns[i];
      const thinAir = level.thinAir || 1;
      const flowRates = (staggered ? [0.86, 0.62, 1.12] : [1, 1]).map((rate) => rate * thinAir);
      const heatResponses = staggered ? [0.92, 0.72, 1.14] : [1, 1];
      const coolingRates = staggered ? [0.22, 0.13, 0.32] : [0.3, 0.3];
      tubes.push(new BarometricTube({
        name: String.fromCharCode(65 + i),
        x: column.x,
        top: column.top,
        bottom: column.bottom,
        width: column.width,
        flowRate: flowRates[i],
        heatResponse: heatResponses[i],
        coolingRate: coolingRates[i],
        viscosity: staggered ? ["SLOW", "THICK", "QUICK"][i] : "",
        target: level.targetHeight,
        level: 0.04,
        heat: 0,
        held: false,
        soundTimer: 0
      }));
    }
    weights.length = 0;
    const weightPositions = level.weightCount === 4 ? [250, 550, 300, 500] : [260, 540, 230];
    const weightPeriods = [5.1, 6.3, 7.4, 8.2];
    const warningOffsets = [0, 1.65, 3.1, 4.7];
    for (let i = 0; i < level.weightCount; i += 1) {
      const period = weightPeriods[i];
      weights.push(new CuckooWeight({
        x: weightPositions[i],
        baseX: weightPositions[i],
        jamsValve: level.hazards.includes("valveJamming") && i === 1,
        swinging: level.hazards.includes("swingingWeight") && i === 0,
        baseY: 83,
        y: 83,
        maxDrop: 350,
        period,
        offset: warningOffsets[i],
        clock: (period - 0.8 - warningOffsets[i] + period) % period,
        warning: false,
        fallDuration: 0.58,
        holdDuration: 0.62,
        retractDuration: 0.82,
        dropping: false
      }));
    }
  }

  function drawMenu() {
    const backdrop = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    backdrop.addColorStop(0, "#49301f");
    backdrop.addColorStop(1, "#17100d");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "rgba(12, 8, 7, .45)";
    ctx.beginPath();
    ctx.arc(400, 294, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#92683b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(400, 294, 116, 0, Math.PI * 2);
    ctx.stroke();
    for (let gear = 0; gear < 12; gear += 1) {
      const angle = gear / 12 * Math.PI * 2 + elapsed * 0.18;
      ctx.fillStyle = "#c29a5a";
      ctx.beginPath();
      ctx.arc(400 + Math.cos(angle) * 107, 294 + Math.sin(angle) * 107, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const menuBobX = 400 + Math.sin(elapsed * 1.5) * 53;
    const menuBobY = 294 + Math.cos(elapsed * 1.5) * 53;
    ctx.strokeStyle = "#d0ad6c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(400, 241);
    ctx.lineTo(menuBobX, menuBobY);
    ctx.stroke();
    ctx.fillStyle = "#e1b45d";
    ctx.beginPath();
    ctx.arc(menuBobX, menuBobY, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f3d9aa";
    ctx.textAlign = "center";
    ctx.font = "bold 34px Georgia";
    ctx.fillText("THE CUCKOO HYPSOMETER", WIDTH / 2, 89);
    ctx.fillStyle = "#d4b782";
    ctx.font = "16px Georgia";
    ctx.fillText("A clockmaker's elevation puzzle", WIDTH / 2, 119);
    ctx.fillStyle = "#f3d9aa";
    ctx.font = "14px Georgia";
    ctx.fillText("CHOOSE YOUR ASCENT", WIDTH / 2, 438);
    const selectorX = 213;
    for (let i = 0; i < levels.length; i += 1) {
      const x = selectorX + i * 75;
      ctx.fillStyle = selectedLevel === i + 1 ? "#a97639" : "rgba(28, 19, 14, .9)";
      ctx.fillRect(x, 451, 66, 42);
      ctx.strokeStyle = selectedLevel === i + 1 ? "#ffe09a" : "#755434";
      ctx.lineWidth = selectedLevel === i + 1 ? 2 : 1;
      ctx.strokeRect(x, 451, 66, 42);
      ctx.fillStyle = "#f3dfb9";
      ctx.font = "bold 13px Georgia";
      ctx.fillText(String(i + 1), x + 33, 477);
    }
    ctx.fillStyle = "#e8c987";
    ctx.font = "12px Georgia";
    ctx.fillText(levels[selectedLevel - 1].title, WIDTH / 2, 511);
    ctx.fillStyle = "#c28f50";
    ctx.fillRect(316, 526, 168, 36);
    ctx.strokeStyle = "#f0d7a8";
    ctx.strokeRect(316, 526, 168, 36);
    ctx.fillStyle = "#20150f";
    ctx.font = "bold 16px Georgia";
    ctx.fillText("BEGIN ASCENT", WIDTH / 2, 550);
    ctx.fillStyle = "#d4b782";
    ctx.font = "12px Georgia";
    ctx.fillText("Press 1–5 to select · ENTER to begin · Click a level or BEGIN ASCENT", WIDTH / 2, 583);
  }

  function drawVictoryScreen() {
    ctx.fillStyle = "rgba(14, 11, 12, .88)";
    ctx.fillRect(80, 90, 640, 420);
    ctx.strokeStyle = "#e3c27b";
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 90, 640, 420);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff0bc";
    ctx.font = "bold 38px Georgia";
    ctx.fillText("GRANDMASTER ASCENT", 400, 166);
    ctx.fillStyle = "#e7d5b5";
    ctx.font = "18px Georgia";
    ctx.fillText("The five clocks sing in perfect time.", 400, 206);
    const totalTime = Math.max(0, elapsed - runStartedAt);
    const minutes = Math.floor(totalTime / 60);
    const seconds = Math.floor(totalTime % 60);
    const accuracy = totalStepsCaptured ? totalAccurateReadings / totalStepsCaptured : 0;
    const rating = accuracy >= 0.8 ? "S" : accuracy >= 0.6 ? "A" : accuracy >= 0.4 ? "B" : "C";
    ctx.fillStyle = "#f2d69a";
    ctx.font = "bold 23px Georgia";
    ctx.fillText(`TIME  ${minutes}:${String(seconds).padStart(2, "0")}`, 400, 286);
    ctx.fillText(`PRECISION RATING  ${rating}`, 400, 326);
    ctx.fillStyle = "#cdb78c";
    ctx.font = "15px Georgia";
    ctx.fillText(`${totalStepsCaptured} readings · ${totalAccurateReadings} dead-center · best streak ${bestPrecisionStreak}`, 400, 368);
    for (let star = 0; star < 12; star += 1) {
      const angle = star / 12 * Math.PI * 2 + elapsed * 0.3;
      const radius = 175 + Math.sin(elapsed * 2 + star) * 10;
      ctx.fillStyle = "#ffda79";
      ctx.beginPath();
      ctx.arc(400 + Math.cos(angle) * radius, 300 + Math.sin(angle) * radius, 2 + star % 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f0d7a8";
    ctx.font = "14px Georgia";
    ctx.fillText("Press ENTER or click to return to the level selector", 400, 452);
  }

  function drawAttic() {
    const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    const belfry = currentLevel === 4;
    const grandmaster = currentLevel === 5;
    wall.addColorStop(0, grandmaster ? "#352b37" : belfry ? "#627895" : currentLevel === 2 ? "#46415a" : "#65432b");
    wall.addColorStop(0.52, grandmaster ? "#211b27" : belfry ? "#34465d" : currentLevel === 2 ? "#302b43" : "#3d281c");
    wall.addColorStop(1, grandmaster ? "#100e16" : belfry ? "#172131" : currentLevel === 2 ? "#171522" : "#211610");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "#291a13";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(130, 0);
    ctx.lineTo(400, 180);
    ctx.lineTo(670, 0);
    ctx.lineTo(WIDTH, 0);
    ctx.lineTo(WIDTH, 62);
    ctx.lineTo(400, 226);
    ctx.lineTo(0, 62);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = belfry ? "#98a8b7" : currentLevel === 2 ? "#71647d" : "#90653d";
    ctx.lineWidth = 13;
    for (let x = -120; x <= 920; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(400 + (x - 400) * 0.62, 226);
      ctx.stroke();
    }

    for (let i = 0; i < 7; i += 1) {
      const x = 180 + i * 75;
      const light = ctx.createLinearGradient(x, 145, x + 85, 480);
      light.addColorStop(0, belfry ? "rgba(190, 217, 255, .16)" : currentLevel === 2 ? "rgba(183, 166, 255, 0.12)" : "rgba(255, 211, 135, 0.12)");
      light.addColorStop(1, belfry ? "rgba(190, 217, 255, 0)" : currentLevel === 2 ? "rgba(183, 166, 255, 0)" : "rgba(255, 211, 135, 0)");
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(x, 136);
      ctx.lineTo(x + 54, 136);
      ctx.lineTo(x + 137, 480);
      ctx.lineTo(x - 100, 480);
      ctx.closePath();
      ctx.fill();
    }

    drawGears();

    if (currentLevel === 2) {
      ctx.fillStyle = "rgba(16, 15, 29, .72)";
      [204, 596].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x - 34, 296);
        ctx.lineTo(x - 34, 185);
        ctx.quadraticCurveTo(x, 130, x + 34, 185);
        ctx.lineTo(x + 34, 296);
        ctx.closePath();
        ctx.fill();
        const dusk = ctx.createLinearGradient(0, 154, 0, 294);
        dusk.addColorStop(0, "rgba(168, 155, 221, .65)");
        dusk.addColorStop(1, "rgba(92, 83, 136, .08)");
        ctx.fillStyle = dusk;
        ctx.fillRect(x - 27, 180, 54, 111);
        ctx.fillStyle = "rgba(15, 14, 27, .7)";
      });
      ctx.strokeStyle = "rgba(197, 187, 225, .35)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(196, 0);
      ctx.lineTo(196, 522);
      ctx.moveTo(604, 0);
      ctx.lineTo(604, 522);
      ctx.stroke();
    }
    if (belfry) {
      ctx.fillStyle = "rgba(185, 216, 248, .09)";
      [215, 585].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x - 45, 332);
        ctx.lineTo(x - 45, 190);
        ctx.quadraticCurveTo(x, 118, x + 45, 190);
        ctx.lineTo(x + 45, 332);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = "#d4e5f4";
      ctx.font = "10px Georgia";
      ctx.textAlign = "left";
      ctx.fillText("HIGH BELFRY · THIN AIR", 27, 38);
    }
    ctx.fillStyle = "#e2cfad";
    ctx.font = "10px Georgia";
    ctx.textAlign = "left";
    ctx.fillText(`PRECISION x${precisionMultiplier.toFixed(2)} · STREAK ${precisionStreak}`, 27, 56);

    function drawGears() {
      if (!level.hazards.includes("gears")) return;
      [
        { x: 208, y: 302, radius: 116, speed: 0.12 },
        { x: 626, y: 278, radius: 154, speed: -0.085 },
        { x: 583, y: 472, radius: 67, speed: 0.2 }
      ].forEach((gear) => CanvasAssets.drawGear(ctx, gear, elapsed));
    }

    ctx.fillStyle = "#21150f";
    ctx.fillRect(70, 166, 112, 356);
    ctx.fillStyle = "#8b623a";
    ctx.fillRect(76, 172, 100, 344);
    ctx.fillStyle = "#332116";
    ctx.fillRect(83, 179, 86, 330);
    ctx.strokeStyle = "#d1ad70";
    ctx.lineWidth = 2;
    for (let marker = 0; marker <= 10; marker += 1) {
      const y = 491 - marker * 29;
      ctx.beginPath();
      ctx.moveTo(91, y);
      ctx.lineTo(marker % 2 === 0 ? 123 : 111, y);
      ctx.stroke();
      if (marker % 2 === 0) {
        ctx.fillStyle = "#ecd7ae";
        ctx.font = "11px Georgia";
        ctx.textAlign = "left";
        ctx.fillText(String(marker * 10), 128, y + 4);
      }
    }
    const markerY = 491 - elevationStep / level.requiredSteps * 290 +
      (carriageBounce > 0 ? Math.sin((0.55 - carriageBounce) * 55) * 5 : 0);
    ctx.fillStyle = "#ffcf70";
    ctx.beginPath();
    ctx.moveTo(88, markerY);
    ctx.lineTo(102, markerY - 7);
    ctx.lineTo(102, markerY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#dfc28e";
    ctx.save();
    ctx.translate(65, 347);
    ctx.rotate(-Math.PI / 2);
    ctx.font = "12px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("ELEVATION · METRES", 0, 0);
    ctx.restore();

    const floor = ctx.createLinearGradient(0, 500, 0, HEIGHT);
    floor.addColorStop(0, "#53351f");
    floor.addColorStop(1, "#1c120d");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 522, WIDTH, 78);
    ctx.strokeStyle = "#795333";
    ctx.lineWidth = 2;
    for (let y = 540; y < 600; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    if (!belfry) {
      ctx.fillStyle = "#edd3a1";
      ctx.font = "12px Georgia";
      ctx.textAlign = "left";
      ctx.fillText(`LEVEL ${currentLevel} · ${elevationStep * 10} M`, 27, 38);
    }
  }

  function drawRig() {
    ctx.save();
    ctx.shadowColor = "#100906";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#28180f";
    ctx.fillRect(274, 168, 252, 324);
    ctx.restore();

    const wood = ctx.createLinearGradient(274, 0, 526, 0);
    wood.addColorStop(0, "#432617");
    wood.addColorStop(0.18, "#9a6332");
    wood.addColorStop(0.5, "#4a2d1b");
    wood.addColorStop(0.82, "#9a6332");
    wood.addColorStop(1, "#382115");
    ctx.fillStyle = wood;
    ctx.fillRect(277, 170, 246, 317);
    ctx.strokeStyle = "#c19250";
    ctx.lineWidth = 3;
    ctx.strokeRect(283, 176, 234, 305);
    ctx.strokeStyle = "rgba(227, 177, 105, .38)";
    ctx.lineWidth = 1;
    ctx.strokeRect(290, 183, 220, 291);

    tubes.forEach((tube) => {
      const top = tube.top;
      const bottom = tube.bottom;
      const tubeWidth = tube.width;
      const liquidHeight = (bottom - top) * tube.level;

      ctx.fillStyle = "#1b1712";
      ctx.fillRect(tube.x - 6, top - 7, tubeWidth + 12, bottom - top + 16);
      ctx.fillStyle = "rgba(182, 219, 211, .13)";
      ctx.fillRect(tube.x, top, tubeWidth, bottom - top);
      ctx.strokeStyle = "#d8c49b";
      ctx.lineWidth = 3;
      ctx.strokeRect(tube.x, top, tubeWidth, bottom - top);
      ctx.strokeStyle = "rgba(255,255,255,.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tube.x + 7, top + 4);
      ctx.lineTo(tube.x + 7, bottom - 4);
      ctx.stroke();

      const targetY = bottom - (bottom - top) * tube.target;
      ctx.fillStyle = "rgba(95, 220, 154, .18)";
      ctx.fillRect(tube.x - 2, targetY - 5, tubeWidth + 4, 10);
      ctx.strokeStyle = "#85d99a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tube.x - 12, targetY);
      ctx.lineTo(tube.x + tubeWidth + 12, targetY);
      ctx.stroke();

      if (liquidHeight > 0) {
        const liquid = ctx.createLinearGradient(0, bottom - liquidHeight, 0, bottom);
        liquid.addColorStop(0, "#ffbd4f");
        liquid.addColorStop(1, "#a74312");
        ctx.fillStyle = liquid;
        ctx.fillRect(tube.x + 3, bottom - liquidHeight, tubeWidth - 6, liquidHeight);
        ctx.fillStyle = "rgba(255, 237, 167, .75)";
        ctx.fillRect(tube.x + 6, bottom - liquidHeight, tubeWidth - 12, 3);
      }

      ctx.fillStyle = "#e9c987";
      ctx.font = "bold 12px Georgia";
      ctx.textAlign = "center";
      ctx.fillText(`NODE ${tube.name}`, tube.x + tubeWidth / 2, top - 10);
      if (tube.viscosity) {
        ctx.fillStyle = "#d1b78a";
        ctx.font = "8px Georgia";
        ctx.fillText(tube.viscosity, tube.x + tubeWidth / 2, top - 1);
      }

      ctx.fillStyle = "#704626";
      ctx.fillRect(tube.x - 10, bottom + 7, tubeWidth + 20, 27);
      ctx.fillStyle = "#b47b3d";
      ctx.fillRect(tube.x - 14, bottom + 29, tubeWidth + 28, 12);
      ctx.strokeStyle = "#e4bd72";
      ctx.lineWidth = 2;
      ctx.strokeRect(tube.x - 14, bottom + 29, tubeWidth + 28, 12);

      ctx.save();
      ctx.shadowColor = tube.held ? "#ff9d35" : "#b94f1e";
      ctx.shadowBlur = tube.held ? 20 : 6;
      ctx.fillStyle = tube.held ? "#ffc05a" : "#a84d24";
      ctx.beginPath();
      tube.burnerY = bottom + 73;
      ctx.ellipse(tube.x + tubeWidth / 2, tube.burnerY, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = "#c5995a";
    ctx.fillRect(310, 161, 180, 11);
    ctx.fillRect(310, 472, 180, 12);
    ctx.fillStyle = "#e2bd78";
    ctx.fillRect(314, 163, 172, 2);
    ctx.fillRect(314, 474, 172, 2);
    ctx.fillStyle = "#402816";
    ctx.font = "11px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("TWIN BAROMETRIC COLUMNS", 400, 461);
    const carriageY = getCarriageY(elevationStep);
    ctx.fillStyle = "rgba(242, 195, 106, .72)";
    ctx.fillRect(269, carriageY - 3, 262, 6);
    ctx.fillStyle = "#ffdf9a";
    ctx.fillRect(272, carriageY - 1, 256, 2);
  }

  function getCarriageY(step) {
    return 432 - step / level.requiredSteps * 234;
  }

  function getBurnerIndex(x, y) {
    return tubes.findIndex((tube) => {
      const burnerY = tube.bottom + 73;
      return x >= tube.x - 10 && x <= tube.x + tube.width + 10 &&
        y >= burnerY - 18 && y <= burnerY + 18;
    });
  }

  function drawWeights() {
    weights.forEach((weight) => {
      if (weight.swinging) return;
      const visualX = weight.x + (weight.warning ? Math.sin(elapsed * 55 + weight.baseX) * 2 : 0);
      const links = Math.max(2, Math.floor((weight.y - weight.baseY) / 13));
      ctx.strokeStyle = "#554a3b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(weight.baseX, weight.baseY);
      ctx.lineTo(visualX, weight.y - 12);
      ctx.stroke();
      for (let link = 0; link < links; link += 1) {
        const linkY = weight.baseY + link * 13;
        const progress = (linkY - weight.baseY) / Math.max(1, weight.y - weight.baseY);
        const linkX = weight.baseX + (visualX - weight.baseX) * progress;
        ctx.strokeStyle = "#b29a6d";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(linkX, linkY, 3, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (weight.warning) {
        ctx.save();
        ctx.shadowColor = "#ffd76b";
        ctx.shadowBlur = 14;
        ctx.strokeStyle = "#ffe08b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(visualX, weight.y - 5, 23 + Math.sin(elapsed * 13) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      CanvasAssets.drawPinecone(ctx, visualX, weight.y, "#302e2a");
      ctx.fillStyle = "#c5a666";
      ctx.beginPath();
      ctx.arc(visualX, weight.y - 11, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawThermalBleed() {
    if (!level.hazards.includes("thermalBleed") || tubes.length < 3 || tubes[1].heat <= 0.55) return;
    const intensity = Math.min(1, (tubes[1].heat - 0.55) / 0.45);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 123, 48, ${intensity * 0.72})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = "#ff7d31";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(398, 258);
    ctx.quadraticCurveTo(356, 227, 324, 246);
    ctx.moveTo(402, 258);
    ctx.quadraticCurveTo(444, 227, 476, 246);
    ctx.stroke();
    ctx.restore();
  }

  function drawSwingingWeight() {
    const weight = weights.find((entity) => entity.swinging);
    if (!weight) return;
    const anchorX = 400;
    const anchorY = 80;
    ctx.strokeStyle = "#b29a6d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.lineTo(weight.x, weight.y - 12);
    ctx.stroke();
    const links = 18;
    for (let i = 1; i < links; i += 1) {
      const progress = i / links;
      ctx.strokeStyle = "#c0aa7a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(anchorX + (weight.x - anchorX) * progress, anchorY + (weight.y - 12 - anchorY) * progress, 3, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    CanvasAssets.drawPinecone(ctx, weight.x, weight.y, "#35312b");
  }

  function drawBelfryDoors() {
    if (!level.hazards.includes("drafts")) return;
    [205, 595].forEach((x, index) => {
      ctx.fillStyle = "#201a23";
      ctx.fillRect(x - 24, 208, 48, 62);
      ctx.strokeStyle = "#bba77e";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 24, 208, 48, 62);
      ctx.save();
      ctx.translate(x, 210);
      ctx.rotate((index === 0 ? -1 : 1) * (gustActive ? 0.95 : 0));
      ctx.fillStyle = gustActive ? "#7f92a8" : "#4c4054";
      ctx.fillRect(-21, 0, 42, 58);
      ctx.strokeStyle = "#d1c099";
      ctx.strokeRect(-21, 0, 42, 58);
      ctx.restore();
    });
    if (gustActive) {
      ctx.strokeStyle = "rgba(206, 230, 250, .55)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const y = 250 + i * 36;
        ctx.beginPath();
        ctx.moveTo(580, y);
        ctx.quadraticCurveTo(420, y - 25, 260, y + 7);
        ctx.stroke();
      }
    }
    if (shielding) {
      ctx.strokeStyle = "rgba(129, 210, 235, .8)";
      ctx.lineWidth = 3;
      ctx.strokeRect(283, 183, 234, 299);
      ctx.fillStyle = "#a8e7f2";
      ctx.font = "10px Georgia";
      ctx.textAlign = "center";
      ctx.fillText("SHIELDED", 400, 193);
    }
  }

  function drawDust() {
    dustPuffs.forEach((puff) => {
      ctx.fillStyle = `rgba(191, 157, 111, ${Math.max(0, puff.life / puff.maxLife) * 0.55})`;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.radius, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function spawnWeightDust(weight) {
    for (let puff = 0; puff < 8; puff += 1) {
      dustPuffs.push({
        x: weight.baseX + (Math.random() - 0.5) * 34,
        y: weight.baseY - 5,
        vx: (Math.random() - 0.5) * 28,
        vy: Math.random() * 18,
        radius: 2 + Math.random() * 4,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9
      });
    }
  }

  function drawGauge() {
    const x = currentLevel >= 3 ? 200 : 400;
    const y = 321;
    const radius = 30;
    ctx.fillStyle = "#26180f";
    ctx.beginPath();
    ctx.arc(x, y, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d1a85f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 33, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#e5d6b7";
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.fill();

    const start = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    ctx.lineWidth = 5;
    ctx.lineCap = "butt";
    ctx.strokeStyle = "#6bba77";
    ctx.beginPath();
    ctx.arc(x, y, radius, start, start + sweep * 0.58);
    ctx.stroke();
    ctx.strokeStyle = "#d7a747";
    ctx.beginPath();
    ctx.arc(x, y, radius, start + sweep * 0.58, start + sweep * 0.88);
    ctx.stroke();
    ctx.strokeStyle = "#c54532";
    ctx.beginPath();
    ctx.arc(x, y, radius, start + sweep * 0.88, start + sweep);
    ctx.stroke();

    for (let mark = 0; mark <= 10; mark += 1) {
      const angle = start + sweep * mark / 10;
      ctx.strokeStyle = mark === 10 ? "#982a22" : "#4d3822";
      ctx.lineWidth = mark === 10 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * 20, y + Math.sin(angle) * 20);
      ctx.lineTo(x + Math.cos(angle) * 25, y + Math.sin(angle) * 25);
      ctx.stroke();
    }

    const needle = start + sweep * Math.max(0, Math.min(1, pressure / 100));
    ctx.strokeStyle = "#87352a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(needle) * 20, y + Math.sin(needle) * 20);
    ctx.stroke();
    ctx.fillStyle = "#603923";
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#422d20";
    ctx.font = "bold 8px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.round(pressure)}%`, x, y + 13);
    ctx.fillStyle = "#d8bc86";
    ctx.font = "9px Georgia";
    ctx.fillText("PRESSURE", x, y + 46);
  }

  function drawReliefValve() {
    ctx.fillStyle = "#5b3b20";
    ctx.fillRect(376, 146, 48, 20);
    ctx.strokeStyle = "#d4ad67";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(400, 151);
    ctx.lineTo(400, 132);
    ctx.moveTo(385, 132);
    ctx.lineTo(415, 132);
    ctx.stroke();
    ctx.fillStyle = valveFlash > 0 ? "#fff0c1" : "#c89445";
    ctx.beginPath();
    ctx.arc(400, 132, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ead3a6";
    ctx.font = "9px Georgia";
    ctx.textAlign = "center";
    ctx.fillStyle = valveJammed ? "#ff8b67" : "#ead3a6";
    ctx.fillText(valveJammed ? "VALVE JAMMED" : "R · RELIEF", 400, 122);
  }

  function drawSteam() {
    steamParticles.forEach((particle) => {
      ctx.fillStyle = `rgba(246, 248, 238, ${Math.max(0, particle.life / particle.maxLife) * 0.6})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawSparks() {
    sparks.forEach((spark) => {
      ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      ctx.fillStyle = "#ffcc67";
      ctx.shadowColor = "#ff7d21";
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function drawPopups() {
    popups.forEach((popup) => {
      ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
      ctx.fillStyle = popup.color;
      ctx.textAlign = "center";
      ctx.font = "bold 18px Georgia";
      ctx.shadowColor = "#160c07";
      ctx.shadowBlur = 6;
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function addPopup(text, x, y, color) {
    popups.push({ text, x, y, color, life: 1.15, maxLife: 1.15, drift: -24 });
  }

  function update(delta) {
    valveFlash = Math.max(0, valveFlash - delta);
    levelTransition = Math.max(0, levelTransition - delta);
    carriageBounce = Math.max(0, carriageBounce - delta);
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      popups[i].y += popups[i].drift * delta;
      popups[i].life -= delta;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const spark = sparks[i];
      spark.x += spark.vx * delta;
      spark.y += spark.vy * delta;
      spark.vy += 80 * delta;
      spark.life -= delta;
      if (spark.life <= 0) sparks.splice(i, 1);
    }
    for (let i = steamParticles.length - 1; i >= 0; i -= 1) {
      const particle = steamParticles[i];
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.life -= delta;
      if (particle.life <= 0) steamParticles.splice(i, 1);
    }
    for (let i = dustPuffs.length - 1; i >= 0; i -= 1) {
      const puff = dustPuffs[i];
      puff.x += puff.vx * delta;
      puff.y += puff.vy * delta;
      puff.life -= delta;
      if (puff.life <= 0) dustPuffs.splice(i, 1);
    }
    if (state === State.GAME_OVER) {
      glassShards.forEach((shard) => {
        shard.x += shard.vx * delta;
        shard.y += shard.vy * delta;
        shard.vy += 110 * delta;
        shard.rotation += shard.spin * delta;
      });
      return;
    }
    if (state !== State.PLAYING) return;
    if (level.hazards.includes("drafts")) {
      const previousGust = gustActive;
      draftClock = (draftClock + delta) % 7;
      gustActive = draftClock >= 4.5 && draftClock < 5.8;
      if (gustActive && !shielding) {
        tubes.forEach((tube) => {
          tube.heat = Math.max(0, tube.heat - 1.7 * delta);
          tube.level = Math.max(0.04, tube.level - 0.12 * delta);
        });
      }
      if (previousGust !== gustActive && gustActive) audio.tone(190, 0.45, "sawtooth", 0.035, 90);
    }
    if (level.hazards.includes("cascade")) {
      cascadeClock = (cascadeClock + delta) % 24;
      cascadeActive = cascadeClock >= 17.2 && cascadeClock < 23.5;
    }
    const tempoTarget = currentLevel === 5
      ? (Math.floor(elevationStep / 3) % 2 === 0 ? 1.8 : 4.25)
      : level.pendulumFrequency;
    pendulumFrequency += (tempoTarget - pendulumFrequency) * Math.min(1, delta * 1.5);
    pendulumPhase += pendulumFrequency * delta;
    weights.forEach((weight, weightIndex) => {
      if (weight.swinging) {
        const swingAngle = Math.sin(elapsed * 1.15) * 1.18;
        weight.x = 400 + Math.sin(swingAngle) * 210;
        weight.y = 80 + Math.cos(swingAngle) * 210;
        weight.dropping = false;
        weight.warning = false;
        return;
      }
      const previousClock = weight.clock;
      weight.clock = (weight.clock + delta) % weight.period;
      const cascadeOffset = cascadeClock - (17.2 + weightIndex * 0.62);
      if (level.hazards.includes("cascade") && cascadeOffset >= 0 && cascadeOffset < 4.8) {
        const wasWarning = weight.warning;
        const cascadePhase = cascadeOffset - 0.8;
        if (cascadePhase < 0) {
          weight.warning = true;
          weight.y = weight.baseY;
          weight.x = weight.baseX;
          weight.dropping = false;
        } else if (cascadePhase < weight.fallDuration) {
          if (wasWarning) spawnWeightDust(weight);
          weight.warning = false;
          weight.y = weight.baseY + weight.maxDrop * (cascadePhase / weight.fallDuration);
          weight.dropping = true;
          weight.x = weight.baseX;
        } else if (cascadePhase < weight.fallDuration + weight.holdDuration) {
          weight.warning = false;
          weight.y = weight.baseY + weight.maxDrop;
          weight.dropping = true;
          weight.x = weight.baseX;
        } else if (cascadePhase < weight.fallDuration + weight.holdDuration + weight.retractDuration) {
          const retractTime = cascadePhase - weight.fallDuration - weight.holdDuration;
          weight.warning = false;
          weight.y = weight.baseY + weight.maxDrop * (1 - retractTime / weight.retractDuration);
          weight.dropping = false;
          weight.x = weight.baseX;
        } else {
          weight.warning = false;
          weight.y = weight.baseY;
          weight.x = weight.baseX;
          weight.dropping = false;
        }
        return;
      }
      weight.warning = weight.clock >= weight.period - 0.8;
      if (previousClock > weight.period - 0.8 && weight.clock < delta) {
        spawnWeightDust(weight);
      }
      if (weight.warning) {
        weight.y = weight.baseY;
        weight.x = weight.baseX;
        weight.dropping = false;
      } else if (weight.clock < weight.fallDuration) {
        weight.y = weight.baseY + weight.maxDrop * (weight.clock / weight.fallDuration);
        weight.dropping = true;
        const swing = weight.jamsValve
          ? Math.min(1, weight.clock / (weight.fallDuration * 0.72))
          : 0;
        weight.x = weight.baseX + (400 - weight.baseX) * swing;
      } else if (weight.clock < weight.fallDuration + weight.holdDuration) {
        weight.y = weight.baseY + weight.maxDrop;
        weight.dropping = true;
        weight.x = weight.jamsValve ? 400 : weight.baseX;
      } else if (weight.clock < weight.fallDuration + weight.holdDuration + weight.retractDuration) {
        const retractTime = weight.clock - weight.fallDuration - weight.holdDuration;
        weight.y = weight.baseY + weight.maxDrop * (1 - retractTime / weight.retractDuration);
        weight.dropping = false;
        weight.x = weight.jamsValve
          ? 400 + (weight.baseX - 400) * (retractTime / weight.retractDuration)
          : weight.baseX;
      } else {
        weight.y = weight.baseY;
        weight.dropping = false;
        weight.x = weight.baseX;
      }
    });
    valveJammed = weights.some((weight) =>
      weight.jamsValve && weight.dropping && weight.y > 120 && Math.abs(weight.x - 400) < 38
    );
    tickTimer += delta;
    if (tickTimer >= 0.62) {
      tickTimer %= 0.62;
      audio.tone(tickIndex++ % 2 === 0 ? 168 : 142, 0.055, "triangle", 0.045, 112);
    }
    const heating = tubes.some((tube) => tube.held);
    tubes.forEach((tube) => {
      tube.heat = Math.max(0, Math.min(1, tube.heat + (tube.held ? level.heatRate * tube.heatResponse : -tube.coolingRate) * delta));
      if (tube.held) {
        tube.soundTimer += delta;
        if (tube.soundTimer >= 0.3) {
          tube.soundTimer = 0;
          audio.tone(210 + tube.heat * 260, 0.12, "sine", 0.028, 160 + tube.heat * 440);
        }
        tube.level = Math.min(1, tube.level + (0.18 + tube.heat * 0.12) * tube.flowRate * delta);
        pressure = Math.min(100, pressure + (6 + tube.heat * 10) * level.pressureSensitivity * delta);
        if (Math.random() < delta * 24) {
          sparks.push({
            x: tube.x + 22 + (Math.random() - 0.5) * 28,
            y: tube.burnerY || tube.bottom + 73,
            vx: (Math.random() - 0.5) * 42,
            vy: -42 - Math.random() * 65,
            radius: 1 + Math.random() * 2,
            life: 0.3 + Math.random() * 0.25,
            maxLife: 0.55
          });
        }
        if (Math.random() < delta * (5 + tube.heat * 12)) {
          bubbles.push({
            x: tube.x + 7 + Math.random() * 31,
            y: tube.bottom - tube.level * (tube.bottom - tube.top),
            radius: 1.5 + Math.random() * 3,
            speed: 20 + Math.random() * 38,
            life: 0.7 + Math.random() * 0.6
          });
        }
      } else {
        tube.soundTimer = 0;
        tube.level = Math.max(0.04, tube.level - 0.012 * tube.coolingRate / 0.3 * delta);
      }
    });
    if (level.hazards.includes("thermalBleed") && tubes.length === 3 && tubes[1].heat > 0.55) {
      const bleed = (tubes[1].heat - 0.55) * 0.3 * delta;
      [tubes[0], tubes[2]].forEach((tube) => {
        tube.heat = Math.min(1, tube.heat + bleed);
        if (tube.heat > 0.35) {
          tube.level = Math.min(1, tube.level + (tube.heat - 0.35) * 0.035 * delta);
        }
      });
    }
    if (!heating) pressure = Math.max(0, pressure - 5 * delta);
    if (pressure < 58) overheatShown = false;
    if (pressure >= 70 && !overheatShown) {
      addPopup("OVERHEAT!", 400, 263, "#ff875b");
      overheatShown = true;
    }

    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = bubbles[i];
      bubble.y -= bubble.speed * delta;
      bubble.life -= delta;
      if (bubble.life <= 0) bubbles.splice(i, 1);
    }
    if (pressure >= 100) triggerGlassBreak();
  }

  function triggerGlassBreak() {
    if (state === State.GAME_OVER) return;
    state = State.GAME_OVER;
    addPopup("OVERHEAT!", 400, 263, "#ff875b");
    tubes.forEach((tube) => {
      tube.held = false;
    });
    for (let i = 0; i < 34; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 165;
      glassShards.push({
        x: 400 + (Math.random() - 0.5) * 112,
        y: 318 + (Math.random() - 0.5) * 220,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 10,
        size: 4 + Math.random() * 12
      });
    }
  }

  function drawGlassShatter() {
    if (state !== State.GAME_OVER) return;
    ctx.strokeStyle = "rgba(224, 245, 239, .9)";
    ctx.lineWidth = 1.5;
    for (let ray = 0; ray < 12; ray += 1) {
      const angle = Math.PI * 2 * ray / 12;
      const x = 400 + Math.cos(angle) * 115;
      const y = 316 + Math.sin(angle) * 113;
      ctx.beginPath();
      ctx.moveTo(400, 316);
      ctx.lineTo(x, y);
      ctx.lineTo(x + Math.cos(angle + 0.55) * 16, y + Math.sin(angle + 0.55) * 16);
      ctx.stroke();
    }
    glassShards.forEach((shard) => {
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(shard.rotation);
      ctx.fillStyle = "rgba(183, 223, 215, .72)";
      ctx.strokeStyle = "rgba(239, 249, 239, .8)";
      ctx.beginPath();
      ctx.moveTo(-shard.size / 2, -shard.size / 2);
      ctx.lineTo(shard.size / 2, -shard.size / 3);
      ctx.lineTo(0, shard.size / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawBubbles() {
    bubbles.forEach((bubble) => {
      ctx.strokeStyle = `rgba(255, 230, 160, ${Math.min(1, bubble.life)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawHUD() {
    ctx.fillStyle = "rgba(25, 16, 11, .83)";
    ctx.fillRect(566, 18, 210, 75);
    ctx.strokeStyle = "#b68b53";
    ctx.lineWidth = 1;
    ctx.strokeRect(566, 18, 210, 75);
    ctx.fillStyle = "#f0d7a8";
    ctx.textAlign = "left";
    ctx.font = "bold 13px Georgia";
    ctx.fillText(`LEVEL ${currentLevel} · ${level.title}`, 580, 40);
    ctx.font = "12px Georgia";
    ctx.fillText(`ELEVATION ${elevationStep} / ${level.requiredSteps} · NODE ${tubes[nextNodeIndex].name}`, 580, 61);
    ctx.fillStyle = "#54391f";
    ctx.fillRect(580, 72, 179, 8);
    ctx.fillStyle = "#e0b664";
    ctx.fillRect(580, 72, 179 * elevationStep / level.requiredSteps, 8);
    if (level.hazards.includes("drafts")) {
      const untilGust = draftClock < 4.5 ? 4.5 - draftClock : 7 - draftClock + 4.5;
      ctx.fillStyle = gustActive ? "#bde6f2" : "#c8bddb";
      ctx.font = "9px Georgia";
      ctx.fillText(gustActive ? "DRAFT! · SHIFT TO SHIELD" : `DRAFT IN ${untilGust.toFixed(1)}s · HOLD SHIFT`, 580, 89);
    } else if (level.hazards.includes("cascade")) {
      const untilCascade = cascadeClock < 17.2 ? 17.2 - cascadeClock : 24 - cascadeClock + 17.2;
      ctx.fillStyle = cascadeActive ? "#ffb08a" : "#e9c987";
      ctx.font = "9px Georgia";
      ctx.fillText(cascadeActive ? "WEIGHT CASCADE!" : `CASCADE IN ${untilCascade.toFixed(1)}s`, 580, 89);
    } else if (currentLevel === 5) {
      ctx.fillStyle = "#e9c987";
      ctx.font = "9px Georgia";
      ctx.fillText(`TEMPO · ${Math.floor(elevationStep / 3) % 2 === 0 ? "SLOW" : "FAST"}`, 580, 89);
    }

    ctx.fillStyle = "rgba(25, 16, 11, .84)";
    ctx.fillRect(177, 553, 446, 34);
    ctx.strokeStyle = "#805c35";
    ctx.strokeRect(177, 553, 446, 34);
    ctx.fillStyle = "#f0d7a8";
    ctx.textAlign = "center";
    ctx.font = "12px Georgia";
    ctx.fillText(`HOLD 1-${tubes.length} TO HEAT   ·   SPACE OR CLICK TO CHIME   ·   R TO VENT`, 400, 575);

    if (state === State.LEVEL_COMPLETE || state === State.GAME_OVER) {
      ctx.fillStyle = "rgba(17, 11, 8, .78)";
      ctx.fillRect(205, 211, 390, 168);
      ctx.strokeStyle = state === State.LEVEL_COMPLETE ? "#e4c581" : "#c85b47";
      ctx.lineWidth = 2;
      ctx.strokeRect(205, 211, 390, 168);
      ctx.textAlign = "center";
      ctx.fillStyle = state === State.LEVEL_COMPLETE ? "#f5dfa9" : "#ffd0bd";
      ctx.font = "bold 27px Georgia";
      ctx.fillText(state === State.LEVEL_COMPLETE ? "SURVEY COMPLETE" : "PRESSURE CRITICAL", 400, 258);
      ctx.fillStyle = "#e5d5ba";
      ctx.font = "15px Georgia";
      ctx.fillText(
        state === State.LEVEL_COMPLETE
          ? `${level.requiredSteps} elevation steps secured across ${level.tubeCount} nodes.`
          : "The glass columns have shattered.",
        400,
        293
      );
      ctx.font = "13px Georgia";
      ctx.fillText(state === State.LEVEL_COMPLETE && currentLevel < levels.length
        ? "Press ENTER or click to ascend"
        : "Press ENTER or click to try again", 400, 337);
    }
  }

  function drawPendulum() {
    pendulumAngle = Math.sin(pendulumPhase) * 0.62;
    pendulumCentered = Math.abs(pendulumAngle) < 0.12;

    ctx.fillStyle = "#392516";
    ctx.fillRect(369, 484, 62, 33);
    ctx.strokeStyle = pendulumCentered ? "#a5e6a3" : "#b98a4e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(400, 510, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pendulumCentered ? "rgba(110, 231, 145, .22)" : "rgba(220, 178, 103, .12)";
    ctx.beginPath();
    ctx.arc(400, 510, 12, 0, Math.PI * 2);
    ctx.fill();

    const bobX = 400 + Math.sin(pendulumAngle) * 38;
    const bobY = 474 + Math.cos(pendulumAngle) * 38;
    ctx.strokeStyle = "#d6b36f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(400, 474);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();
    const brass = ctx.createRadialGradient(bobX - 3, bobY - 4, 1, bobX, bobY, 10);
    brass.addColorStop(0, "#fff0b5");
    brass.addColorStop(0.45, "#d29a42");
    brass.addColorStop(1, "#70431b");
    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.arc(bobX, bobY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pendulumCentered ? "#a5e6a3" : "#d3b075";
    ctx.font = "10px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(pendulumCentered ? "CHIME READY" : "WAIT FOR CENTER", 400, 501);
  }

  function handleChime() {
    if (state !== State.PLAYING) return;
    const tube = tubes[nextNodeIndex];
    if (!tube.isCalibrated(level.targetTolerance) || !pendulumCentered) {
      pressure = Math.min(100, pressure + 20 * level.pressureSensitivity);
      precisionStreak = 0;
      precisionMultiplier = 1;
      addPopup("MISTIMED · +20", 400, 273, "#f3bb70");
      if (pressure >= 100) triggerGlassBreak();
      return;
    }

    const nextCarriageY = getCarriageY(elevationStep + 1);
    const carriage = { x: 260, y: nextCarriageY - 5, width: 280, height: 10 };
    const blocked = weights.some((weight) => weight.y > 120 &&
      Collision.intersectsAabb(
        { x: weight.x - 18, y: weight.y - 20, width: 36, height: 40 },
        carriage
      )
    );
    if (blocked) {
      pressure = Math.min(100, pressure + 35 * level.pressureSensitivity);
      carriageBounce = 0.55;
      addPopup("CARRIAGE BLOCKED · +35", 400, nextCarriageY - 12, "#ff986b");
      if (pressure >= 100) triggerGlassBreak();
      return;
    }

    elevationStep = Math.min(level.requiredSteps, elevationStep + 1);
    totalStepsCaptured += 1;
    addPopup("+1 STEP", 400, 270, "#ffe08b");
    if (Math.abs(pendulumAngle) <= 0.04) {
      precisionStreak += 1;
      totalAccurateReadings += 1;
      bestPrecisionStreak = Math.max(bestPrecisionStreak, precisionStreak);
      precisionMultiplier = 1 + Math.floor(precisionStreak / 3) * 0.25;
      if (precisionStreak % 3 === 0) {
        const ventBonus = 12 * precisionMultiplier;
        pressure = Math.max(0, pressure - ventBonus);
        addPopup(`PRECISION x${precisionMultiplier.toFixed(2)} · VENT`, 400, 290, "#a9e3b1");
      }
    } else {
      precisionStreak = 0;
      precisionMultiplier = 1;
    }
    nextNodeIndex = (nextNodeIndex + 1) % tubes.length;
    pressure = Math.max(0, pressure - 8);
    audio.tone(620, 0.28, "sine", 0.12, 880);
    window.setTimeout(() => audio.tone(784, 0.36, "sine", 0.1, 1047), 170);
    tube.level = 0.04;
    tube.heat = 0;
    tube.held = false;
    if (elevationStep === level.requiredSteps) {
      state = currentLevel === levels.length ? State.VICTORY : State.LEVEL_COMPLETE;
    }
  }

  function activateReliefValve() {
    if (state !== State.PLAYING) return;
    if (valveJammed) {
      valveFlash = 0.2;
      addPopup("VALVE JAMMED", 400, 188, "#ff986b");
      return;
    }
    pressure = Math.max(0, pressure - 38);
    tubes.forEach((tube) => {
      tube.heat *= 0.62;
      tube.level = Math.max(0.04, tube.level - 0.035);
      tube.held = false;
    });
    valveFlash = 0.35;
    audio.hiss();
    for (let i = 0; i < 24; i += 1) {
      steamParticles.push({
        x: 400 + (Math.random() - 0.5) * 18,
        y: 145,
        vx: (Math.random() - 0.5) * 34,
        vy: -24 - Math.random() * 48,
        size: 5 + Math.random() * 10,
        life: 0.65 + Math.random() * 0.7,
        maxLife: 1.35
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    if (state !== State.MENU && pressure >= 68) {
      const shake = Math.min(3.2, (pressure - 68) / 32 * 3.2);
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    if (state === State.MENU) {
      drawMenu();
    } else {
      drawAttic();
      drawWeights();
      drawDust();
      drawRig();
      drawThermalBleed();
      drawSwingingWeight();
      drawBelfryDoors();
      drawGauge();
      drawReliefValve();
      drawPendulum();
      drawBubbles();
      drawSteam();
      drawSparks();
      drawGlassShatter();
      drawPopups();
      if (state === State.VICTORY) drawVictoryScreen();
      else drawHUD();
    }
    if (levelTransition > 0) {
      ctx.fillStyle = `rgba(15, 9, 6, ${levelTransition / 0.9 * 0.78})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    ctx.restore();
  }

  function frame(timestamp) {
    const delta = previousFrame ? Math.min((timestamp - previousFrame) / 1000, 0.05) : 0;
    previousFrame = timestamp;
    elapsed += delta;
    update(delta);
    draw(delta);
    requestAnimationFrame(frame);
  }

  function startGame() {
    audio.resume();
    if (state === State.MENU) {
      configureLevel(selectedLevel);
      elevationStep = 0;
      nextNodeIndex = 0;
      pressure = 0;
      precisionStreak = 0;
      bestPrecisionStreak = 0;
      totalAccurateReadings = 0;
      totalStepsCaptured = 0;
      precisionMultiplier = 1;
      overheatShown = false;
      carriageBounce = 0;
      valveFlash = 0;
      levelTransition = 0;
      runStartedAt = elapsed;
      bubbles.clear();
      steamParticles.clear();
      dustPuffs.clear();
      glassShards.clear();
      sparks.clear();
      popups.clear();
      tickTimer = 0;
    }
    state = State.PLAYING;
  }

  function resetGame() {
    state = State.MENU;
    selectedLevel = currentLevel;
    pressure = 0;
    elevationStep = 0;
    nextNodeIndex = 0;
    overheatShown = false;
    precisionStreak = 0;
    bestPrecisionStreak = 0;
    totalAccurateReadings = 0;
    totalStepsCaptured = 0;
    runStartedAt = 0;
    precisionMultiplier = 1;
    pendulumAngle = 0;
    pendulumCentered = true;
    configureLevel(currentLevel);
    bubbles.clear();
    steamParticles.clear();
    dustPuffs.clear();
    glassShards.clear();
    sparks.clear();
    popups.clear();
    tickTimer = 0;
  }

  function advanceLevel() {
    configureLevel(currentLevel + 1);
    selectedLevel = currentLevel;
    elevationStep = 0;
    nextNodeIndex = 0;
    pressure = 0;
    overheatShown = false;
    levelTransition = 0.9;
    state = State.PLAYING;
  }

  function releaseBurners() {
    tubes.forEach((tube) => {
      tube.held = false;
    });
  }

  window.addEventListener("keydown", (event) => {
    if (state === State.MENU && /^Digit[1-5]$/.test(event.code)) {
      selectedLevel = Number(event.code.slice(-1));
    }
    if (event.code === "Enter" && state === State.MENU) {
      startGame();
    } else if (event.code === "Enter" && (state === State.GAME_OVER || state === State.LEVEL_COMPLETE)) {
      if (state === State.LEVEL_COMPLETE && currentLevel < levels.length) {
        advanceLevel();
      } else {
        resetGame();
        startGame();
      }
    } else if (event.code === "Enter" && state === State.VICTORY) {
      state = State.MENU;
      selectedLevel = 1;
    }
    if (/^Digit[1-3]$/.test(event.code) && state === State.PLAYING) {
      const tubeIndex = Number(event.code.slice(-1)) - 1;
      if (tubes[tubeIndex]) tubes[tubeIndex].held = true;
    }
    if (event.code === "Space") {
      event.preventDefault();
      handleChime();
    }
    if (event.code === "KeyR" && !event.repeat) activateReliefValve();
    if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && state === State.PLAYING) shielding = true;
  });
  window.addEventListener("keyup", (event) => {
    if (/^Digit[1-3]$/.test(event.code)) {
      const tube = tubes[Number(event.code.slice(-1)) - 1];
      if (tube) tube.held = false;
    }
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") shielding = false;
  });
  canvas.addEventListener("click", (event) => {
    if (state === State.MENU) {
      const { x, y } = viewport.pointFromEvent(event);
      if (y >= 451 && y <= 493 && x >= 213) {
        const index = Math.floor((x - 213) / 75);
        if (index >= 0 && index < levels.length && x < 213 + levels.length * 75) {
          selectedLevel = index + 1;
          return;
        }
      }
      startGame();
    } else if (state === State.GAME_OVER || state === State.LEVEL_COMPLETE) {
      if (state === State.LEVEL_COMPLETE && currentLevel < levels.length) {
        advanceLevel();
      } else {
        resetGame();
        startGame();
      }
    } else if (state === State.VICTORY) {
      state = State.MENU;
      selectedLevel = 1;
    } else if (state === State.PLAYING) {
      const { x, y } = viewport.pointFromEvent(event);
      if (x > 365 && x < 435 && y > 115 && y < 169) {
        activateReliefValve();
        return;
      }
      if (getBurnerIndex(x, y) === -1) handleChime();
    }
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (state !== State.PLAYING) return;
    const { x, y } = viewport.pointFromEvent(event);
    const tubeIndex = getBurnerIndex(x, y);
    if (tubeIndex >= 0) tubes[tubeIndex].held = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointerup", releaseBurners);
  canvas.addEventListener("pointercancel", releaseBurners);
  window.addEventListener("blur", () => {
    releaseBurners();
    shielding = false;
  });

  configureLevel(currentLevel);
  requestAnimationFrame(frame);
})();
