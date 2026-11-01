const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/web-F_GlYmq_.js","assets/dist-BtMCkNml.js","assets/index.esm-CcIryI-z.js"])))=>i.map(i=>d[i]);
import { r as registerPlugin } from "./dist-BtMCkNml.js";
import { t as __vitePreload } from "./preload-helper-Bz-Ncc4N.js";
// node_modules/@capacitor-firebase/authentication/dist/esm/definitions.js
/**
* @since 5.2.0
*/
var Persistence;
(function(Persistence) {
	/**
	* Long term persistence using IndexedDB.
	*
	* @since 5.2.0
	*/
	Persistence["IndexedDbLocal"] = "INDEXED_DB_LOCAL";
	/**
	* No persistence.
	*
	* @since 5.2.0
	*/
	Persistence["InMemory"] = "IN_MEMORY";
	/**
	* Long term persistence using local storage.
	*
	* @since 5.2.0
	*/
	Persistence["BrowserLocal"] = "BROWSER_LOCAL";
	/**
	* Temporary persistence using session storage.
	*
	* @since 5.2.0
	*/
	Persistence["BrowserSession"] = "BROWSER_SESSION";
})(Persistence || (Persistence = {}));
var ProviderId;
(function(ProviderId) {
	ProviderId["APPLE"] = "apple.com";
	ProviderId["FACEBOOK"] = "facebook.com";
	ProviderId["GAME_CENTER"] = "gc.apple.com";
	ProviderId["GITHUB"] = "github.com";
	ProviderId["GOOGLE"] = "google.com";
	ProviderId["MICROSOFT"] = "microsoft.com";
	ProviderId["PLAY_GAMES"] = "playgames.google.com";
	ProviderId["TWITTER"] = "twitter.com";
	ProviderId["YAHOO"] = "yahoo.com";
	ProviderId["PASSWORD"] = "password";
	ProviderId["PHONE"] = "phone";
})(ProviderId || (ProviderId = {}));
// node_modules/@capacitor-firebase/authentication/dist/esm/index.js
var FirebaseAuthentication = registerPlugin("FirebaseAuthentication", { web: () => __vitePreload(() => import("./web-F_GlYmq_.js").then((m) => new m.FirebaseAuthenticationWeb()), __vite__mapDeps([0,1,2])) });
export { FirebaseAuthentication, Persistence, ProviderId };
