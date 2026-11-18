const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/web-W8Dk8RDB.js","assets/dist-PuGMdi5V.js"])))=>i.map(i=>d[i]);
import { n as __exportAll } from "./rolldown-runtime-SbdDWaPq.js";
import { i as registerPlugin } from "./dist-PuGMdi5V.js";
import { t as __vitePreload } from "./preload-helper-Bz-Ncc4N.js";
// node_modules/@capacitor/app/dist/esm/index.js
var esm_exports = /* @__PURE__ */ __exportAll({ App: () => App });
var App = registerPlugin("App", { web: () => __vitePreload(() => import("./web-W8Dk8RDB.js").then((m) => new m.AppWeb()), __vite__mapDeps([0,1])) });
export { esm_exports as n, App as t };
