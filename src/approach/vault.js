/* Files in vault/ are encrypted (AES-GCM, the key comes from the code). Without the code they are only noise, even in the open repository. */
const enc = new TextEncoder(); let key;
export async function unlock(code) {
  const base = await crypto.subtle.importKey("raw", enc.encode(code.trim().toLowerCase()), "PBKDF2", false, ["deriveKey"]);
  key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("lab-approach-2026"), iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
}
export async function load(name, type) {
  const r = await fetch(`./vault/${name}.bin`); if (!r.ok) throw new Error("network"); const b = new Uint8Array(await r.arrayBuffer());
  return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, key, b.subarray(12))], { type }));
}
