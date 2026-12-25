// Handing things over: the phone's share sheet when there is one, otherwise a download or the clipboard.
const touch = () => matchMedia("(pointer: coarse)").matches;
export const canShare = () => typeof navigator.share === "function" && touch();

/** "shared" | "saved" | "cancelled" | "tap" — "tap" means the browser wants a fresh tap before it opens the sheet. */
export async function sendFiles(files) {
  if (canShare() && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return "shared";
    } catch (e) {
      if (e.name === "AbortError") return "cancelled";
      if (e.name === "NotAllowedError") return "tap";
    }
  }
  for (const f of files) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    if (files.length > 1) await new Promise((r) => setTimeout(r, 250));
  }
  return "saved";
}
export async function sendLink(url, title) {
  if (canShare()) {
    try {
      await navigator.share({ url, title });
      return "shared";
    } catch (e) {
      if (e.name === "AbortError") return "cancelled";
    }
  }
  return (await copy(url)) ? "copied" : "failed";
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = Object.assign(document.createElement("textarea"), { value: text });
    t.style.cssText = "position:fixed;opacity:0";
    (document.querySelector("dialog[open]") || document.body).append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}
/** Photos are scaled down before they're kept: a phone picture is far larger than a page needs. */
export async function readPicture(file, max = 1500) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.84);
}
