// The app's public address. QR codes, addresses shown on the big screen and
// links in emails always use the college's own address, even when a page was
// opened on Lovable's published address, so learners only ever see one:
// screend.online/join. (The app moved here from digitallearningportal.online on
// 7 Dec 2026, when it was renamed SCREEN'D.)
//
// Development and Lovable's editor preview keep their own address, so links
// made while testing stay on the copy being tested.

export const SITE_URL = "https://screend.online";

/** The address part people see, without https:// (e.g. "screend.online"). */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");

/** True on a developer's machine or in Lovable's editor preview. */
export function isTestCopy(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith("lovableproject.com") ||
    hostname.endsWith("lovableproject-dev.com") ||
    /^(id-)?preview--/.test(hostname)
  );
}

/** The origin to put in links and QR codes: the college address, except on a test copy. */
export function publicOrigin(): string {
  if (typeof window === "undefined") return SITE_URL;
  return isTestCopy(window.location.hostname) ? window.location.origin : SITE_URL;
}
