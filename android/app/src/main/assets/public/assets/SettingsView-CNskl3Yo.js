import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { C as sendTestNotification, O as useAuth, P as require_react, S as scheduleWeeklyServiceReminders, _ as changeExactAlarmSetting, d as authenticateWithBiometrics, g as isApiConfigured, k as require_jsx_runtime, m as fetchWithAuth, o as CircleAlert, r as useToast, s as createLucideIcon, u as useData, v as checkExactAlarmSetting, x as requestNotificationPermission, y as checkNotificationPermission } from "./ToastContext-tojQj_6s.js";
import { A as Moon, D as RefreshCw, F as Laptop, M as LogOut, N as Lock, R as Fingerprint, X as useTheme, b as Sparkles, c as recordFailedAttempt, l as resetFailedAttempts, o as checkLockout, q as Check, s as hashPassword, u as verifyPassword, v as Sun, w as Settings, x as Shield } from "./index-xbW40MLs.js";
import { t as Bell } from "./bell-NpoiwFuf.js";
import { t as Capacitor } from "./dist-PuGMdi5V.js";
import { t as App } from "./esm-82QXEBzU.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var KeyRound = createLucideIcon("key-round", [["path", {
	d: "M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z",
	key: "1s6t7t"
}], ["circle", {
	cx: "16.5",
	cy: "7.5",
	r: ".5",
	fill: "currentColor",
	key: "w0ekpg"
}]]);
// src/components/views/SettingsView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var DAYS = [
	"Sunday",
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday"
];
function SettingsView() {
	const { signOut, user, signInWithGoogle } = useAuth();
	const { theme, setTheme } = useTheme();
	const { profile, updateProfileSettings } = useData();
	const { showToast } = useToast();
	const [defaultAmount, setDefaultAmount] = (0, import_react.useState)(String(profile?.defaultRefillAmount ?? 9));
	const [currencySymbol, setCurrencySymbol] = (0, import_react.useState)(profile?.currencySymbol ?? "৳");
	const [monthlyBudget, setMonthlyBudget] = (0, import_react.useState)(profile?.monthlyBudget ? String(profile.monthlyBudget) : "");
	const [motionEnabled, setMotionEnabled] = (0, import_react.useState)(profile?.motionEnabled ?? true);
	const [appVersionStr, setAppVersionStr] = (0, import_react.useState)("1.0.0 (1)");
	(0, import_react.useEffect)(() => {
		App.getInfo().then((info) => {
			setAppVersionStr(`${info.version || "1.0.0"} (Build ${info.build || "1"})`);
		}).catch(() => {
			setAppVersionStr("1.0.0 (1)");
		});
	}, []);
	const [serviceEnabled, setServiceEnabled] = (0, import_react.useState)(profile?.weeklyServiceEnabled ?? true);
	const [serviceDay, setServiceDay] = (0, import_react.useState)(profile?.weeklyServiceDay ?? 0);
	const [serviceTime, setServiceTime] = (0, import_react.useState)(profile?.weeklyServiceTime ?? "20:00");
	const [remindersCount, setRemindersCount] = (0, import_react.useState)(profile?.remindersCount ?? 2);
	const [notifPermission, setNotifPermission] = (0, import_react.useState)("default");
	const [exactAlarmAllowed, setExactAlarmAllowed] = (0, import_react.useState)(true);
	const [testNotificationSent, setTestNotificationSent] = (0, import_react.useState)(false);
	const [appLockEnabled, setAppLockEnabled] = (0, import_react.useState)(profile?.appLockEnabled ?? false);
	const handleToggleAppLock = async () => {
		if (await authenticateWithBiometrics(appLockEnabled ? "Verify identity to disable App Lock" : "Verify identity to enable App Lock")) {
			const next = !appLockEnabled;
			setAppLockEnabled(next);
			await updateProfileSettings({ appLockEnabled: next });
			showToast(next ? "App lock enabled with biometrics!" : "App lock disabled.", "success");
		} else showToast("Biometric verification canceled.", "info");
	};
	const [aiEnabled, setAiEnabled] = (0, import_react.useState)(profile?.aiEnabled ?? true);
	const [aiUsage, setAiUsage] = (0, import_react.useState)({
		used: 0,
		limit: 50,
		remaining: 50
	});
	(0, import_react.useEffect)(() => {
		if (isApiConfigured()) fetchWithAuth("/api/ai/usage").then((res) => {
			if (res.ok) return res.json();
			return null;
		}).then((data) => {
			if (data && typeof data.used === "number") setAiUsage(data);
		}).catch(() => {});
	}, []);
	const [customServerUrl, setCustomServerUrl] = (0, import_react.useState)(() => {
		return typeof window !== "undefined" && localStorage.getItem("zippo_custom_server_url") || "";
	});
	const [isChangingPassword, setIsChangingPassword] = (0, import_react.useState)(false);
	const [currentPassword, setCurrentPassword] = (0, import_react.useState)("");
	const [newPassword, setNewPassword] = (0, import_react.useState)("");
	const [confirmNewPassword, setConfirmNewPassword] = (0, import_react.useState)("");
	const [passwordChangeError, setPasswordChangeError] = (0, import_react.useState)("");
	const [changingPassLoading, setChangingPassLoading] = (0, import_react.useState)(false);
	const [resettingWithGoogle, setResettingWithGoogle] = (0, import_react.useState)(false);
	const [showGoogleResetForm, setShowGoogleResetForm] = (0, import_react.useState)(false);
	const [googleResetPassword, setGoogleResetPassword] = (0, import_react.useState)("");
	const [googleResetConfirmPassword, setGoogleResetConfirmPassword] = (0, import_react.useState)("");
	const [savedStatus, setSavedStatus] = (0, import_react.useState)(false);
	const refreshNotificationStatus = async () => {
		const { status } = await checkNotificationPermission();
		setNotifPermission(status);
		const exactAllowed = await checkExactAlarmSetting();
		setExactAlarmAllowed(exactAllowed);
	};
	(0, import_react.useEffect)(() => {
		refreshNotificationStatus();
		const handleFocus = () => {
			refreshNotificationStatus();
		};
		window.addEventListener("focus", handleFocus);
		let cleanupAppListener;
		if (Capacitor.isNativePlatform()) {
			const listener = App.addListener("appStateChange", (state) => {
				if (state.isActive) refreshNotificationStatus();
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
	const handleRequestNotificationPermission = async () => {
		const { status } = await requestNotificationPermission();
		setNotifPermission(status);
		if (status === "granted") {
			showToast("Notification permission granted!", "success");
			await scheduleWeeklyServiceReminders({
				...profile,
				weeklyServiceEnabled: serviceEnabled,
				weeklyServiceDay: serviceDay,
				weeklyServiceTime: serviceTime,
				remindersCount
			});
		} else showToast("Permission not granted. Please check system settings.", "error");
	};
	const handleFixExactAlarm = async () => {
		await changeExactAlarmSetting();
		setTimeout(async () => {
			const allowed = await checkExactAlarmSetting();
			setExactAlarmAllowed(allowed);
		}, 2e3);
	};
	const handleSendTestNotification = async () => {
		setTestNotificationSent(true);
		await sendTestNotification();
		showToast("Test reminder dispatched in a few seconds!");
		setTimeout(() => setTestNotificationSent(false), 3e3);
	};
	const handleSaveAll = async () => {
		const parsedAmount = Math.max(.5, parseFloat(defaultAmount) || 9);
		const parsedBudget = monthlyBudget ? parseFloat(monthlyBudget) : void 0;
		await updateProfileSettings({
			defaultRefillAmount: parsedAmount,
			currencySymbol: currencySymbol.trim() || "৳",
			monthlyBudget: parsedBudget,
			motionEnabled,
			weeklyServiceEnabled: serviceEnabled,
			weeklyServiceDay: serviceDay,
			weeklyServiceTime: serviceTime,
			remindersCount,
			aiEnabled
		});
		await scheduleWeeklyServiceReminders({
			weeklyServiceEnabled: serviceEnabled,
			weeklyServiceDay: serviceDay,
			weeklyServiceTime: serviceTime,
			remindersCount
		});
		if (typeof window !== "undefined") {
			if (customServerUrl.trim()) localStorage.setItem("zippo_custom_server_url", customServerUrl.trim());
			else localStorage.removeItem("zippo_custom_server_url");
		}
		setSavedStatus(true);
		showToast("Settings saved to cloud!", "success");
		setTimeout(() => setSavedStatus(false), 2e3);
	};
	const handleChangePasswordSubmit = async (e) => {
		e.preventDefault();
		setPasswordChangeError("");
		const lockout = checkLockout();
		if (lockout.locked) {
			setPasswordChangeError(`Too many attempts. Please wait ${lockout.secondsRemaining} seconds.`);
			return;
		}
		if (!currentPassword) {
			setPasswordChangeError("Current password is required.");
			return;
		}
		if (newPassword.length < 4) {
			setPasswordChangeError("New password must be at least 4 characters.");
			return;
		}
		if (newPassword !== confirmNewPassword) {
			setPasswordChangeError("New passwords do not match.");
			return;
		}
		setChangingPassLoading(true);
		try {
			const storedHash = profile?.passwordHash;
			const storedSalt = profile?.passwordSalt;
			let isCurrentValid = false;
			if (storedHash && storedSalt) isCurrentValid = await verifyPassword(currentPassword, storedHash, storedSalt);
			else if (profile?.bottlePassword) isCurrentValid = currentPassword === profile.bottlePassword;
			else isCurrentValid = true;
			if (!isCurrentValid) {
				const attempt = recordFailedAttempt();
				if (attempt.locked) setPasswordChangeError("Wrong password. Locked out for 1 minute.");
				else setPasswordChangeError(`Wrong current password (${attempt.attemptsLeft} attempts left)`);
				return;
			}
			resetFailedAttempts();
			const { hashHex, saltHex } = await hashPassword(newPassword);
			await updateProfileSettings({
				passwordHash: hashHex,
				passwordSalt: saltHex
			});
			showToast("Password changed successfully!", "success");
			setIsChangingPassword(false);
			setCurrentPassword("");
			setNewPassword("");
			setConfirmNewPassword("");
		} catch (err) {
			setPasswordChangeError(err?.message || "Failed to update password");
		} finally {
			setChangingPassLoading(false);
		}
	};
	const handleStartGoogleReset = async () => {
		setPasswordChangeError("");
		setResettingWithGoogle(true);
		try {
			await signInWithGoogle();
			setShowGoogleResetForm(true);
			setIsChangingPassword(false);
			setGoogleResetPassword("");
			setGoogleResetConfirmPassword("");
			showToast("Google verified! Enter your new password below.");
		} catch (err) {
			setPasswordChangeError(err?.message || "Google re-authentication failed");
		} finally {
			setResettingWithGoogle(false);
		}
	};
	const handleSaveGoogleResetPassword = async (e) => {
		e.preventDefault();
		setPasswordChangeError("");
		if (googleResetPassword.length < 4) {
			setPasswordChangeError("Password must be at least 4 characters.");
			return;
		}
		if (googleResetPassword !== googleResetConfirmPassword) {
			setPasswordChangeError("Passwords do not match.");
			return;
		}
		setChangingPassLoading(true);
		try {
			const { hashHex, saltHex } = await hashPassword(googleResetPassword);
			await updateProfileSettings({
				passwordHash: hashHex,
				passwordSalt: saltHex
			});
			resetFailedAttempts();
			setShowGoogleResetForm(false);
			setGoogleResetPassword("");
			setGoogleResetConfirmPassword("");
			showToast("Password successfully reset via Google authentication!", "success");
		} catch (err) {
			setPasswordChangeError(err?.message || "Failed to reset password");
		} finally {
			setChangingPassLoading(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 pb-16 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "w-5 h-5" })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-lg font-bold text-slate-900 dark:text-white leading-tight",
					children: "Preferences & Settings"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400",
					children: "Configure fuel defaults, reminders, security and AI"
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
						children: "Display Theme"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-3 gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl",
						children: [
							{
								mode: "light",
								label: "Light",
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sun, { className: "w-4 h-4" })
							},
							{
								mode: "dark",
								label: "Dark",
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Moon, { className: "w-4 h-4" })
							},
							{
								mode: "system",
								label: "System",
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Laptop, { className: "w-4 h-4" })
							}
						].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setTheme(item.mode),
							className: `flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-xl transition-all ${theme === item.mode ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
							children: [item.icon, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.label })]
						}, item.mode))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-400 italic",
						children: "Default is System, automatically following your phone’s operating system dark/light mode."
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
					children: "Refill Defaults & Currency"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Default Refill Amount (ML)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.5",
									min: "1",
									max: "50",
									value: defaultAmount,
									onChange: (e) => setDefaultAmount(e.target.value),
									className: "w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
									style: { fontSize: "16px" }
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400",
									children: "ML"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-400 mt-1",
								children: "Pre-filled when you tap “Log Refill” (default is 9 ML)."
							})
						] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Currency Symbol"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: currencySymbol,
								onChange: (e) => setCurrencySymbol(e.target.value),
								placeholder: "৳",
								className: "w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
								style: { fontSize: "16px" }
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Monthly Fuel Budget"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "number",
								value: monthlyBudget,
								onChange: (e) => setMonthlyBudget(e.target.value),
								placeholder: "Optional",
								className: "w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
								style: { fontSize: "16px" }
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "pt-2 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs font-bold text-slate-800 dark:text-slate-200",
								children: "Motion effect"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[11px] text-slate-400",
								children: "Liquid surface reacts to phone tilt and sloshes on movement"
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setMotionEnabled(!motionEnabled),
								className: `w-11 h-6 rounded-full transition-colors p-0.5 ${motionEnabled ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-700"}`,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 rounded-full bg-white transition-transform ${motionEnabled ? "translate-x-5" : "translate-x-0"}` })
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
							children: "Weekly Service Reminders"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setServiceEnabled(!serviceEnabled),
						className: `w-11 h-6 rounded-full transition-colors p-0.5 ${serviceEnabled ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-700"}`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 rounded-full bg-white transition-transform ${serviceEnabled ? "translate-x-5" : "translate-x-0"}` })
					})]
				}), serviceEnabled && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-3 animate-in fade-in duration-150",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Tune-Up Day"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: serviceDay,
								onChange: (e) => setServiceDay(Number(e.target.value)),
								className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
								children: DAYS.map((day, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: idx,
									children: day
								}, day))
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Reminder Time"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "time",
								value: serviceTime,
								onChange: (e) => setServiceTime(e.target.value),
								className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: "Number of Reminders"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex gap-2",
							children: [2, 3].map((num) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setRemindersCount(num),
								className: `flex-1 py-1.5 text-xs font-bold rounded-xl border transition-colors ${remindersCount === num ? "bg-amber-500 text-white border-amber-600" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"}`,
								children: [num, " Reminders"]
							}, num))
						})] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-600 dark:text-slate-300",
										children: "Permission: "
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: `font-bold ${notifPermission === "granted" ? "text-emerald-500" : notifPermission === "denied" ? "text-rose-500" : "text-amber-500"}`,
										children: notifPermission
									})] }), notifPermission !== "granted" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: handleRequestNotificationPermission,
										className: "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs cursor-pointer",
										children: "Allow notifications"
									})]
								}),
								!exactAlarmAllowed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 space-y-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-1.5 min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, { className: "w-3.5 h-3.5 shrink-0 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[11px] font-semibold",
												children: "Exact Alarm Setting: denied"
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: handleFixExactAlarm,
											className: "shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition-colors cursor-pointer",
											children: "Open alarm settings"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-[11px] text-amber-700 dark:text-amber-200/90 leading-snug",
										children: "Allow Alarms & reminders so weekly reminders arrive on time."
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: handleSendTestNotification,
									className: "w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white transition-colors cursor-pointer",
									children: "Send Test Notification"
								}),
								testNotificationSent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-[11px] text-emerald-500 font-medium text-center",
									children: "✓ Test reminder dispatched!"
								})
							]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
								children: "Gemini AI Features"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setAiEnabled(!aiEnabled),
							className: `w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${aiEnabled ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-700"}`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 rounded-full bg-white transition-transform ${aiEnabled ? "translate-x-5" : "translate-x-0"}` })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between text-xs",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-slate-600 dark:text-slate-300 font-medium",
								children: "Today's AI Usage"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono font-bold text-slate-800 dark:text-slate-200",
								children: aiEnabled ? `${aiUsage.used} / ${aiUsage.limit} used (${aiUsage.remaining} left)` : "Disabled"
							})]
						}), aiEnabled && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `h-full rounded-full transition-all ${aiUsage.used >= 45 ? "bg-rose-500" : "bg-amber-500"}`,
								style: { width: `${Math.min(100, aiUsage.used / aiUsage.limit * 100)}%` }
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
							className: "font-semibold text-slate-800 dark:text-slate-200",
							children: "Privacy Note:"
						}), " AI features send only anonymized refill metrics (amounts, timestamps, canister size, price, and service dates) to Google's Gemini API."] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-slate-500 dark:text-slate-400",
							children: "Your name, email, profile photo, and password credentials are never shared."
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Official Google Gen AI SDK (@google/genai)" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "italic",
							children: "AI-generated, may be wrong"
						})]
					})
				]
			}),
			Capacitor.isNativePlatform() && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fingerprint, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
								children: "App Lock (Biometrics & Screen Lock)"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: handleToggleAppLock,
							className: `w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${appLockEnabled ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-700"}`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: `w-5 h-5 rounded-full bg-white transition-transform ${appLockEnabled ? "translate-x-5" : "translate-x-0"}` })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
						children: "Secures the app with your fingerprint, face, or Android device PIN whenever you open the app and after 1 minute in the background."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Authentication Status" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: `font-bold ${appLockEnabled ? "text-emerald-500" : "text-slate-400"}`,
							children: appLockEnabled ? "Active (Biometrics Enforced)" : "Disabled"
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KeyRound, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
								children: "Bottle Security Password"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300",
							children: "PBKDF2 Salted"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
						children: "Stored only as a salted cryptographic hash. Required whenever you add, edit, or delete a fuel bottle."
					}),
					!isChangingPassword && !showGoogleResetForm ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => {
								setIsChangingPassword(true);
								setShowGoogleResetForm(false);
							},
							className: "py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, { className: "w-3.5 h-3.5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Change Password" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: resettingWithGoogle,
							onClick: handleStartGoogleReset,
							className: "py-2.5 px-4 rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors flex items-center justify-center gap-1.5",
							children: [resettingWithGoogle ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Forgot? Reset with Google" })]
						})]
					}) : showGoogleResetForm ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSaveGoogleResetPassword,
						className: "space-y-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 animate-in fade-in duration-150",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
									className: "text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-4 h-4 text-emerald-500" }), "Google Verified: Set New Password"]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] text-emerald-600 dark:text-emerald-400 font-bold",
									children: "✓ Identity Confirmed"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1",
									children: "New Password"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "password",
									value: googleResetPassword,
									onChange: (e) => setGoogleResetPassword(e.target.value),
									placeholder: "Min 4 chars",
									className: "w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white",
									style: { fontSize: "16px" }
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1",
									children: "Confirm Password"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "password",
									value: googleResetConfirmPassword,
									onChange: (e) => setGoogleResetConfirmPassword(e.target.value),
									placeholder: "Re-type",
									className: "w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white",
									style: { fontSize: "16px" }
								})] })]
							}),
							passwordChangeError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-rose-500 font-semibold",
								children: passwordChangeError
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-2 pt-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setShowGoogleResetForm(false);
										setPasswordChangeError("");
									},
									className: "flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300",
									children: "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: changingPassLoading,
									className: "flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-xs",
									children: changingPassLoading ? "Saving..." : "Set New Password"
								})]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleChangePasswordSubmit,
						className: "space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 animate-in fade-in duration-150",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
								className: "text-xs font-bold text-slate-800 dark:text-slate-200",
								children: "Change Security Password"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
								children: "Current Password"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "password",
								value: currentPassword,
								onChange: (e) => setCurrentPassword(e.target.value),
								placeholder: "Enter current password",
								className: "w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white",
								style: { fontSize: "16px" }
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
									children: "New Password"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "password",
									value: newPassword,
									onChange: (e) => setNewPassword(e.target.value),
									placeholder: "Min 4 chars",
									className: "w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white",
									style: { fontSize: "16px" }
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
									className: "block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1",
									children: "Confirm New"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "password",
									value: confirmNewPassword,
									onChange: (e) => setConfirmNewPassword(e.target.value),
									placeholder: "Re-type",
									className: "w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white",
									style: { fontSize: "16px" }
								})] })]
							}),
							passwordChangeError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-rose-500 font-semibold",
								children: passwordChangeError
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-2 pt-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setIsChangingPassword(false);
										setPasswordChangeError("");
									},
									className: "flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300",
									children: "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: changingPassLoading,
									className: "flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-xs",
									children: changingPassLoading ? "Updating..." : "Update Password"
								})]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: handleSaveAll,
				className: "w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer",
				children: savedStatus ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Settings Saved to Cloud!" })] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save All Settings" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pt-2",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => signOut(),
					className: "w-full py-3 px-4 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-colors flex items-center justify-center gap-2 cursor-pointer",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
						"Sign Out of (",
						user?.email,
						")"
					] })]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pt-4 text-center text-xs text-slate-400 dark:text-slate-500 space-y-0.5 pb-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "font-semibold text-slate-500 dark:text-slate-400",
					children: ["Zippo Refill Tracker v", appVersionStr]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[10px]",
					children: "Precision Lighter Fluid Maintenance Log"
				})]
			})
		]
	});
}
export { SettingsView };
