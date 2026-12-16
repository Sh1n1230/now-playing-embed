/** Entry of /embed.js. tools/embedScript.ts bundles it into public/embed.js. */
import { startEmbed } from './start.js';

const script = document.currentScript;
if (script instanceof HTMLScriptElement) startEmbed(script);
// currentScript is null in modules and when the file runs from a callback. Without the tag, there are no options and no place to draw
else console.warn('[now-playing-embed] Load embed.js with a classic <script src> tag. type="module" is not supported.');
