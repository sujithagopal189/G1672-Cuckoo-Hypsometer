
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

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (state === State.MENU) {
      drawMenu();
    } else {
      ctx.fillStyle = "#281a13";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = "#f3d9aa";
      ctx.textAlign = "center";
      ctx.font = "24px Georgia";
      ctx.fillText("Level 1", WIDTH / 2, 60);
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
