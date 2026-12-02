/** Fit code points by default to match the protocol schema; use "units" only for UTF-16 limits. */
export function fit(text: string, limit: number, units: "codepoints" | "units" = "codepoints") {
  if (units === "units") {
    if (text.length <= limit) return text;
    const cut = text.slice(0, limit);
    return /[\ud800-\udbff]$/.test(cut) ? cut.slice(0, -1) : cut;
  }
  const points = [...text];
  return points.length <= limit ? text : points.slice(0, limit).join("");
}
