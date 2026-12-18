const bytes = new TextEncoder();
async function key(password, salt) {
  if (password.length < 12) throw Error("Use at least 12 characters.");
  const material = await crypto.subtle.importKey(
    "raw",
    bytes.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function pack(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(password, salt),
    bytes.encode(JSON.stringify(data)),
  );
  return new Blob(["PIP1", salt, iv, encrypted], {
    type: "application/octet-stream",
  });
}
export async function unpack(file, password) {
  const b = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(b.slice(0, 4)) !== "PIP1")
    throw Error("Choose a Pipto backup.");
  try {
    return JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: b.slice(20, 32) },
          await key(password, b.slice(4, 20)),
          b.slice(32),
        ),
      ),
    );
  } catch {
    throw Error("Incorrect password or damaged backup.");
  }
}
export function download(blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "Pipto-" + Date.now() + ".pipto";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
