const { createCanvas, loadImage } = require("@napi-rs/canvas");
const tag = process.argv[2] || "v0.9.0",
  variant = Number(process.argv[3] || 1) % 3;
(async () => {
  let canvas = createCanvas(1440, 900),
    g = canvas.getContext("2d");
  g.fillStyle = "#0d0d0d";
  g.fillRect(0, 0, 1440, 900);
  for (let i = 0; i < 94; i++) {
    g.beginPath();
    for (let x = 0; x <= 1440; x += 3) {
      let y =
        variant === 0
          ? 335 +
            Math.cos(x * 0.005 + i * 0.012) * 95 +
            Math.abs(750 - x) * 0.28 +
            (i - 47) * 7
          : variant === 1
            ? 110 + i * 7.3 + Math.sin(x/112 + i*.027)*35 + Math.cos(x/268-i*.021)*90
            : 810 - i * 7.8 - Math.sin(x/280 + i*.012)*95 - x*.14;
      g.lineTo(x, y);
    }
    g.strokeStyle =
      "rgba(215,215,215," +
      (0.07 + (0.35 * (Math.cos(i * 0.082) + 1)) / 2) +
      ")";
    g.stroke();
  }
  let a = g.createRadialGradient(720, 450, 96, 720, 450, 710);
  a.addColorStop(0, "#0d0d0d");
  a.addColorStop(1, "#0d0d0d00");
  g.fillStyle = a;
  g.fillRect(0, 0, 1440, 900);
  g.drawImage(await loadImage("mark.svg"), 1094, 168, 244, 244);
  let shot = await loadImage("preview.png");
  g.save();
  g.filter = "grayscale(1)";
  g.shadowBlur = 42;
  g.shadowColor = "#000";
  g.beginPath();
  g.roundRect(54, 154, 899, 583, 16);
  g.clip();
  g.drawImage(shot, 54, 154, 899, 583);
  g.restore();
  g.strokeStyle = "#ffffff55";
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = "#fafafa";
  g.font = "bold 122px Segoe UI";
  g.textAlign = "center";
  g.drawImage(await loadImage("wordmark.svg"), 1044, 444, 344, 62);
  g.font = "19px Segoe UI";
  g.fillStyle = "#cecece";
  g.fillText("G   E   N   E   S   I   S", 1216, 558);
  g.textAlign = "left";
  g.font = "24px Segoe UI";
  g.fillStyle = "#bbbbbb";
  g.fillText("VANTA    /    WINDOWS", 64, 71);
  g.textAlign = "right";
  g.fillText(tag, 1376, 71);
  g.textAlign = "center";
  g.fillStyle = "white";
  g.font = "500 33px Segoe UI";
  g.fillText(process.argv[4] || "Tab response     /     Background saves     /     Session recovery", 720, 799);
  g.fillStyle = "#9b9b9b";
  g.font = "22px Segoe UI";
  g.fillText("github.com/aqsyloo/Vanta", 720, 856);
  require("fs").writeFileSync("release.png", canvas.toBuffer("image/png"));
})();
