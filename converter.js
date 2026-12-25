pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const convCanvas = document.createElement("canvas");
const convCtx = convCanvas.getContext("2d");

function canvasToJpgBytes(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error("Failed to encode JPEG image."));
        return;
      }
      const buffer = await blob.arrayBuffer();
      resolve(new Uint8Array(buffer));
    }, "image/jpeg", quality);
  });
}

// 1. Images to PDF
document.getElementById("toPdfBtn").addEventListener("click", async () => {
  const files = Array.from(document.getElementById("toPdfInput").files);
  const result = document.getElementById("toPdfResult");
  if (files.length === 0) {
    result.innerHTML = `<div class="info">Please select at least one image.</div>`;
    return;
  }

  result.innerHTML = `<div class="info">Creating PDF...</div>`;

  try {
    const pdfDoc = await PDFLib.PDFDocument.create();
    const maxWidth = 1920;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      result.innerHTML = `<div class="info">Adding image ${i + 1} of ${files.length}...</div>`;

      const imgUrl = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Could not load ${file.name}`));
        image.src = imgUrl;
      });

      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      convCanvas.width = w;
      convCanvas.height = h;
      convCtx.fillStyle = "#ffffff";
      convCtx.fillRect(0, 0, w, h);
      convCtx.drawImage(img, 0, 0, w, h);

      const jpgBytes = await canvasToJpgBytes(convCanvas, 0.9);
      const embeddedImg = await pdfDoc.embedJpg(jpgBytes);
      const page = pdfDoc.addPage([w, h]);
      page.drawImage(embeddedImg, { x: 0, y: 0, width: w, height: h });

      URL.revokeObjectURL(imgUrl);
    }

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const outUrl = URL.createObjectURL(blob);

    result.innerHTML = `
      <div class="info">PDF created with ${files.length} page(s).</div>
      <a class="btn" href="${outUrl}" download="images-to-pdf.pdf">Download PDF</a>
    `;
  } catch (err) {
    result.innerHTML = `<div class="info">Error: ${err.message}</div>`;
  }
});

// 2. PDF to Images
document.getElementById("toImgBtn").addEventListener("click", async () => {
  const file = document.getElementById("toImgInput").files[0];
  const format = document.getElementById("toImgFormat").value;
  const ext = format === "image/png" ? "png" : "jpg";
  const result = document.getElementById("toImgResult");

  if (!file) {
    result.innerHTML = `<div class="info">Please select a PDF file.</div>`;
    return;
  }

  result.innerHTML = `<div class="info">Converting pages...</div>`;

  try {
    const bytes = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    const fragment = document.createDocumentFragment();

    for (let i = 1; i <= pdf.numPages; i++) {
      result.innerHTML = `<div class="info">Rendering page ${i} of ${pdf.numPages}...</div>`;

      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.35 });

      convCanvas.width = Math.floor(viewport.width);
      convCanvas.height = Math.floor(viewport.height);
      convCtx.fillStyle = "#ffffff";
      convCtx.fillRect(0, 0, convCanvas.width, convCanvas.height);

      await page.render({ canvasContext: convCtx, viewport }).promise;

      const blob = await new Promise((resolve) =>
        convCanvas.toBlob(resolve, format, 0.9)
      );
      const outUrl = URL.createObjectURL(blob);

      const item = document.createElement("div");
      item.className = "info";
      item.innerHTML = `
        <p><strong>Page ${i}</strong></p>
        <img class="preview" src="${outUrl}" alt="Page ${i}">
        <a class="btn" href="${outUrl}" download="page-${i}.${ext}">Download Page ${i}</a>
      `;
      fragment.appendChild(item);
    }

    result.innerHTML = "";
    result.appendChild(fragment);
  } catch (err) {
    result.innerHTML = `<div class="info">Error: ${err.message}</div>`;
  }
});
