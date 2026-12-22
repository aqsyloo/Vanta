import React, { useEffect, useRef } from "react";
export function Sky({ tone }: { tone: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!;
    function paint() {
      let seed = 123456;
      const random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const W = (c.width = Math.round(c.clientWidth * devicePixelRatio)),
        H = (c.height = Math.round(c.clientHeight * devicePixelRatio));
      if (!W || !H) return;
      g.scale(W / 1500, H / 1000);
      let sky = g.createLinearGradient(0, 0, 0, 920);
      [
        "#0c1027",
        "#24234d",
        "#524884",
        "#a06ea8",
        "#ffac99",
        "#ffe1b4",
      ].forEach((col, i) =>
        sky.addColorStop([0, 0.27, 0.54, 0.73, 0.86, 1][i], col),
      );
      g.fillStyle = sky;
      g.fillRect(0, 0, 1500, 1000);
      function glow(x: number, y: number, r: number, col: string) {
        let a = g.createRadialGradient(x, y, 0, x, y, r);
        a.addColorStop(0, col);
        a.addColorStop(1, col.slice(0, 7) + "00");
        g.fillStyle = a;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      glow(1070, 708, 713, "#ffb08c85");
      glow(337, 410, 590, "#715ad444");
      for (let i = 0; i < 580; i++) {
        let x = random() * 1500,
          y = random() * 690,
          r = random() ** 4 * 1.6 + 0.32;
        g.fillStyle = "rgba(248,246,255," + random() * 0.8 + ")";
        g.fillRect(x, y, r, r);
        if (r > 1.82) glow(x, y, 11, "#edd3ff88");
      }
      g.save();
      g.translate(1203, 190);
      g.scale((H / W) * 1.5, 1);
      glow(0, 0, 146, "#ffe7c344");
      g.fillStyle = "#ffefd7";
      g.beginPath();
      g.arc(0, 0, 45, 0, Math.PI * 2);
      g.fill();
      g.restore();
      for (let i = 0; i < 170; i++) {
        let x = random() * 1500,
          y = 635 + random() * 260;
        g.fillStyle = "#ffddca13";
        g.beginPath();
        g.ellipse(x, y, 18 + random() * 178, random() * 2, -0.024, 0, 7);
        g.fill();
      }
      function layer(points: number[], col: string, tree: number) {
        const heights: number[] = [];
        function range(
          a: number,
          b: number,
          h: number,
          k: number,
          amp: number,
        ) {
          if (b - a <= 1) {
            heights[a] = h;
            return;
          }
          const m = (a + b) >> 1,
            d = (h + k) / 2 + (random() - 0.5) * amp;
          range(a, m, h, d, amp * 0.61);
          range(m, b, d, k, amp * 0.61);
        }
        for (let i = 0; i < 10; i++)
          range(i * 150, i * 150 + 150, points[i], points[i + 1], 65);
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, 1000);
        heights.forEach((v, i) => g.lineTo(i, v));
        g.lineTo(1500, 1000);
        g.fill();
        if (!tree) return;
        for (let x = 0; x < 1500; x += 2 + random() * tree * 0.09) {
          let y = heights[x | 0] + 5,
            h = tree * (0.15 + random() ** 3) * (0.5 + Math.abs(x - 750) / 690);
          g.beginPath();
          g.moveTo(x, y - h);
          for (let s of [1, -1]) {
            for (let j = 1; j <= 10; j++) {
              let v = s === 1 ? j : 11 - j;
              g.lineTo(
                x + s * v * h * (0.009 + random() * 0.007),
                y - h + v * h * 0.102,
              );
              g.lineTo(x + s * v * h * 0.005, y - h + (v - 0.85) * h * 0.102);
            }
            g.lineTo(x, s === 1 ? y : y - h);
          }
          g.fill();
        }
      }
      layer(
        [590, 673, 705, 655, 765, 777, 709, 621, 582, 677, 588],
        "#644b7f",
        0,
      );
      layer(
        [615, 727, 689, 785, 760, 805, 771, 726, 680, 657, 688],
        "#453864",
        0,
      );
      layer(
        [661, 696, 754, 793, 836, 837, 809, 794, 699, 736, 656],
        "#2d2850",
        18,
      );
      layer(
        [695, 785, 808, 828, 870, 887, 841, 815, 802, 723, 705],
        "#201e3d",
        44,
      );
      layer(
        [752, 818, 861, 898, 927, 919, 899, 880, 847, 789, 736],
        "#13162f",
        73,
      );
      layer(
        [788, 846, 911, 941, 982, 1000, 970, 940, 898, 856, 822],
        "#090e20",
        114,
      );
    }
    const ob = new ResizeObserver(paint);
    ob.observe(c);
    return () => ob.disconnect();
  }, []);
  return (
    <canvas
      ref={ref}
      style={{
        filter: ["none", "hue-rotate(-59deg)", "saturate(.22) brightness(.77)"][
          tone
        ],
      }}
    />
  );
}
