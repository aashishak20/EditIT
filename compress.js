// Setup PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const sharedCanvas = document.createElement("canvas");
const sharedCtx = sharedCanvas.getContext("2d");

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function canvasToJpgBytes(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error("Failed to encode JPEG page."));
        return;
      }
      const buffer = await blob.arrayBuffer();
      resolve(new Uint8Array(buffer));
    }, "image/jpeg", quality);
  });
}

// Show slider value
const imgQuality = document.getElementById("imgQuality");
const imgQualityVal = document.getElementById("imgQualityVal");
imgQuality.addEventListener("input", () => {
  imgQualityVal.textContent = imgQuality.value;
});

// 1. Compress Image
document.getElementById("compressImgBtn").addEventListener("click", () => {
  const file = document.getElementById("imgInput").files[0];
  const result = document.getElementById("imgResult");
  if (!file) {
    result.innerHTML = `<div class="info">Please select an image first.</div>`;
    return;
  }

  const quality = parseInt(imgQuality.value, 10) / 100;
  const img = new Image();
  const url = URL.createObjectURL(file);

  img.onload = () => {
    const maxWidth = 1920;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetW = Math.round(img.width * scale);
    const targetH = Math.round(img.height * scale);

    sharedCanvas.width = targetW;
    sharedCanvas.height = targetH;
    sharedCtx.clearRect(0, 0, targetW, targetH);

    if (file.type !== "image/jpeg") {
      sharedCtx.fillStyle = "#ffffff";
      sharedCtx.fillRect(0, 0, targetW, targetH);
    }
    sharedCtx.drawImage(img, 0, 0, targetW, targetH);

    sharedCanvas.toBlob(
      (blob) => {
        const outUrl = URL.createObjectURL(blob);
        result.innerHTML = `
          <div class="info">
            Original: ${formatSize(file.size)} | Compressed: ${formatSize(blob.size)} (${targetW}×${targetH})
          </div>
          <img class="preview" src="${outUrl}" alt="Compressed preview">
          <a class="btn" href="${outUrl}" download="compressed-${file.name.replace(/\.[^.]+$/, "")}.jpg">
            Download Compressed Image
          </a>
        `;
        URL.revokeObjectURL(url);
      },
      "image/jpeg",
      quality
    );
  };
  img.src = url;
});

// 2. Compress PDF
document.getElementById("compressPdfBtn").addEventListener("click", async () => {
  const file = document.getElementById("pdfInput").files[0];
  const result = document.getElementById("pdfResult");
  if (!file) {
    result.innerHTML = `<div class="info">Please select a PDF first.</div>`;
    return;
  }

  const quality = parseFloat(document.getElementById("pdfLevel").value);
  const scaleMap = { 0.4: 0.85, 0.6: 1.0, 0.8: 1.25 };
  const scale = scaleMap[quality] ?? 1.0;

  result.innerHTML = `<div class="info">Compressing PDF, please wait...</div>`;

  try {
    const bytes = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    const newPdf = await PDFLib.PDFDocument.create();

    for (let i = 1; i <= pdf.numPages; i++) {
      result.innerHTML = `<div class="info">Compressing page ${i} of ${pdf.numPages}...</div>`;

      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });

      sharedCanvas.width = Math.floor(viewport.width);
      sharedCanvas.height = Math.floor(viewport.height);
      sharedCtx.fillStyle = "#ffffff";
      sharedCtx.fillRect(0, 0, sharedCanvas.width, sharedCanvas.height);

      await page.render({ canvasContext: sharedCtx, viewport }).promise;

      const jpgBytes = await canvasToJpgBytes(sharedCanvas, quality);
      const jpgImage = await newPdf.embedJpg(jpgBytes);
      const newPage = newPdf.addPage([viewport.width, viewport.height]);
      newPage.drawImage(jpgImage, {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height,
      });
    }

    const pdfBytes = await newPdf.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const outUrl = URL.createObjectURL(blob);

    result.innerHTML = `
      <div class="info">
        Original: ${formatSize(file.size)} | Compressed: ${formatSize(blob.size)}
      </div>
      <a class="btn" href="${outUrl}" download="compressed-${file.name}">
        Download Compressed PDF
      </a>
    `;
  } catch (err) {
    result.innerHTML = `<div class="info">Error: ${err.message}</div>`;
  }
});
