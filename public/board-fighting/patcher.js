// Owned display/boot adapter. Original game scripts are fetched into memory;
// this file contains no original game code or artwork.
import contractTools from './provider-contract.js';
export function patchProviderEntry(source, manifest) {
  const names = contractTools.inspectProviderContract(source);
  let result = source;
  result = result.replace(names.localeBoot.text, `${names.locale}(\`fr\`),${names.localeBoot.next}()`);
  for (const [role, alias] of [['translate','Translate'],['render','Render'],['width','Width'],['wrap','Wrap']]) {
    result = result.replace(`function ${names[role]}(`, `function __poOriginal${alias}(`);
  }
  const capture = names.capture, error = names.bootError;
  result = result.replace(capture.text, capture.text + `globalThis.__PO_ONE_PIEXEL__.captureApp(${capture.instance});`);
  result = result.replace(error.text, `${error.call}().catch(${error.parameter}=>{globalThis.__PO_ONE_PIEXEL__.bootFailed(${error.parameter});`);
  result += `\nfunction ${names.translate}(e,t){return globalThis.__PO_ONE_PIEXEL__.translate(e,t,__poOriginalTranslate)}\n`;
  result += `function ${names.render}(e,t,n,r,i={}){return globalThis.__PO_ONE_PIEXEL__.render(__poOriginalRender,e,t,n,r,i)}\n`;
  result += `function ${names.width}(e,t=1,n=!1){return globalThis.__PO_ONE_PIEXEL__.width(__poOriginalWidth,e,t,n)}\n`;
  result += `function ${names.wrap}(e,t,n){return globalThis.__PO_ONE_PIEXEL__.wrap(__poOriginalWrap,e,t,n)}\n`;
  // A blob module has no hierarchical relative URL. Keep every dependency at
  // its real HTTPS location; importmap redirects only the original main entry.
  result = result.replace(/(["'`])(\.\/[^"'`\n]+\.js)\1/g, (_, quote, specifier) => quote + new URL(specifier, manifest.entry).href + quote);
  result = result.replace(/import\.meta\.url/g, JSON.stringify(manifest.entry));
  result = result.replace(/import\.meta\.resolve/g, `(specifier=>new URL(specifier,${JSON.stringify(manifest.entry)}).href)`);
  return result;
}

export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
}
