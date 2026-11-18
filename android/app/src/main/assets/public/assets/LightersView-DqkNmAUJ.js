import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { P as require_react, k as require_jsx_runtime, r as useToast, u as useData } from "./ToastContext-tojQj_6s.js";
import { L as Flame, O as Plus, _ as Trash2, a as TypedVerificationModal, f as formatDisplayDate, h as TriangleAlert, k as Pen, q as Check } from "./index-xbW40MLs.js";
// src/components/views/LightersView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var LIGHTER_FINISHES = [
	"Brushed Chrome",
	"Street Chrome",
	"High Polish Chrome",
	"Brushed Brass",
	"High Polish Brass",
	"1941 Replica",
	"Armor Case",
	"Matte Black",
	"Antique Silver",
	"Venetian Brass"
];
function LightersView() {
	const { lighters, activeLighter, setActiveLighter, addLighter, editLighter, deleteLighter, refills } = useData();
	const { showToast } = useToast();
	const [isAddOpen, setIsAddOpen] = (0, import_react.useState)(false);
	const [newName, setNewName] = (0, import_react.useState)("");
	const [newFinish, setNewFinish] = (0, import_react.useState)("Brushed Chrome");
	const [editingLighter, setEditingLighter] = (0, import_react.useState)(null);
	const [editName, setEditName] = (0, import_react.useState)("");
	const [editFinish, setEditFinish] = (0, import_react.useState)("Brushed Chrome");
	const [deletingLighter, setDeletingLighter] = (0, import_react.useState)(null);
	const [refillAction, setRefillAction] = (0, import_react.useState)("move");
	const [targetLighterId, setTargetLighterId] = (0, import_react.useState)("");
	const handleStartAdd = () => {
		setNewName("");
		setNewFinish("Brushed Chrome");
		setIsAddOpen(true);
	};
	const handleConfirmAdd = async () => {
		if (!newName.trim()) return;
		await addLighter(newName.trim(), newFinish);
		setIsAddOpen(false);
		showToast(`Added ${newName.trim()}!`, "success");
	};
	const handleStartEdit = (lighter) => {
		setEditingLighter(lighter);
		setEditName(lighter.name);
		setEditFinish(lighter.finish || "Brushed Chrome");
	};
	const handleSaveEdit = async (e) => {
		e.preventDefault();
		if (!editingLighter || !editName.trim()) return;
		await editLighter(editingLighter.id, {
			name: editName.trim(),
			finish: editFinish
		});
		setEditingLighter(null);
		showToast("Lighter updated!", "success");
	};
	const handleStartDelete = (lighter) => {
		setDeletingLighter(lighter);
		setRefillAction("move");
		const otherLighters = lighters.filter((l) => l.id !== lighter.id);
		if (otherLighters.length > 0) setTargetLighterId(otherLighters[0].id);
		else setTargetLighterId("");
	};
	const handleConfirmDelete = async () => {
		if (!deletingLighter) return;
		await deleteLighter(deletingLighter.id, refillAction, targetLighterId);
		showToast(`Deleted ${deletingLighter.name}`, "info");
		setDeletingLighter(null);
	};
	const getLighterStats = (lighterId) => {
		const lighterRefills = refills.filter((r) => r.lighterId === lighterId || !r.lighterId && lighterId.includes("default"));
		const totalMl = lighterRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
		const lastRefill = lighterRefills.length > 0 ? lighterRefills[0] : null;
		return {
			count: lighterRefills.length,
			totalMl: Number(totalMl.toFixed(1)),
			lastDate: lastRefill?.timestamp ? formatDisplayDate(lastRefill.timestamp) : null
		};
	};
	const deletingRefillCount = deletingLighter ? refills.filter((r) => r.lighterId === deletingLighter.id || !r.lighterId && deletingLighter.id.includes("default")).length : 0;
	const eligibleMoveTargets = lighters.filter((l) => l.id !== deletingLighter?.id);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-5 pb-16 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-xl font-extrabold text-slate-900 dark:text-white leading-tight",
						children: "My Lighters"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400",
						children: "Manage your Zippo collection and active fuel assignments"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: handleStartAdd,
					className: "flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all cursor-pointer",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Add Lighter" })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-3",
				children: lighters.map((lighter) => {
					const isActive = activeLighter?.id === lighter.id;
					const stats = getLighterStats(lighter.id);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `rounded-3xl p-5 border transition-all ${isActive ? "bg-amber-500/5 dark:bg-amber-950/20 border-amber-500/40 dark:border-amber-500/30 shadow-md shadow-amber-500/5 ring-1 ring-amber-500/30" : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800/80 shadow-xs"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-start gap-3 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: `w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${isActive ? "bg-amber-500 text-white shadow-sm shadow-amber-500/30" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-6 h-6" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 flex-wrap",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
													className: "text-base font-bold text-slate-900 dark:text-white truncate",
													children: lighter.name
												}),
												isActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500 text-white shadow-xs",
													children: "Active"
												}),
												lighter.isDefault && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400",
													children: "Primary"
												})
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-amber-600 dark:text-amber-400 font-semibold mt-0.5",
											children: lighter.finish || "Standard Chrome"
										})]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1 shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleStartEdit(lighter),
										className: "p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
										"aria-label": `Edit ${lighter.name}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pen, { className: "w-4 h-4" })
									}), lighters.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => handleStartDelete(lighter),
										className: "p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors",
										"aria-label": `Delete ${lighter.name}`,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-4 h-4" })
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 text-center",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] text-slate-400 font-medium uppercase tracking-wider",
											children: "Refills"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-extrabold font-mono text-slate-800 dark:text-slate-100",
											children: stats.count
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] text-slate-400 font-medium uppercase tracking-wider",
											children: "Total Fuel"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-sm font-extrabold font-mono text-slate-800 dark:text-slate-100",
											children: [stats.totalMl, " ML"]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-[10px] text-slate-400 font-medium uppercase tracking-wider",
											children: "Last Refill"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block mt-0.5",
											children: stats.lastDate || "None yet"
										})]
									})
								]
							}),
							!isActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-3.5",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setActiveLighter(lighter.id),
									className: "w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-white dark:hover:bg-amber-500 text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Set as Active Lighter" })]
								})
							})
						]
					}, lighter.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypedVerificationModal, {
				isOpen: isAddOpen,
				onClose: () => setIsAddOpen(false),
				onConfirm: handleConfirmAdd,
				actionType: "add",
				expectedWord: "add",
				summaryLine: `Add lighter "${newName || "New Zippo"}" (${newFinish})`,
				toastMessage: "Lighter added",
				confirmLabel: "Create Lighter",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5",
						children: ["Lighter Name ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-rose-500",
							children: "*"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "text",
						value: newName,
						onChange: (e) => setNewName(e.target.value),
						placeholder: "e.g. 1941 Replica or Everyday Carry",
						className: "w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50",
						style: { fontSize: "16px" },
						autoFocus: true
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5",
						children: "Case Finish / Model"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
						value: newFinish,
						onChange: (e) => setNewFinish(e.target.value),
						className: "w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50",
						children: LIGHTER_FINISHES.map((finish) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: finish,
							children: finish
						}, finish))
					})] })]
				})
			}),
			editingLighter && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 flex items-center justify-center px-4 safe-pt safe-pb bg-black/60 backdrop-blur-xs animate-in fade-in duration-150",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 safe-dialog-max-h overflow-y-auto",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
							className: "text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pen, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Rename Lighter" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setEditingLighter(null),
							className: "text-slate-400 hover:text-slate-600 text-xs font-semibold p-1",
							children: "Cancel"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
						onSubmit: handleSaveEdit,
						className: "space-y-3.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Lighter Name"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								value: editName,
								onChange: (e) => setEditName(e.target.value),
								className: "w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
								style: { fontSize: "16px" }
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
								children: "Finish"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: editFinish,
								onChange: (e) => setEditFinish(e.target.value),
								className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
								children: LIGHTER_FINISHES.map((finish) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: finish,
									children: finish
								}, finish))
							})] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-2 pt-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setEditingLighter(null),
									className: "flex-1 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
									children: "Cancel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "submit",
									disabled: !editName.trim(),
									className: "flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 text-white disabled:opacity-50",
									children: "Save Changes"
								})]
							})
						]
					})]
				})
			}),
			deletingLighter && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypedVerificationModal, {
				isOpen: true,
				onClose: () => setDeletingLighter(null),
				onConfirm: handleConfirmDelete,
				actionType: "delete",
				expectedWord: "delete",
				summaryLine: `Delete "${deletingLighter.name}" ${deletingRefillCount > 0 ? refillAction === "move" ? `and reassign ${deletingRefillCount} refills` : `and permanently remove ${deletingRefillCount} refills` : ""}`,
				toastMessage: "Lighter deleted",
				confirmLabel: "Delete Lighter",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-800 dark:text-rose-300 space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "font-bold flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" }), "Delete Lighter Confirmation"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[11px] leading-relaxed",
							children: [
								"You are about to delete ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: deletingLighter.name }),
								"."
							]
						})]
					}), deletingRefillCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs font-bold text-slate-800 dark:text-slate-200",
							children: [
								"This lighter has ",
								deletingRefillCount,
								" refill",
								deletingRefillCount > 1 ? "s" : "",
								":"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "radio",
										name: "refillAction",
										checked: refillAction === "move",
										onChange: () => setRefillAction("move"),
										className: "mt-0.5 text-amber-500 focus:ring-amber-500"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-semibold block",
										children: "Move refills to another lighter"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[11px] text-slate-500",
										children: "Preserves your fuel history and links refills to the selected lighter."
									})] })]
								}),
								refillAction === "move" && eligibleMoveTargets.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "pl-6 pt-1",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
										value: targetLighterId,
										onChange: (e) => setTargetLighterId(e.target.value),
										className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white",
										children: eligibleMoveTargets.map((l) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
											value: l.id,
											children: [
												l.name,
												" (",
												l.finish,
												")"
											]
										}, l.id))
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "radio",
										name: "refillAction",
										checked: refillAction === "delete",
										onChange: () => setRefillAction("delete"),
										className: "mt-0.5 text-rose-500 focus:ring-rose-500"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-semibold text-rose-600 dark:text-rose-400 block",
										children: "Delete these refills permanently"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-[11px] text-slate-500",
										children: [
											"Removes all ",
											deletingRefillCount,
											" refill records associated with this lighter."
										]
									})] })]
								})
							]
						})]
					})]
				})
			})
		]
	});
}
export { LightersView };
