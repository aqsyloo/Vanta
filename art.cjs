const { createCanvas, loadImage } = require("@napi-rs/canvas");
const tag = process.argv[2] || "v0.1.0-preview.1",
  variant = Number(process.argv[3] || 0) % 3;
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
          ? 450 + Math.sin(x * 0.004 + i * 0.008) * 202 + (i - 47) * 4
          : variant === 1
            ? 150 + Math.cos(x * 0.006 + i * 0.03) * 69 + i * 6
            : 870 - i * 8 - Math.abs(x - 720) * 0.45;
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
  g.drawImage(await loadImage("mark.svg"), 547, 121, 346, 346);
  g.fillStyle="#fafafa";
  g.font="bold 122px Segoe UI";
  g.textAlign="center";
  g.drawImage(await loadImage("wordmark.svg"), 438, 491, 564, 102);
  g.textAlign="left";
  g.font = "24px Segoe UI";
  g.fillStyle = "#bbbbbb";
  g.fillText("VANTA    /    WINDOWS", 64, 71);
  g.textAlign = "right";
  g.fillText(tag, 1376, 71);
  g.textAlign = "center";
  g.fillStyle = "white";
  g.font = "500 33px Segoe UI";
  g.fillText(process.argv[4] || "First public preview", 720, 761);
  g.fillStyle = "#9b9b9b";
  g.font = "22px Segoe UI";
  g.fillText("github.com/aqsyloo/Vanta", 720, 849);
  require("fs").writeFileSync("release.png", canvas.toBuffer("image/png"));
})();


