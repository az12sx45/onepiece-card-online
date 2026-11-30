'use strict';
// Match audited function shapes, independent of the provider's minifier names.
// Ambiguous or changed code is rejected rather than patched speculatively.
function inspectProviderContract(source) {
  const one = (pattern, label) => {
    const matches = [...source.matchAll(pattern)];
    if (matches.length !== 1) throw new Error(`不支援的格鬥版本：${label}接點已變更`);
    return matches[0];
  };
  const translate = one(/function ([\w$]+)\(e,t\)\{let n=[\w$]+\[e\],r=n\?\.\[[\w$]+\]\?\?n\?\.en\?\?n\?\.fr\?\?e;return t&&\(r=r\.replace\(/g, '翻譯');
  const render = one(/function ([\w$]+)\(e,t,n,r,i=\{\}\)\{if\(!t\)return;let a=i\.scale\?\?1,\{canvas:[\w$]+,width:[\w$]+\}=[\w$]+\(t,i\)/g, '繪字');
  const width = one(/function ([\w$]+)\(e,t=1,n=!1\)\{return [\w$]+\(\[\.\.\.e\],n\)\.width\*t\}/g, '字寬');
  const wrap = one(/function ([\w$]+)\(e,t,n\)\{let r=\[\],i=``;for\(let a of e\.split\(` `\)\)/g, '換行');
  const locale = one(/function ([\w$]+)\(e\)\{[\w$]+=e,[\w$]+\(e\),typeof document<`u`&&\(document\.documentElement\.lang=e,document\.title=[\w$]+\(`page\.title`\)/g, '原始語系');
  const localeBoot = one(/async function [\w$]+\(\)\{await ([\w$]+)\(\),([\w$]+)\(\);let\[\{ROSTER:e\}/g, '開機語系');
  const capture = one(/let ([\w$]+)=new ([\w$]+)\(([\w$]+)\);/g, '啟動');
  const errors = [...source.matchAll(/([\w$]+)\(\)\.catch\(([\w$]+)=>\{/g)].filter(match => match.index > capture.index);
  if (errors.length !== 1) throw new Error('不支援的格鬥版本：開機錯誤接點已變更');
  return {
    translate: translate[1], render: render[1], width: width[1], wrap: wrap[1],
    locale: locale[1], localeBoot: { text:`await ${localeBoot[1]}(),${localeBoot[2]}()`, next:localeBoot[2] },
    capture: { text:capture[0], instance:capture[1], constructor:capture[2], canvas:capture[3] },
    bootError: { text:errors[0][0], call:errors[0][1], parameter:errors[0][2] },
  };
}
module.exports = { inspectProviderContract };
