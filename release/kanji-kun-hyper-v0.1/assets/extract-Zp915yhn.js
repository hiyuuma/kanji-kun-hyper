const f=/^(On .+ wrote:|-----Original Message-----|From:.+\nSent:.+\nTo:.+)/im,h=[/^--\s*$/m,/よろしくお願いします[\s\S]{0,200}$/,/Best regards[\s\S]{0,200}$/i];function u(n){let t=n.replace(/\r\n/g,`
`);const e=t.split(`
`),r=[];let i=!1;for(const s of e){const a=s.trimStart();if(!a.startsWith(">")&&!f.test(s)){if(!i){for(const l of h)if(l.test(s)||l.source.startsWith("^--")&&a==="--"){i=!0;break}}i||r.push(s)}}t=r.join(`
`);const o=t.search(/\n--\s*\n/);o>=0&&(t=t.slice(0,o));const c=t.search(/\nよろしくお願いします/);return c>=0&&(t=t.slice(0,c)),t=t.replace(/[ \t]+/g," ").replace(/\n{3,}/g,`

`).trim(),t.length>6e3&&(t=t.slice(0,6e3)),t}function g(n){let t=2166136261;for(let e=0;e<n.length;e++)t^=n.charCodeAt(e),t=Math.imul(t,16777619);return(t>>>0).toString(16).padStart(8,"0")}export{u as a,g as c};
