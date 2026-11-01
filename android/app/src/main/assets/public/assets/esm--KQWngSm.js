const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/web-BaVdwiMr.js","assets/dist-BtMCkNml.js"])))=>i.map(i=>d[i]);
import { r as registerPlugin } from "./dist-BtMCkNml.js";
import { t as __vitePreload } from "./preload-helper-Bz-Ncc4N.js";
// node_modules/@capacitor/app/dist/esm/index.js
var App = registerPlugin("App", { web: () => __vitePreload(() => import("./web-BaVdwiMr.js").then((m) => new m.AppWeb()), __vite__mapDeps([0,1])) });
export { App };
