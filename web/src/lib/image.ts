// Resizes a photo in the browser to a small JPEG data URL (keeps uploads light on the free plan).
export function resize(file: File, max = 800, limit = 200000): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
      let q = 0.8, d = cv.toDataURL("image/jpeg", q);
      while (d.length > limit && q > 0.3) { q -= 0.1; d = cv.toDataURL("image/jpeg", q); }
      URL.revokeObjectURL(img.src); res(d);
    };
    img.onerror = () => rej(new Error("bad image"));
    img.src = URL.createObjectURL(file);
  });
}
