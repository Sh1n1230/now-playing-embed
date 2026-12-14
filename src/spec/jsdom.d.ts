/** jsdom は型を同梱していない。spec で使う部分だけを宣言する。 */
declare module 'jsdom' {
  export class JSDOM {
    constructor(html: string, options?: { contentType?: string });
    readonly window: Window;
  }
}
