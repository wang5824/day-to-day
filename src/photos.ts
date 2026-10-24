import { supabase } from "./api";
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("day-to-day-photos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function localPhoto<T>(
  mode: IDBTransactionMode,
  op: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("photos", mode);
    const r = op(tx.objectStore("photos"));
    tx.oncomplete = () => {
      resolve(r.result);
      database.close();
    };
    tx.onerror = () => {
      reject(tx.error);
      database.close();
    };
  });
}
export async function compressImage(file: File): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("JPG, PNG, WebP 사진을 선택해 주세요.");
  if (file.size > 20 * 1024 * 1024)
    throw Error("원본 사진은 20MB 이하로 선택해 주세요.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/jpeg", 0.82),
  );
  if (!blob || blob.size > 3 * 1024 * 1024)
    throw Error("사진을 압축하지 못했어요. 더 작은 사진을 선택해 주세요.");
  return blob;
}
export async function putPhoto(blob: Blob, path: string) {
  if (supabase) {
    const { error } = await supabase.storage
      .from("journal-photos")
      .upload(path, blob, { contentType: "image/jpeg", upsert: false });
    if (error) throw error;
  } else await localPhoto("readwrite", (s) => s.put(blob, path));
}
export async function photoURL(path: string): Promise<string> {
  if (supabase) {
    const { data, error } = await supabase.storage
      .from("journal-photos")
      .createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
  }
  const b = await localPhoto<Blob>("readonly", (s) => s.get(path));
  if (!b) throw Error("이 브라우저에 저장된 사진을 찾지 못했어요.");
  return URL.createObjectURL(b);
}
export async function removePhoto(path: string) {
  if (supabase) {
    const { error } = await supabase.storage
      .from("journal-photos")
      .remove([path]);
    if (error) throw error;
  } else await localPhoto("readwrite", (s) => s.delete(path));
}
