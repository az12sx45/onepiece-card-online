// Owned display/boot adapter. Original game scripts are fetched into memory;
// this file contains no original game code or artwork.
import contractTools from './provider-contract.js';
export function patchProviderEntry(source, manifest, resources) {
  if(!resources||resources.entry!==manifest.entry||typeof resources.resolve!=='function')throw new Error('格鬥自架模組清單尚未核對。');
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
  // A blob module has no hierarchical relative URL. Only known files in this
  // fixed same-origin pack may become module imports; never retain upstream.
  result = result.replace(/(["'`])(\.\/[^"'`\n]+\.js)\1/g, (_, quote, specifier) => {
    const resolved=resources.resolve(new URL(specifier,manifest.entry).href);
    if(!resolved.file.path.endsWith('.js'))throw new Error('格鬥模組路徑不正確。');
    return quote+resolved.url+quote;
  });
  result = result.replace(/import\.meta\.url/g, JSON.stringify(manifest.entry));
  const modules=[...resources.files.values()].filter(file=>file.path.endsWith('.js')).map(file=>resources.prefix+file.path);
  result = result.replace(/import\.meta\.resolve/g, `(specifier=>{let url=new URL(specifier,${JSON.stringify(manifest.entry)}).href;if(!${JSON.stringify(modules)}.includes(url)&&typeof specifier==='string'&&specifier.startsWith('/assets/'))url=${JSON.stringify(resources.prefix)}+specifier.slice(1);if(!${JSON.stringify(modules)}.includes(url))throw Error('Unknown fighting module');return url})`);
  return result;
}

export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
}
