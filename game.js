
(() => {
  "use strict";

  const WIDTH = 800;
  const HEIGHT = 600;
  const State = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    GAME_OVER: "GAME_OVER"
  });

  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  let state = State.MENU;
  let elapsed = 0;
  let previousFrame = 0;
  let elevationStep = 0;

  function drawMenu() {
    ctx.fillStyle = "#281a13";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#f3d9aa";
    ctx.textAlign = "center";
    ctx.font = "bold 38px Georgia";
    ctx.fillText("THE CUCKOO HYPSOMETER", WIDTH / 2, 220);
    ctx.fillStyle = "#d4b782";
    ctx.font = "18px Georgia";
    ctx.fillText("A clockmaker's elevation puzzle", WIDTH / 2, 262);
    ctx.font = "16px Georgia";
    ctx.fillText("Press ENTER or click to begin", WIDTH / 2, 354);
  }

  function drawAttic() {
    const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    wall.addColorStop(0, "#65432b");
    wall.addColorStop(0.52, "#3d281c");
    wall.addColorStop(1, "#211610");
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

    ctx.strokeStyle = "#90653d";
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
      light.addColorStop(0, "rgba(255, 211, 135, 0.12)");
      light.addColorStop(1, "rgba(255, 211, 135, 0)");
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(x, 136);
      ctx.lineTo(x + 54, 136);
      ctx.lineTo(x + 137, 480);
      ctx.lineTo(x - 100, 480);
      ctx.closePath();
      ctx.fill();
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
    ctx.fillStyle = "#edd3a1";
    ctx.font = "12px Georgia";
    ctx.textAlign = "left";
    ctx.fillText(`ATTIC LEVEL · ${elevationStep * 10} M`, 27, 38);
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (state === State.MENU) {
      drawMenu();
    } else {
      drawAttic();
    }
  }

  function frame(timestamp) {
    const delta = previousFrame ? Math.min((timestamp - previousFrame) / 1000, 0.05) : 0;
    previousFrame = timestamp;
    elapsed += delta;
    draw(delta);
    requestAnimationFrame(frame);
  }

  function startGame() {
    state = State.PLAYING;
  }

  window.addEventListener("keydown", (event) => {
    if (event.code === "Enter" && state === State.MENU) {
      startGame();
    }
  });
  canvas.addEventListener("click", () => {
    if (state === State.MENU) {
      startGame();
    }
  });

  requestAnimationFrame(frame);
})();
