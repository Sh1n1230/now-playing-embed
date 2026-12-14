/** Entry of /embed.js. tools/embedScript.ts bundles it into public/embed.js. */
import { startEmbed } from './start.js';

const script = document.currentScript;
if (script instanceof HTMLScriptElement) startEmbed(script);
