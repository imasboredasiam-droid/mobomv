// Phone numbers: keep the digits; a 7-digit Maldives number gets 960 in front.
export const phone = (n: string) => { const d = n.replace(/\D/g, ""); return d.length === 7 ? "960" + d : d; };
