/** Room codes short enough to say aloud. 0/O, 1/I/L are left out: they look alike. */
const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const codeLength = 5;

export const makeCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint32Array(codeLength)),
    (n) => letters[n % letters.length],
  ).join("");

/** Pages opened before the short codes still use 32 hexadecimal digits. */
export const isCode = (code) =>
  /^[a-f0-9]{32}$/.test(code) ||
  (code.length === codeLength && [...code].every((c) => letters.includes(c)));

/** What somebody typed or pasted, a whole invitation link included. */
export function readCode(text) {
  const code = text.match(/#oda=(\w+)/)?.[1] ?? text.replace(/[\s-]/g, "");
  return code.length === 32 ? code : code.toUpperCase();
}

/** How many can ride in one room. */
export const seats = 4;
export const nameLength = 12;

/** A name as others see it: one short line, or "" for none. */
export const readName = (text) =>
  typeof text === "string"
    ? [...text.replace(/[\p{C}\p{Z}\s]+/gu, " ").trim()]
        .slice(0, nameLength)
        .join("")
        .trim()
    : "";
