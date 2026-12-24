const query = new URLSearchParams(location.search);

/** The device's main input is a finger. */
export const coarse = matchMedia("(pointer: coarse)").matches;

/** Phones and tablets start light; ?full asks for the desktop picture. */
export const compact = coarse && !query.has("full");
export const lite = query.has("lite") || compact;
