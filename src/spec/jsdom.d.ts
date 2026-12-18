/** jsdom ships without types. Declares only what the specs use. */
declare module 'jsdom' {
  export class JSDOM {
    constructor(
      html: string,
      options?: { contentType?: string; url?: string; runScripts?: 'outside-only'; pretendToBeVisual?: boolean },
    );
    readonly window: Window & typeof globalThis;
  }
}
