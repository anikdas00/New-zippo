import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { N as require_react, a as CircleCheck, k as require_jsx_runtime, r as useToast, s as createLucideIcon, u as useData } from "./ToastContext-BzzTZx7Q.js";
import { C as ShieldAlert, E as RotateCcw, I as History, J as Calendar, K as ChevronDown, L as Flame, P as Layers, W as Clock, f as formatDisplayDate, h as TriangleAlert, m as Wrench, q as Check, y as Square, z as FastForward } from "./index-bMn696Kg.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Settings2 = createLucideIcon("settings-2", [
	["path", {
		d: "M14 17H5",
		key: "gfn3mx"
	}],
	["path", {
		d: "M19 7h-9",
		key: "6i9tg"
	}],
	["circle", {
		cx: "17",
		cy: "17",
		r: "3",
		key: "18b49y"
	}],
	["circle", {
		cx: "7",
		cy: "7",
		r: "3",
		key: "dfmy0x"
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
	const { currentWeeklyTask, pastWeeklyTasks, services, serviceStreak, parts, toggleStepChecked, markWeeklyTaskDone, snoozeWeeklyTask, skipWeeklyTask, updatePartReplaced, updatePartInterval, updateLighterPartReplaced, updateLighterPartInterval, lighters, activeLighter, profile } = useData();
	const { showToast } = useToast();
	const [selectedLighterId, setSelectedLighterId] = (0, import_react.useState)(activeLighter?.id || "");
	const [serviceNotes, setServiceNotes] = (0, import_react.useState)("");
	const [snoozeMenuOpen, setSnoozeMenuOpen] = (0, import_react.useState)(false);
	const [editingPartId, setEditingPartId] = (0, import_react.useState)(null);
	const [customInterval, setCustomInterval] = (0, import_react.useState)(30);
	const currentLighter = lighters.find((l) => l.id === selectedLighterId) || activeLighter;
	const currentParts = currentLighter?.parts?.length ? currentLighter.parts : parts;
	const dueParts = currentParts.filter((part) => {
		if (!part.lastReplacedDate) return false;
		return Math.floor((Date.now() - new Date(part.lastReplacedDate).getTime()) / 864e5) >= part.reminderIntervalDays;
	});
	const task = currentWeeklyTask;
	const isDone = task?.status === "done";
	const isSkipped = task?.status === "skipped";
	task?.steps.every((s) => s.checked);
	const checkedStepsCount = task?.steps.filter((s) => s.checked).length ?? 0;
	const totalStepsCount = task?.steps.length ?? 0;
	const handleMarkDone = async () => {
		if (!task) return;
		await markWeeklyTaskDone(task.id, void 0, serviceNotes);
		showToast("Weekly service completed! Reminders cleared.", "success");
	};
	const handleSnooze = async (duration) => {
		if (!task) return;
		await snoozeWeeklyTask(task.id, duration);
		setSnoozeMenuOpen(false);
		showToast(`Service snoozed for ${duration === "3h" ? "3 hours" : "until tomorrow"}.`, "info");
	};
	const handleSkip = async () => {
		if (!task) return;
		await skipWeeklyTask(task.id);
		showToast("This week's routine skipped; reminders cancelled.", "info");
	};
	const handlePartReplace = async (partId) => {
		if (currentLighter) await updateLighterPartReplaced(currentLighter.id, partId);
		else await updatePartReplaced(partId);
		showToast(`Reset maintenance interval for ${partId}.`, "success");
	};
	const handleSaveInterval = async (partId) => {
		if (currentLighter) await updateLighterPartInterval(currentLighter.id, partId, customInterval);
		else await updatePartInterval(partId, customInterval);
		setEditingPartId(null);
		showToast("Updated replacement interval.", "success");
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6 pb-16 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wrench, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-xl font-bold text-slate-900 dark:text-white leading-tight",
						children: "Service & Parts"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400",
						children: "Weekly lighter tune-up, parts life & service log"
					})] })]
				}), serviceStreak > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-100 dark:bg-orange-950/80 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-bold shadow-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-3.5 h-3.5 text-orange-500 fill-orange-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [serviceStreak, " wk streak"] })]
				})]
			}),
			dueParts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl p-4 bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-900 dark:text-amber-200",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
						className: "text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300",
						children: [
							"Maintenance Alert: ",
							dueParts.length,
							" Part",
							dueParts.length === 1 ? "" : "s",
							" Due"
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs text-amber-700 dark:text-amber-300 mt-0.5",
						children: [dueParts.map((p) => p.name).join(", "), " exceeded recommended service interval. Inspect and replace if worn."]
					})]
				})]
			}),
			task && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400",
								children: ["Focus: ", task.focus]
							}), isDone ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-3 h-3" }), " Completed"]
							}) : isSkipped ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400",
								children: "Skipped this week"
							}) : task.status === "due" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center gap-1",
								children: "Due for Tune-up"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3 h-3" }), " Upcoming"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-base font-bold text-slate-900 dark:text-white mt-1.5 leading-snug",
							children: task.title
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "text-right shrink-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xs font-mono font-bold text-amber-600 dark:text-amber-400",
								children: [
									checkedStepsCount,
									" / ",
									totalStepsCount
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-[10px] text-slate-400",
								children: "tasks"
							})]
						})]
					}),
					task.safetyNote && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "w-4 h-4 text-amber-500 shrink-0 mt-0.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "leading-relaxed",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
									className: "font-semibold text-slate-800 dark:text-slate-200",
									children: "Safety Note:"
								}),
								" ",
								task.safetyNote
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-2",
						children: task.steps.map((step) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: isDone,
							onClick: () => toggleStepChecked(step.id),
							className: `w-full p-3 rounded-2xl border text-left flex items-start gap-3 transition-colors ${step.checked ? "bg-amber-500/10 border-amber-500/40 text-slate-900 dark:text-white" : "bg-slate-50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"} ${isDone ? "opacity-85 cursor-default" : "cursor-pointer"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-0.5 shrink-0",
								children: step.checked ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SquareCheckBig, { className: "w-5 h-5 text-amber-500" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "w-5 h-5 text-slate-400" })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "min-w-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: `text-xs sm:text-sm font-semibold leading-snug ${step.checked ? "text-amber-600 dark:text-amber-400" : ""}`,
									children: step.text
								})
							})]
						}, step.id))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex justify-end pt-1",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] text-slate-400 italic",
							children: "AI-generated, may be wrong"
						})
					}),
					!isDone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
						children: "Tune-up Notes (Optional)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						value: serviceNotes,
						onChange: (e) => setServiceNotes(e.target.value),
						placeholder: "e.g. Cleaned chimney carbon soot and trimmed 2mm charred wick",
						className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row gap-2 pt-2",
						children: [
							!isDone && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: handleMarkDone,
								className: "flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-amber-500 hover:bg-amber-600 text-white active:scale-98 transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mark as Done" })]
							}),
							!isDone && !isSkipped && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setSnoozeMenuOpen(!snoozeMenuOpen),
										className: "py-3 px-4 rounded-xl font-semibold text-xs border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-slate-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Snooze" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "w-3.5 h-3.5 text-slate-400" })
										]
									}),
									snoozeMenuOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "absolute right-0 bottom-full mb-2 w-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 z-30 animate-in fade-in zoom-in-95",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => handleSnooze("3h"),
											className: "w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-3.5 h-3.5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Snooze 3 hours" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => handleSnooze("tomorrow"),
											className: "w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-blue-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Snooze until tomorrow" })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: handleSkip,
										className: "py-3 px-3 rounded-xl font-semibold text-xs border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-1 cursor-pointer",
										title: "Skip this week",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FastForward, { className: "w-3.5 h-3.5 text-slate-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Skip" })]
									})
								]
							}),
							isDone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-500" }),
										"Service logged for this week (",
										task.completedAt ? formatDisplayDate(task.completedAt) : "Done",
										")"
									]
								})
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
								children: "Parts Replacement Tracker"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] text-slate-400",
							children: currentLighter ? currentLighter.name : "Intervals & Dates"
						})]
					}),
					lighters.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1",
							children: "Lighter:"
						}), lighters.map((l) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSelectedLighterId(l.id),
							className: `px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${(currentLighter?.id || activeLighter?.id) === l.id ? "bg-amber-500 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: l.name })]
						}, l.id))]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
						children: currentParts.map((part) => {
							const daysElapsed = part.lastReplacedDate ? Math.floor((Date.now() - new Date(part.lastReplacedDate).getTime()) / 864e5) : 0;
							const isDue = daysElapsed >= part.reminderIntervalDays;
							const pct = Math.min(100, Math.round(daysElapsed / part.reminderIntervalDays * 100));
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `p-4 rounded-2xl border transition-all ${isDue ? "bg-amber-500/10 border-amber-500/40" : "bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
											className: "text-sm font-bold text-slate-900 dark:text-white",
											children: part.name
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 mt-0.5",
											children: [
												"Last replaced: ",
												formatDisplayDate(part.lastReplacedDate),
												" (",
												daysElapsed,
												"d ago)"
											]
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `text-[10px] font-bold px-2 py-0.5 rounded-md ${isDue ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 animate-pulse" : "bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300"}`,
											children: isDue ? "Replace Due" : `${daysElapsed}/${part.reminderIntervalDays}d`
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mt-3",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: `h-full rounded-full transition-all ${isDue ? "bg-amber-500" : "bg-emerald-500"}`,
											style: { width: `${pct}%` }
										})
									}),
									editingPartId === part.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2 mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "number",
												min: 1,
												max: 365,
												value: customInterval,
												onChange: (e) => setCustomInterval(parseInt(e.target.value, 10) || 30),
												className: "w-16 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs text-slate-400",
												children: "days"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => handleSaveInterval(part.id),
												className: "px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-500 text-white flex items-center gap-1 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3 h-3" }), " Save"]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setEditingPartId(null),
												className: "text-xs text-slate-400 hover:underline",
												children: "Cancel"
											})
										]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/50",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => {
												setEditingPartId(part.id);
												setCustomInterval(part.reminderIntervalDays);
											},
											className: "text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings2, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [part.reminderIntervalDays, "d interval"] })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => handlePartReplace(part.id),
											className: "px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, { className: "w-3 h-3" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Mark Replaced" })]
										})]
									})
								]
							}, part.id);
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
							children: [
								"Service History (",
								pastWeeklyTasks.length + services.length,
								")"
							]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-[11px] text-slate-400",
						children: "Past weeks & tune-ups"
					})]
				}), pastWeeklyTasks.length === 0 && services.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-slate-400 py-4 text-center",
					children: "No service history yet. Your completed weekly tasks will appear here."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-2.5",
					children: [pastWeeklyTasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-slate-400" }), t.title]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `text-[10px] px-2 py-0.5 rounded-full font-medium ${t.status === "done" ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300" : t.status === "skipped" ? "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400" : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"}`,
									children: t.status === "done" ? "Completed ✓" : t.status === "skipped" ? "Skipped" : "Missed"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Focus: ", t.focus] }), t.completedAt && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "•" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Finished: ", formatDisplayDate(t.completedAt)] })] })]
							}),
							t.steps && t.steps.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "pt-1 flex flex-wrap gap-1",
								children: t.steps.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `text-[10px] px-2 py-0.5 rounded-md ${s.checked ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium" : "bg-slate-100 dark:bg-slate-800 text-slate-400 line-through"}`,
									children: s.text
								}, s.id))
							}),
							t.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-slate-500 dark:text-slate-400 italic pt-0.5",
								children: [
									"“",
									t.notes,
									"”"
								]
							})
						]
					}, t.id)), services.filter((s) => !pastWeeklyTasks.some((t) => t.completedAt?.startsWith(s.serviceDate))).map((svc) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-slate-400" }), formatDisplayDate(svc.serviceDate)]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium",
								children: "Tune-up Completed"
							})]
						}), svc.notes && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[11px] text-slate-500 dark:text-slate-400 italic",
							children: [
								"“",
								svc.notes,
								"”"
							]
						})]
					}, svc.id))]
				})]
			})
		]
	});
}
export { ServiceView };
