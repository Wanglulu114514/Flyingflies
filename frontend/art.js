"use strict";

const mosquitoArt = (() => {
  const shape = (definition) => new Path2D(definition);
  const legs = shape("M-19 29 Q-59 38 -81 61 L-123 60 L-132 69 M8 21 Q-30 48 -42 69 L-99 86 L-108 82 M36 10 Q15 42 21 68 L-18 92 L-23 92 M-28 18 Q-58 11 -86 32 L-120 27 L-127 33 M5 6 Q-16 12 -31 33 L-68 41 M34 0 Q57 23 76 50 L124 53 L132 47");
  const wingFar = shape("M-15 17 C-58 24 -131 4 -143 -28 C-159 -64 -123 -63 -91 -45 C-55 -25 -27 -10 -15 17 Z");
  const wingNear = shape("M2 15 C-44 -5 -98 -58 -85 -91 C-74 -126 -19 -100 8 -74 C32 -49 30 -17 2 15 Z");
  const farVeins = shape("M-19 15 Q-70 -7 -135 -37 M-59 -5 Q-87 -23 -102 -41 M-66 -7 Q-105 -13 -132 -19 M-39 8 Q-68 6 -99 5");
  const nearVeins = shape("M4 8 Q-15 -49 -74 -92 M0 -4 Q3 -45 -20 -78 M-17 -35 Q-52 -46 -76 -69 M-11 -25 Q-11 -55 -37 -87 M-22 -35 Q-50 -39 -63 -54");
  const abdomen = shape("M10 -8 C-19 -14 -65 2 -79 27 C-88 43 -64 49 -45 44 C-14 39 8 26 19 8 Z");
  const stripes = shape("M-63 12 Q-47 23 -48 43 M-49 5 Q-31 17 -32 37 M-32 0 Q-14 11 -16 31");
  const thorax = shape("M-6 -13 C12 -25 34 -23 42 -7 C48 7 32 26 11 30 C-5 32 -18 24 -18 10 Q-18 -4 -6 -13 Z");
  const thoraxHair = shape("M-8 -5 Q1 -14 12 -14 M-7 19 Q2 24 10 21 M2 -1 Q7 -6 12 -5 M0 -14 L-5 -26 M10 -18 L9 -27 M20 -18 L22 -25");
  const antennae = shape("M34 -22 Q25 -46 17 -53 Q10 -60 6 -55 M54 -29 Q57 -48 74 -62 Q83 -66 85 -62");
  const head = shape("M24 -12 C25 -31 47 -42 64 -35 C85 -29 93 -9 79 8 C70 18 55 21 41 17 C28 13 20 2 24 -12 Z");
  const nose = shape("M73 1 Q115 -4 150 -32 Q116 -10 85 10 Q74 15 71 8 Z");
  const eyeLeft = shape("M34 -17 Q43 -25 52 -18 Q58 -11 52 1 Q42 9 35 0 Q31 -8 34 -17 Z");
  const eyeRight = shape("M55 -23 Q67 -32 76 -22 Q84 -13 76 -3 Q66 6 57 -2 Q50 -12 55 -23 Z");
  const movement = shape("M-109 -87 Q-130 -101 -149 -91 M-109 -73 Q-129 -84 -141 -76 M11 -115 Q35 -108 45 -87 M22 -126 Q46 -117 56 -96 M-118 78 Q-144 82 -157 62 M-118 90 Q-150 95 -171 67");

  function line(context, path, color, width) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke(path);
  }

  function fill(context, path, color, edge, width = 2.5) {
    context.fillStyle = color;
    context.fill(path);
    if (edge) line(context, path, edge, width);
  }

  function dot(context, x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function wing(context, outline, veins, angle, near) {
    context.save();
    context.rotate(angle);
    const color = context.createLinearGradient(-90, -85, 6, 15);
    color.addColorStop(0, near ? "#f8eedc" : "#d6c2eb");
    color.addColorStop(0.6, near ? "#d9c3ec" : "#b194d5");
    color.addColorStop(1, "#a083ba");
    fill(context, outline, color, "#251b32", 3.5);
    line(context, veins, "#705c8d", 1.5);
    context.restore();
  }

  function draw(context, x, y, size, flap) {
    context.save();
    context.translate(x, y);
    context.scale(size, size);
    context.lineCap = "round";
    context.lineJoin = "round";
    line(context, legs, "#1c1427", 5.8);
    line(context, legs, "#ddbdde", 2.6);
    wing(context, wingFar, farVeins, -0.07 + flap * 0.85, false);
    wing(context, wingNear, nearVeins, flap, true);
    fill(context, abdomen, "#392940", "#22172c", 4);
    context.save();
    context.clip(abdomen);
    line(context, stripes, "#ab85ae", 5);
    context.restore();
    fill(context, thorax, "#674973", "#24182e", 4);
    line(context, thoraxHair, "#cbb0d2", 1.9);
    line(context, antennae, "#211729", 4.8);
    line(context, antennae, "#dbbcdf", 2.2);
    fill(context, nose, "#ab7f9a", "#261a2f", 2.5);
    fill(context, head, "#48354e", "#25192f", 4);
    fill(context, eyeLeft, "#f6a2c9", "#281a30");
    fill(context, eyeRight, "#ffb4d6", "#281a30");
    dot(context, 48, -10, 2.9, "#2f1c33");
    dot(context, 70, -13, 3.3, "#2f1c33");
    dot(context, 63, -19, 1.9, "#ffe2ef");
    dot(context, 29, 2, 2, "#e782ad");
    context.restore();
  }

  function drawSpecimen(canvas) {
    const context = canvas.getContext("2d");
    context.save();
    context.translate(340, 265);
    context.rotate(-0.12);
    context.scale(1.92, 1.92);
    context.lineCap = "round";
    line(context, movement, "#c7a5dbad", 1.4);
    context.beginPath();
    context.moveTo(-143, 104);
    context.bezierCurveTo(-199, 72, -160, 22, -127, 39);
    context.bezierCurveTo(-101, 63, -112, 114, -65, 106);
    context.setLineDash([2, 6]);
    context.lineWidth = 1;
    context.strokeStyle = "#e7ffab85";
    context.stroke();
    context.setLineDash([]);
    draw(context, 0, 0, 1, 0.07);
    context.restore();
  }

  function sprites() {
    return [-0.16, 0.02, 0.17].map((flap) => {
      const canvas = document.createElement("canvas");
      canvas.width = 152;
      canvas.height = 114;
      draw(canvas.getContext("2d"), 73, 58, 0.43, flap);
      return canvas;
    });
  }

  return { drawSpecimen, sprites };
})();
