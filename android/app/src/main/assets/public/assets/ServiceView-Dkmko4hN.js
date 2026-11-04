import { g as require_react, i as CircleCheck, l as useData, n as useToast, o as createLucideIcon, p as require_jsx_runtime, v as __toESM } from "./ToastContext-CsB4ic5V.js";
import { N as History, S as Square, _ as Wrench, g as formatDisplayDate, l as TypedVerificationModal, t as cancelCurrentWeekServiceReminders, z as Calendar } from "./index-BOV4AQgE.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var BellOff = createLucideIcon("bell-off", [
	["path", {
		d: "M10.268 21a2 2 0 0 0 3.464 0",
		key: "vwvbt9"
	}],
	["path", {
		d: "M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742",
		key: "178tsu"
	}],
	["path", {
		d: "m2 2 20 20",
		key: "1ooewy"
	}],
	["path", {
		d: "M8.668 3.01A6 6 0 0 1 18 8c0 2.687.77 4.653 1.707 6.05",
		key: "1hqiys"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var SquareCheckBig = createLucideIcon("square-check-big", [["path", {
	d: "M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344",
	key: "2acyp4"
}], ["path", {
	d: "m9 11 3 3L22 4",
	key: "1pflzl"
}]]);
// src/components/views/ServiceView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function ServiceView() {
	const { services, logService } = useData();
	const [flintReplaced, setFlintReplaced] = (0, import_react.useState)(false);
	const [wickTrimmed, setWickTrimmed] = (0, import_react.useState)(false);
	const [rayonRepacked, setRayonRepacked] = (0, import_react.useState)(false);
	const [feltPadInspected, setFeltPadInspected] = (0, import_react.useState)(false);
	const [chimneyCleaned, setChimneyCleaned] = (0, import_react.useState)(false);
	const [notes, setNotes] = (0, import_react.useState)("");
	const [isLogModalOpen, setIsLogModalOpen] = (0, import_react.useState)(false);
	const { showToast } = useToast();
	const resetForm = () => {
		setFlintReplaced(false);
		setWickTrimmed(false);
		setRayonRepacked(false);
		setFeltPadInspected(false);
		setChimneyCleaned(false);
		setNotes("");
	};
	const handleConfirmLog = async () => {
		await logService({
			serviceDate: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
			flintReplaced,
			wickTrimmed,
			rayonRepacked,
			feltPadInspected,
			chimneyCleaned,
			notes: notes.trim()
		});
		await cancelCurrentWeekServiceReminders();
		resetForm();
		setIsLogModalOpen(false);
	};
	const handleSkipWeek = async () => {
		await cancelCurrentWeekServiceReminders();
		showToast("This week's routine skipped; reminders cancelled.", "info");
	};
	const checklist = [
		{
			id: "flint",
			label: "Flint Replaced",
			desc: "Replaced worn flint or loaded backup flint into spring tube",
			checked: flintReplaced,
			toggle: () => setFlintReplaced(!flintReplaced)
		},
		{
			id: "wick",
			label: "Wick Trimmed / Cleaned",
			desc: "Pulled with tweezers and snipped charred black wick flush with chimney",
			checked: wickTrimmed,
			toggle: () => setWickTrimmed(!wickTrimmed)
		},
		{
			id: "rayon",
			label: "Rayon Repacked in S-Curve",
			desc: "Fluffed cotton balls and snaked wick between them for max capillary draw",
			checked: rayonRepacked,
			toggle: () => setRayonRepacked(!rayonRepacked)
		},
		{
			id: "felt",
			label: "Felt Pad & Spare Flint Checked",
			desc: "Inspected bottom seal and verified spare flint is stored under pad",
			checked: feltPadInspected,
			toggle: () => setFeltPadInspected(!feltPadInspected)
		},
		{
			id: "chimney",
			label: "Chimney & Flint Dust Cleaned",
			desc: "Swabbed interior carbon soot and brushed flint wheel teeth clean",
			checked: chimneyCleaned,
			toggle: () => setChimneyCleaned(!chimneyCleaned)
		}
	];
	const hasAnyChecked = flintReplaced || wickTrimmed || rayonRepacked || feltPadInspected || chimneyCleaned;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 pb-12 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wrench, { className: "w-5 h-5" })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "text-lg font-bold text-slate-900 dark:text-white leading-tight",
					children: "Zippo Service & Tune-Up"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-500 dark:text-slate-400",
					children: "Weekly lighter maintenance checklist & history"
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
							children: "Maintenance Checklist"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-xs text-amber-600 dark:text-amber-400 font-semibold font-mono",
							children: [checklist.filter((c) => c.checked).length, " of 5 completed"]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-2.5",
						children: checklist.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: item.toggle,
							className: `w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition-colors ${item.checked ? "bg-amber-500/10 border-amber-500/40 text-slate-900 dark:text-white" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-0.5 shrink-0",
								children: item.checked ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SquareCheckBig, { className: "w-5 h-5 text-amber-500" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-5 h-5 text-slate-400" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: `text-sm font-bold leading-tight ${item.checked ? "text-amber-600 dark:text-amber-400" : ""}`,
									children: item.label
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug",
									children: item.desc
								})]
							})]
						}, item.id))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
						children: "Service Notes (Optional)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						value: notes,
						onChange: (e) => setNotes(e.target.value),
						placeholder: "e.g. Swapped to new genuine Zippo gold flint",
						className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row gap-2 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: !hasAnyChecked,
							onClick: () => setIsLogModalOpen(true),
							className: `flex-1 py-3 px-4 rounded-xl font-bold text-sm transition-all shadow-sm flex items-center justify-center gap-2 ${hasAnyChecked ? "bg-amber-500 hover:bg-amber-600 text-white active:scale-98 cursor-pointer" : "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Save Service Record" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleSkipWeek,
							className: "py-3 px-3 rounded-xl font-semibold text-xs border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
							title: "Cancel reminders for this week",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BellOff, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Skip Week" })]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
						className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
						children: [
							"Past Tune-Up History (",
							services.length,
							")"
						]
					})]
				}), services.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-400 py-3 text-center",
					children: "No service records logged yet. Check items above and tap Save Service Record."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-2.5",
					children: services.map((svc) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-slate-400" }), formatDisplayDate(svc.serviceDate)]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium",
									children: "Tune-up Completed"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap gap-1.5 pt-1",
								children: [
									svc.flintReplaced && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium",
										children: "Flint replaced"
									}),
									svc.wickTrimmed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium",
										children: "Wick trimmed"
									}),
									svc.rayonRepacked && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium",
										children: "Rayon repacked"
									}),
									svc.feltPadInspected && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium",
										children: "Felt inspected"
									}),
									svc.chimneyCleaned && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md font-medium",
										children: "Chimney cleaned"
									})
								]
							}),
							svc.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 italic",
								children: [
									"“",
									svc.notes,
									"”"
								]
							})
						]
					}, svc.id))
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypedVerificationModal, {
				isOpen: isLogModalOpen,
				onClose: () => setIsLogModalOpen(false),
				onConfirm: handleConfirmLog,
				actionType: "add",
				expectedWord: "add",
				summaryLine: `Add service record on ${formatDisplayDate(/* @__PURE__ */ new Date())}`,
				toastMessage: "Service record added",
				confirmLabel: "Save Record"
			})
		]
	});
}
export { ServiceView };
