import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { A as clearLastSignInError, O as useAuth, P as require_react, S as scheduleWeeklyServiceReminders, T as LocalNotifications, _ as changeExactAlarmSetting, f as NativeBiometric, h as getApiBaseUrl, j as getLastSignInError, k as require_jsx_runtime, p as apiUrl, r as useToast, s as createLucideIcon, u as useData, x as requestNotificationPermission, y as checkNotificationPermission } from "./ToastContext-tojQj_6s.js";
import { D as RefreshCw, R as Fingerprint, S as ShieldCheck, T as Send, U as Copy, V as Database, Y as Activity, _ as Trash2, h as TriangleAlert, j as Mic, q as Check, t as saveAndShareFile } from "./index-xbW40MLs.js";
import { n as ArrowLeft, t as Share2 } from "./share-2-CE_C12V6.js";
import { t as Bell } from "./bell-NpoiwFuf.js";
import { t as Capacitor } from "./dist-PuGMdi5V.js";
import { t as App } from "./esm-82QXEBzU.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ExternalLink = createLucideIcon("external-link", [
	["path", {
		d: "M15 3h6v6",
		key: "1q9fwt"
	}],
	["path", {
		d: "M10 14 21 3",
		key: "gplh6r"
	}],
	["path", {
		d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
		key: "a6xqqp"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Server = createLucideIcon("server", [
	["rect", {
		width: "20",
		height: "8",
		x: "2",
		y: "2",
		rx: "2",
		ry: "2",
		key: "ngkwjq"
	}],
	["rect", {
		width: "20",
		height: "8",
		x: "2",
		y: "14",
		rx: "2",
		ry: "2",
		key: "iecqi9"
	}],
	["line", {
		x1: "6",
		x2: "6.01",
		y1: "6",
		y2: "6",
		key: "16zg32"
	}],
	["line", {
		x1: "6",
		x2: "6.01",
		y1: "18",
		y2: "18",
		key: "nzw8ys"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Smartphone = createLucideIcon("smartphone", [["rect", {
	width: "14",
	height: "20",
	x: "5",
	y: "2",
	rx: "2",
	ry: "2",
	key: "1yt0o3"
}], ["path", {
	d: "M12 18h.01",
	key: "mhygvu"
}]]);
// src/components/views/DiagnosticsView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function DiagnosticsView({ onBack, onNavigateSettings }) {
	const { user } = useAuth();
	const { syncStatus, profile } = useData();
	const { showToast } = useToast();
	const [appInfo, setAppInfo] = (0, import_react.useState)({
		version: "1.0.0",
		build: "1"
	});
	const buildTime = "2026-11-18T11:50:41.590Z";
	const [lastError, setLastError] = (0, import_react.useState)(null);
	const [notificationPerm, setNotificationPerm] = (0, import_react.useState)("checking...");
	const [exactAlarmStatus, setExactAlarmStatus] = (0, import_react.useState)("checking...");
	const [pendingRemindersCount, setPendingRemindersCount] = (0, import_react.useState)(0);
	const [testNotificationSent, setTestNotificationSent] = (0, import_react.useState)(false);
	const [biometricAvailable, setBiometricAvailable] = (0, import_react.useState)("checking...");
	const [micPermState, setMicPermState] = (0, import_react.useState)("checking...");
	const [motionSupported, setMotionSupported] = (0, import_react.useState)(false);
	const [serverTesting, setServerTesting] = (0, import_react.useState)(false);
	const [serverTestResult, setServerTestResult] = (0, import_react.useState)({
		status: "idle",
		message: "Not tested yet"
	});
	const [copiedReport, setCopiedReport] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		loadDiagnostics();
		const handleFocus = () => {
			loadDiagnostics();
		};
		window.addEventListener("focus", handleFocus);
		let cleanupAppListener;
		if (Capacitor.isNativePlatform()) {
			const listener = App.addListener("appStateChange", (state) => {
				if (state.isActive) loadDiagnostics();
			});
			cleanupAppListener = () => {
				listener.then((l) => l.remove()).catch(() => {});
			};
		}
		return () => {
			window.removeEventListener("focus", handleFocus);
			if (cleanupAppListener) cleanupAppListener();
		};
	}, []);
	const loadDiagnostics = async () => {
		try {
			const info = await App.getInfo();
			setAppInfo({
				version: info.version || "1.0.0",
				build: info.build || "1"
			});
		} catch {
			setAppInfo({
				version: "1.0.0",
				build: "1"
			});
		}
		setLastError(getLastSignInError());
		try {
			const perm = await checkNotificationPermission();
			setNotificationPerm(perm.status || "unknown");
			if (Capacitor.isNativePlatform()) {
				const pending = await LocalNotifications.getPending();
				setPendingRemindersCount(pending.notifications?.length || 0);
				if (typeof LocalNotifications.checkExactNotificationSetting === "function") {
					const exact = await LocalNotifications.checkExactNotificationSetting().catch(() => null);
					setExactAlarmStatus(exact?.exact_alarm || "granted");
				} else setExactAlarmStatus("granted");
			} else {
				setPendingRemindersCount(0);
				setExactAlarmStatus("not applicable");
			}
		} catch {
			setNotificationPerm(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
			setExactAlarmStatus("not applicable");
			setPendingRemindersCount(0);
		}
		try {
			const bio = await NativeBiometric.isAvailable();
			setBiometricAvailable(bio.isAvailable ? "Available (Biometrics/PIN)" : "Not available on device");
		} catch {
			setBiometricAvailable(Capacitor.isNativePlatform() ? "Hardware unavailable" : "Web environment (unavailable)");
		}
		try {
			if (navigator.permissions && navigator.permissions.query) {
				const p = await navigator.permissions.query({ name: "microphone" });
				setMicPermState(p.state);
				p.onchange = () => setMicPermState(p.state);
			} else setMicPermState("supported (query unavailable)");
		} catch {
			setMicPermState("supported");
		}
		setMotionSupported(typeof window !== "undefined" && "DeviceMotionEvent" in window);
	};
	const handleClearLastError = () => {
		clearLastSignInError();
		setLastError(null);
		showToast("Last sign-in error cleared.", "info");
	};
	const handleAllowNotifications = async () => {
		const { granted, status } = await requestNotificationPermission();
		setNotificationPerm(status);
		if (granted) {
			showToast("Notification permission granted!", "success");
			if (profile) await scheduleWeeklyServiceReminders(profile);
		} else showToast("Notification permission was not granted.", "error");
		loadDiagnostics();
	};
	const handleOpenAlarmSettings = async () => {
		if (Capacitor.isNativePlatform() && typeof LocalNotifications.changeExactNotificationSetting === "function") try {
			await LocalNotifications.changeExactNotificationSetting();
		} catch {
			await changeExactAlarmSetting();
		}
		else await changeExactAlarmSetting();
		setTimeout(() => {
			loadDiagnostics();
		}, 1500);
	};
	const handleSendTestNotification = async () => {
		try {
			const { granted } = await requestNotificationPermission();
			if (!granted) {
				showToast("Notification permission is required to send reminders.", "error");
				return;
			}
			if (Capacitor.isNativePlatform()) await LocalNotifications.schedule({ notifications: [{
				id: 99999,
				title: "Zippo Tracker Diagnostic Test",
				body: "Local notifications and alarm timers are active and functioning properly!",
				schedule: { at: new Date(Date.now() + 1500) },
				sound: "default"
			}] });
			else if ("Notification" in window && Notification.permission === "granted") new Notification("Zippo Tracker Diagnostic Test", { body: "Local notifications are active and functioning properly!" });
			setTestNotificationSent(true);
			setTimeout(() => setTestNotificationSent(false), 3e3);
			loadDiagnostics();
		} catch (err) {
			console.warn("Test notification fallback:", err);
			if ("Notification" in window && Notification.permission === "granted") {
				new Notification("Zippo Tracker Diagnostic Test", { body: "Local notifications are active and functioning properly!" });
				setTestNotificationSent(true);
				setTimeout(() => setTestNotificationSent(false), 3e3);
			} else showToast("Unable to schedule notification: " + (err.message || "Permission denied"), "error");
		}
	};
	const handleTestServer = async () => {
		setServerTesting(true);
		setServerTestResult({
			status: "idle",
			message: "Testing server connection..."
		});
		const start = performance.now();
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 5e3);
		try {
			const targetUrl = apiUrl("/api/health");
			const response = await fetch(targetUrl, {
				method: "GET",
				signal: controller.signal
			});
			clearTimeout(timer);
			const durationMs = Math.round(performance.now() - start);
			if (response.ok) {
				const data = await response.json().catch(() => ({}));
				setServerTestResult({
					status: "ok",
					message: `OK (${durationMs}ms) — Server verified at ${data.time ? new Date(data.time).toLocaleTimeString() : "OK"}`,
					durationMs
				});
			} else setServerTestResult({
				status: "error",
				message: `HTTP ${response.status} ${response.statusText} (${durationMs}ms)`,
				durationMs
			});
		} catch (err) {
			clearTimeout(timer);
			const durationMs = Math.round(performance.now() - start);
			const isTimeout = err.name === "AbortError";
			setServerTestResult({
				status: "error",
				message: isTimeout ? `Request timed out (5s limit reached)` : `Connection failed: ${err.message || "Network error"} (${durationMs}ms)`,
				durationMs
			});
		} finally {
			setServerTesting(false);
		}
	};
	const [exportTesting, setExportTesting] = (0, import_react.useState)(false);
	const handleTestExport = async () => {
		setExportTesting(true);
		try {
			const testContent = [
				"========================================",
				"ZIPPO REFILL TRACKER - EXPORT TEST FILE",
				"========================================",
				`Generated: ${(/* @__PURE__ */ new Date()).toISOString()}`,
				`Platform: ${Capacitor.isNativePlatform() ? "Native Android (Capacitor WebView)" : "Web Browser"}`,
				`App Version: v${appInfo.version} (Build ${appInfo.build})`,
				"Subsystem: Filesystem & Native Share Sheet",
				"Status: Success! File export and sharing are working inside this environment.",
				"========================================"
			].join("\n");
			await saveAndShareFile({
				filename: `zippo-test-export-${Date.now()}.txt`,
				mimeType: "text/plain;charset=utf-8",
				data: testContent,
				title: "Zippo Export Diagnostic Test",
				dialogTitle: "Test Export File",
				successMessage: "Test export ready to save or share!"
			});
		} finally {
			setExportTesting(false);
		}
	};
	const maskedEmail = user?.email ? user.email.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + "*".repeat(Math.min(b.length, 4)) + c) : "None";
	const isLastErrorResolved = Boolean(user && lastError && (!user.metadata?.lastSignInTime || new Date(lastError.time).getTime() <= new Date(user.metadata.lastSignInTime).getTime()));
	const weeklyServiceOn = profile?.weeklyServiceEnabled ?? true;
	const generateReportText = () => {
		return [
			"========================================",
			"ZIPPO REFILL TRACKER - SYSTEM DIAGNOSTICS",
			"========================================",
			`Report Generated: ${(/* @__PURE__ */ new Date()).toISOString()}`,
			`App Version: ${appInfo.version} (Build ${appInfo.build})`,
			`Build Time: ${buildTime}`,
			`Platform: ${Capacitor.isNativePlatform() ? "Android (Native Capacitor)" : "Web (Browser / PWA)"}`,
			`User State: ${user ? `Signed in (UID: ${user.uid.slice(0, 8)}..., Email: ${maskedEmail})` : "Signed Out"}`,
			"",
			"[LAST SIGN-IN ERROR]",
			lastError ? `Status: ${isLastErrorResolved ? "Resolved" : "Active"}\nCode: ${lastError.code}\nHint: ${lastError.hint}\nRaw: ${lastError.message}\nTime: ${lastError.time}` : "None recorded (clean session)",
			"",
			"[NOTIFICATIONS & REMINDERS]",
			`Display Permission: ${notificationPerm}`,
			`Exact Alarm Setting: ${exactAlarmStatus}`,
			`Weekly Service: ${weeklyServiceOn ? "on" : "off"}`,
			`Pending Scheduled Reminders: ${pendingRemindersCount}`,
			"",
			"[HARDWARE & PERMISSIONS]",
			`Biometrics Hardware: ${biometricAvailable}`,
			`Microphone Permission: ${micPermState}`,
			`Motion Sensor (DeviceMotion): ${motionSupported ? "Supported" : "Not supported"}`,
			"",
			"[DATA & CLOUD FIRESTORE]",
			`Firestore Sync Status: ${syncStatus.toUpperCase()}`,
			"",
			"[API SERVER]",
			`Server URL in Use: ${getApiBaseUrl() || (Capacitor.isNativePlatform() ? "Not configured" : "Same-origin relative (/api)")}`,
			`Server Health Test: ${serverTestResult.message}`,
			"========================================"
		].join("\n");
	};
	const handleCopyReport = async () => {
		try {
			await navigator.clipboard.writeText(generateReportText());
			setCopiedReport(true);
			setTimeout(() => setCopiedReport(false), 2e3);
		} catch {
			alert("Failed to copy report to clipboard.");
		}
	};
	const platformName = Capacitor.isNativePlatform() ? "Android" : "Web";
	const serverUrlDisplay = getApiBaseUrl() || (Capacitor.isNativePlatform() ? "Not configured" : "Same-origin relative (/api)");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "max-w-md mx-auto p-4 space-y-6 pb-24 text-[var(--md-sys-color-on-surface)]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onBack,
						className: "p-2 -ml-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] transition-colors cursor-pointer",
						"aria-label": "Back to Home",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-5 h-5" })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-5 h-5 text-indigo-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-lg font-bold",
							children: "System Diagnostics"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: handleCopyReport,
						className: "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:opacity-90 active:scale-95 transition-all shadow-2xs cursor-pointer",
						children: copiedReport ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copied!" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Copy report" })] })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
								children: "App Version & Environment"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold",
							children: platformName
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-0.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase",
								children: "Version / Build"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "font-bold text-sm",
								children: [
									"v",
									appInfo.version,
									" (",
									appInfo.build,
									")"
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-0.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase",
								children: "Platform"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-bold text-sm",
								children: platformName
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 text-xs space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-[11px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-500 dark:text-slate-400",
								children: "Build Timestamp"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300",
								children: (/* @__PURE__ */ new Date(buildTime)).toLocaleString()
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-[11px] pt-1 border-t border-[var(--md-sys-color-outline-variant)]/10",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-500 dark:text-slate-400",
								children: "Authentication"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `font-bold ${user ? "text-emerald-500" : "text-slate-400"}`,
								children: user ? `Signed in (${maskedEmail})` : "Signed out"
							})]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: `w-4 h-4 ${isLastErrorResolved ? "text-emerald-500" : "text-rose-500"}` }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
								children: "Last Sign-In Error"
							}),
							isLastErrorResolved && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
								children: "Resolved"
							})
						]
					}), lastError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleClearLastError,
						className: "flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]/40 transition-colors cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Clear" })]
					})]
				}), lastError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: `p-3.5 rounded-2xl border text-xs space-y-2 ${isLastErrorResolved ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/40" : "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50"}`,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: `font-bold ${isLastErrorResolved ? "text-emerald-800 dark:text-emerald-300" : "text-rose-800 dark:text-rose-300"}`,
								children: lastError.hint
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: `font-mono text-[10px] mt-0.5 ${isLastErrorResolved ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`,
								children: ["Code: ", lastError.code]
							})] }), isLastErrorResolved && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
								children: "Resolved"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: `text-[11px] italic break-words ${isLastErrorResolved ? "text-emerald-700/80 dark:text-emerald-400/80" : "text-rose-700/80 dark:text-rose-400/80"}`,
							children: [
								"\"",
								lastError.message,
								"\""
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: `text-[10px] text-slate-500 dark:text-slate-400 border-t pt-1 ${isLastErrorResolved ? "border-emerald-200/60 dark:border-emerald-900/30" : "border-rose-200/50 dark:border-rose-900/30"}`,
							children: ["Recorded at: ", new Date(lastError.time).toLocaleString()]
						})
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "w-4 h-4 text-emerald-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "No sign-in error recorded on this device." })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
								children: "Notifications & Alarms"
							})]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2 text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 dark:text-slate-400",
									children: "Permission: "
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `font-bold ${notificationPerm === "granted" ? "text-emerald-500" : "text-amber-500"}`,
									children: notificationPerm
								})] }), notificationPerm !== "granted" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: handleAllowNotifications,
									className: "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs cursor-pointer",
									children: "Allow notifications"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-500 dark:text-slate-400",
										children: "Exact Alarm Setting: "
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-semibold ${exactAlarmStatus === "denied" ? "text-amber-500 font-bold" : "text-slate-700 dark:text-slate-300"}`,
										children: exactAlarmStatus
									})] }), exactAlarmStatus === "denied" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: handleOpenAlarmSettings,
										className: "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs cursor-pointer",
										children: "Open alarm settings"
									})]
								}), exactAlarmStatus === "denied" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-slate-500 dark:text-slate-400",
									children: "Allow Alarms & reminders so weekly reminders arrive on time."
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 dark:text-slate-400",
									children: "Weekly service: "
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `font-bold ${weeklyServiceOn ? "text-emerald-500" : "text-slate-500 dark:text-slate-400"}`,
									children: weeklyServiceOn ? "on" : "off"
								})] }), onNavigateSettings && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: onNavigateSettings,
									className: "shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--md-sys-color-surface-container-high)] hover:opacity-90 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-outline-variant)]/30 transition-colors cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open setting" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "w-3 h-3" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 dark:text-slate-400",
									children: "Pending Reminders"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-bold text-amber-500",
									children: [pendingRemindersCount, " scheduled"]
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: handleSendTestNotification,
						className: "w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-98 cursor-pointer",
						children: testNotificationSent ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test Notification Scheduled!" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Send test notification" })] })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fingerprint, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
						children: "Hardware & Sensor Capabilities"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-2 text-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-2 text-slate-500 dark:text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fingerprint, { className: "w-3.5 h-3.5" }), " Biometrics Availability"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-semibold text-slate-700 dark:text-slate-300",
								children: biometricAvailable
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-2 text-slate-500 dark:text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "w-3.5 h-3.5" }), " Microphone Permission"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `font-bold ${micPermState === "granted" ? "text-emerald-500" : "text-slate-400"}`,
								children: micPermState
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center gap-2 text-slate-500 dark:text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "w-3.5 h-3.5" }), " Motion Sensor"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `font-bold ${motionSupported ? "text-emerald-500" : "text-slate-400"}`,
								children: motionSupported ? "Supported (DeviceMotion)" : "Not available"
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
							children: "Cloud Firestore Sync State"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: `text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${syncStatus === "synced" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : syncStatus === "syncing" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-400"}`,
						children: syncStatus
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 text-xs flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-slate-500 dark:text-slate-400",
						children: "Active Connection Mode"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-bold",
						children: syncStatus === "synced" ? "Synced (Cloud Firestore connected)" : syncStatus === "syncing" ? "Syncing changes to cloud..." : "Offline (Local persistent cache)"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Server, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
								children: "API Server & Health"
							})]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2 text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase",
								children: "Server URL in Use"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 break-all",
								children: serverUrlDisplay
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/20 space-y-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-500 dark:text-slate-400",
										children: "Health Check Status (GET /api/health)"
									}),
									serverTestResult.status === "ok" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-emerald-500 font-bold flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" }), " OK"]
									}),
									serverTestResult.status === "error" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-rose-500 font-bold flex items-center gap-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3 h-3" }), " Error"]
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-mono text-[11px] text-slate-600 dark:text-slate-300 pt-0.5",
								children: serverTestResult.message
							})]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: handleTestServer,
						disabled: serverTesting,
						className: "w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-98 disabled:opacity-50 cursor-pointer",
						children: serverTesting ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Testing GET /api/health (5s timeout)..." })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Server, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test server" })] })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 shadow-xs space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)]/20",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]",
								children: "File Export & Share Subsystem"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold",
							children: Capacitor.isNativePlatform() ? "Filesystem + Share Plugin" : "Web Share / Blob Download"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
						children: "Tests cross-platform file saving and sharing. On Android, this writes to cache and displays the system share sheet (allowing you to save to Files, Google Drive, or send). On the web, it triggers download or Web Share."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: handleTestExport,
						disabled: exportTesting,
						className: "w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-98 text-white flex items-center justify-center gap-2 transition-all shadow-md shadow-orange-500/20 disabled:opacity-50 cursor-pointer",
						children: exportTesting ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Exporting test file..." })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Test export" })] })
					})
				]
			})
		]
	});
}
export { DiagnosticsView };
