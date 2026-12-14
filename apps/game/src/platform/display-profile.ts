/** iPadOS can request a desktop site and present itself as a Mac. */
export function displayProfile(ua: string, platform: string, touches: number, coarse: boolean) {
  const appleTouch = /iPhone|iPod|iPad/.test(ua) || (platform === 'MacIntel' && touches > 1);
  return {
    touch: appleTouch || (touches > 0 && (coarse || /Android/.test(ua))),
    // Avoid mapped-at-creation WebGPU uploads on Apple mobile browsers, including web views.
    preferWebGL: appleTouch,
  };
}

/** Recreate the context on a fresh canvas. The URL flag also bounds the retry to one. */
export function fallbackUrl(href: string) {
  const url = new URL(href);
  if (url.searchParams.get('webgl') === '1') return null;
  url.searchParams.set('webgl', '1');
  return url.href;
}
