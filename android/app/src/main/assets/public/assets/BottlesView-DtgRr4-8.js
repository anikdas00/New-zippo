import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { N as require_react, k as require_jsx_runtime, r as useToast, u as useData } from "./ToastContext-BzzTZx7Q.js";
import { H as Cylinder, O as Plus, _ as Trash2, a as TypedVerificationModal, d as formatDateTime, i as NewBottleModal, k as Pen } from "./index-bMn696Kg.js";
// src/components/views/BottlesView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function BottlesView() {
	const { bottles, activeBottle, refills, profile, editBottle, deleteBottle, setActiveBottle } = useData();
	const { showToast } = useToast();
	const [isNewBottleModalOpen, setIsNewBottleModalOpen] = (0, import_react.useState)(false);
	const [bottleToEdit, setBottleToEdit] = (0, import_react.useState)(null);
	const [bottleToDelete, setBottleToDelete] = (0, import_react.useState)(null);
	const [editPrice, setEditPrice] = (0, import_react.useState)("");
	const [editSize, setEditSize] = (0, import_react.useState)("");
	const [editStartDate, setEditStartDate] = (0, import_react.useState)("");
	const currency = profile?.currencySymbol || "৳";
	const startEdit = (bottle) => {
		setBottleToEdit(bottle);
		setEditPrice(String(bottle.price || 450));
		setEditSize(String(bottle.sizeMl || 130));
		if (bottle.startDate) {
			const d = new Date(bottle.startDate);
			const tzOffset = d.getTimezoneOffset() * 6e4;
			setEditStartDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
		} else setEditStartDate("");
	};
	const handleConfirmEdit = async () => {
		if (!bottleToEdit) return;
		const parsedPrice = parseFloat(editPrice) || bottleToEdit.price;
		const parsedSize = parseFloat(editSize) || bottleToEdit.sizeMl;
		const isoStart = editStartDate ? new Date(editStartDate).toISOString() : bottleToEdit.startDate;
		await editBottle(bottleToEdit.id, {
			price: parsedPrice,
			pricePaid: parsedPrice,
			sizeMl: parsedSize,
			totalCapacityMl: parsedSize,
			startDate: isoStart
		});
		setBottleToEdit(null);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 pb-14 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cylinder, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-lg font-bold text-slate-900 dark:text-white leading-tight",
						children: "Fuel Bottles History"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400",
						children: "Canister timeline, longevity & consumption"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => setIsNewBottleModalOpen(true),
					className: "flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-colors",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "New Bottle" })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "space-y-3",
				children: bottles.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-3xl p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cylinder, { className: "w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm font-bold text-slate-700 dark:text-slate-300",
							children: "No Bottles Recorded"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-400 mt-1 mb-4",
							children: "Tap New Bottle to add your first lighter fluid canister."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setIsNewBottleModalOpen(true),
							className: "px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-white shadow-xs",
							children: "Add First Bottle"
						})
					]
				}) : bottles.map((bottle) => {
					const isActive = !bottle.endDate && !bottle.isArchived;
					const bottleRefills = refills.filter((r) => {
						if (r.bottleId && r.bottleId === bottle.id) return true;
						if (bottle.startDate) {
							if (r.timestamp < bottle.startDate) return false;
							if (bottle.endDate && r.timestamp > bottle.endDate) return false;
							return true;
						}
						return false;
					});
					const mlUsed = bottleRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
					const refillsCount = bottleRefills.length;
					const startD = bottle.startDate ? new Date(bottle.startDate) : new Date(bottle.createdAt || 0);
					const formattedStart = formatDateTime(startD);
					let formattedEnd = "In use";
					let durationText = "";
					if (bottle.endDate) {
						const endD = new Date(bottle.endDate);
						formattedEnd = formatDateTime(endD);
						const diffDays = Math.max(1, Math.round((endD.getTime() - startD.getTime()) / 864e5));
						durationText = `Lasted ${diffDays} day${diffDays === 1 ? "" : "s"}`;
					} else {
						const nowDiff = Math.max(0, Math.round((Date.now() - startD.getTime()) / 864e5));
						durationText = nowDiff === 0 ? "Started today" : `Active for ${nowDiff} day${nowDiff === 1 ? "" : "s"}`;
					}
					const capacity = bottle.sizeMl || 130;
					Math.max(0, bottle.currentLevelMl);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `rounded-2xl p-4 border transition-all ${isActive ? "bg-amber-500/5 dark:bg-amber-950/20 border-amber-500/50 shadow-xs ring-1 ring-amber-500/30" : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800/80"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-start justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-2.5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold flex items-center justify-center font-mono text-sm",
										children: ["#", bottle.bottleNumber]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-sm font-bold text-slate-900 dark:text-white leading-tight",
											children: [
												"Bottle #",
												bottle.bottleNumber,
												" (",
												capacity,
												" ML)"
											]
										}), isActive ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" }), "In use"]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400",
											children: "Archived"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-amber-600 dark:text-amber-400 font-semibold mt-0.5",
										children: durationText
									})] })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => startEdit(bottle),
										className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800",
										title: "Edit bottle (requires password)",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pen, { className: "w-3.5 h-3.5" })
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setBottleToDelete(bottle),
										className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40",
										title: "Delete bottle",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "w-3.5 h-3.5" })
									})]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 text-slate-500 dark:text-slate-400",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] uppercase font-bold text-slate-400 block",
									children: "Start"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-medium text-slate-700 dark:text-slate-300",
									children: formattedStart
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] uppercase font-bold text-slate-400 block",
									children: "End"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-medium text-slate-700 dark:text-slate-300",
									children: formattedEnd
								})] })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
											className: "text-slate-900 dark:text-white font-mono",
											children: [mlUsed.toFixed(1), " ML"]
										}), " used"] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "·" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
												className: "text-slate-900 dark:text-white font-mono",
												children: refillsCount
											}),
											" refill",
											refillsCount === 1 ? "" : "s"
										] })
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono font-bold text-amber-600 dark:text-amber-400",
									children: [currency, bottle.price]
								})]
							})
						]
					}, bottle.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NewBottleModal, {
				isOpen: isNewBottleModalOpen,
				onClose: () => setIsNewBottleModalOpen(false)
			}),
			bottleToDelete && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypedVerificationModal, {
				isOpen: true,
				onClose: () => setBottleToDelete(null),
				onConfirm: async () => {
					await deleteBottle(bottleToDelete.id);
					setBottleToDelete(null);
				},
				actionType: "delete",
				expectedWord: "delete",
				summaryLine: `Delete Bottle #${bottleToDelete.bottleNumber} (${bottleToDelete.sizeMl} ML)`,
				toastMessage: "Bottle deleted",
				confirmLabel: "Delete Bottle",
				requirePassword: true
			}),
			bottleToEdit && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypedVerificationModal, {
				isOpen: true,
				onClose: () => setBottleToEdit(null),
				onConfirm: handleConfirmEdit,
				actionType: "add",
				expectedWord: "add",
				summaryLine: `Update Bottle #${bottleToEdit.bottleNumber}`,
				toastMessage: "Bottle updated",
				confirmLabel: "Save Changes",
				requirePassword: true,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: "Size (ML)"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							value: editSize,
							onChange: (e) => setEditSize(e.target.value),
							className: "w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
							style: { fontSize: "16px" }
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
							children: [
								"Price (",
								currency,
								")"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							type: "number",
							value: editPrice,
							onChange: (e) => setEditPrice(e.target.value),
							className: "w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
							style: { fontSize: "16px" }
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1",
						children: "Start Date & Time"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						type: "datetime-local",
						value: editStartDate,
						onChange: (e) => setEditStartDate(e.target.value),
						className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white",
						style: { fontSize: "16px" }
					})] })]
				})
			})
		]
	});
}
export { BottlesView };
