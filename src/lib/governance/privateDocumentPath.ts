/** Dev source serving is not an authorization boundary. Block raw private file URLs too. */
export function isPrivateGovernancePath(url: string): boolean {
  let decoded = url;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return true;
    }
  }
  decoded = decoded.replaceAll("\\", "/").replace(/\/{2,}/g, "/");
  return (
    /(?:^|\/)docs\/business-governance(?:\/|\?|$)/.test(decoded) ||
    /(?:^|\/)governance\.server\.[cm]?[jt]s(?:\?|$)/.test(decoded)
  );
}
