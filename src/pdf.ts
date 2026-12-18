import { getDocument, PDFWorker } from "pdfjs-dist";
import source from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import type { Sheet } from "./precheck";
export async function readPdf(
  data: ArrayBuffer,
  signal: AbortSignal,
): Promise<Sheet[]> {
  signal.throwIfAborted();
  // A file:// page can have an opaque origin, so a blob module worker is not portable there.
  const standalone = location.protocol === "file:";
  const url = standalone
    ? "data:text/javascript;charset=utf-8," + encodeURIComponent(source)
    : URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  let port: Worker | undefined,
    worker: PDFWorker | undefined,
    timer: number | undefined;
  try {
    port = new Worker(url, { type: "module" });
    worker = PDFWorker.create({ port });
    const job = getDocument({
      worker,
      data: new Uint8Array(data),
      isImageDecoderSupported: false,
      useWasm: false,
      disableFontFace: true,
      useWorkerFetch: false,
      verbosity: 0,
    });
    const extract = async () => {
      const doc = await job.promise;
      if (doc.numPages > 60) throw Error("pages");
      const pages: Sheet[] = [];
      let size = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        const page = await doc.getPage(i);
        const view = page.getViewport({ scale: 1 });
        const { items } = await page.getTextContent();
        const sheet: Sheet = {
          body: "",
          top: "",
          bottom: "",
          a4: Math.abs(view.width - 595) < 5 && Math.abs(view.height - 842) < 5,
        };
        for (const item of items)
          if ("str" in item) {
            const [, y] = view.convertToViewportPoint(
              item.transform[4],
              item.transform[5],
            );
            const fraction = y / view.height;
            size += item.str.length + 1;
            if (size > 1000000) throw Error("size");
            sheet.body += item.str + " ";
            if (fraction < 0.088) sheet.top += item.str;
            if (fraction > 0.917) sheet.bottom += item.str + " ";
          }
        pages.push(sheet);
        page.cleanup();
      }
      return pages;
    };
    const stop = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(Error("timeout")), 25000);
      port!.onerror = () => reject(Error("worker"));
      signal.addEventListener("abort", () => reject(Error("abort")), {
        once: true,
      });
    });
    return await Promise.race([extract(), stop]);
  } finally {
    clearTimeout(timer);
    worker?.destroy();
    port?.terminate();
    if (!standalone) URL.revokeObjectURL(url);
  }
}
