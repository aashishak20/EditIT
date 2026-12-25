const resizeInput = document.getElementById("resizeInput");
const widthInput = document.getElementById("widthInput");
const heightInput = document.getElementById("heightInput");
const lockRatio = document.getElementById("lockRatio");
const origInfo = document.getElementById("origInfo");
const resizeResult = document.getElementById("resizeResult");

let originalImg = null;
let aspectRatio = 1;

// Load image dimensions when file is chosen
resizeInput.addEventListener("change", () => {
  const file = resizeInput.files[0];
  if (!file) return;

  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    originalImg = img;
    aspectRatio = img.width / img.height;
    widthInput.value = img.width;
    heightInput.value = img.height;
    origInfo.style.display = "block";
    origInfo.textContent = `Original size: ${img.width} x ${img.height} px`;
    URL.revokeObjectURL(url);
  };
  img.src = url;
});

// Auto-update height when width changes (if locked)
widthInput.addEventListener("input", () => {
  if (lockRatio.checked && originalImg && widthInput.value) {
    heightInput.value = Math.round(widthInput.value / aspectRatio);
  }
});

// Auto-update width when height changes (if locked)
heightInput.addEventListener("input", () => {
  if (lockRatio.checked && originalImg && heightInput.value) {
    widthInput.value = Math.round(heightInput.value * aspectRatio);
  }
});

// Resize and download
document.getElementById("resizeBtn").addEventListener("click", () => {
  if (!originalImg) {
    resizeResult.innerHTML = `<div class="info">Please select an image first.</div>`;
    return;
  }

  const w = parseInt(widthInput.value, 10);
  const h = parseInt(heightInput.value, 10);
  if (!w || !h || w < 1 || h < 1) {
    resizeResult.innerHTML = `<div class="info">Enter valid width and height values.</div>`;
    return;
  }

  const format = document.getElementById("resizeFormat").value;
  const ext = format.split("/")[1].replace("jpeg", "jpg");

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (format === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }

  ctx.drawImage(originalImg, 0, 0, w, h);
  const outUrl = canvas.toDataURL(format, 0.92);

  resizeResult.innerHTML = `
    <div class="info">Resized to: ${w} x ${h} px</div>
    <img class="preview" src="${outUrl}" alt="Resized preview">
    <a class="btn" href="${outUrl}" download="resized-${w}x${h}.${ext}">
      Download Resized Image
    </a>
  `;
});
