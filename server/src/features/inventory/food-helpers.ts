export const CAT_EMOJIS: Record<string, string> = {
  Dairy: "🥛",
  Produce: "🥬",
  Meat: "🥩",
  Seafood: "🦐",
  Beverage: "🧃",
  Condiments: "🧂",
  Leftovers: "🍱",
  Bakery: "🍞",
  Snacks: "🍪",
  Other: "📦",
};

export function foodRoute(fridgeId: string, itemId?: string) {
  return (
    "/fridges/" +
    encodeURIComponent(fridgeId) +
    "/food" +
    (itemId ? "/" + encodeURIComponent(itemId) : "")
  );
}

export function addDaysBangkok(days: number): string {
  return new Date(Date.now() + days * 86_400_000 + 7 * 3600_000)
    .toISOString()
    .slice(0, 10);
}

export function readFormString(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function prepareJpeg(file: File): Promise<string> {
  if (file.size > 25_000_000) throw new Error("Photo is too large");
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    URL.revokeObjectURL(url);
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  const scale = Math.min(
    1,
    1440 / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Photo processing unavailable");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
  if (!jpeg || jpeg.length > 2_000_000) throw new Error("Photo is too large");
  return jpeg;
}
