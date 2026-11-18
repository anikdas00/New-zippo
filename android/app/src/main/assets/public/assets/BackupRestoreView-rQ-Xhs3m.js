import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { P as require_react, a as CircleCheck, k as require_jsx_runtime, r as useToast, s as createLucideIcon, u as useData } from "./ToastContext-tojQj_6s.js";
import { B as Download, V as Database, a as TypedVerificationModal, f as formatDisplayDate, h as TriangleAlert, p as formatDisplayTime, t as saveAndShareFile, x as Shield } from "./index-xbW40MLs.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FileJson = createLucideIcon("file-json", [
	["path", {
		d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
		key: "1rqfz7"
	}],
	["path", {
		d: "M14 2v4a2 2 0 0 0 2 2h4",
		key: "tnqrlb"
	}],
	["path", {
		d: "M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1",
		key: "1oajmo"
	}],
	["path", {
		d: "M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1",
		key: "mpwhp6"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FileSpreadsheet = createLucideIcon("file-spreadsheet", [
	["path", {
		d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
		key: "1rqfz7"
	}],
	["path", {
		d: "M14 2v4a2 2 0 0 0 2 2h4",
		key: "tnqrlb"
	}],
	["path", {
		d: "M8 13h2",
		key: "yr2amv"
	}],
	["path", {
		d: "M14 13h2",
		key: "un5t4a"
	}],
	["path", {
		d: "M8 17h2",
		key: "2yhykz"
	}],
	["path", {
		d: "M14 17h2",
		key: "10kma7"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Upload = createLucideIcon("upload", [
	["path", {
		d: "M12 3v12",
		key: "1x0j5s"
	}],
	["path", {
		d: "m17 8-5-5-5 5",
		key: "7q97r8"
	}],
	["path", {
		d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
		key: "ih7n3h"
	}]
]);
// src/components/views/BackupRestoreView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function BackupRestoreView() {
	const { exportBackupJson, importBackupJson, refills, bottles, lighters, services } = useData();
	const { showToast } = useToast();
	const fileInputRef = (0, import_react.useRef)(null);
	const [preview, setPreview] = (0, import_react.useState)(null);
	const [parseError, setParseError] = (0, import_react.useState)("");
	const [isImportModalOpen, setIsImportModalOpen] = (0, import_react.useState)(false);
	const [isImporting, setIsImporting] = (0, import_react.useState)(false);
	const handleExportJson = async () => {
		try {
			const jsonStr = exportBackupJson();
			const dateTag = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
			await saveAndShareFile({
				filename: `zippo-tracker-backup-${dateTag}.json`,
				mimeType: "application/json",
				data: jsonStr,
				title: "Zippo Tracker Backup",
				dialogTitle: "Export Backup JSON",
				successMessage: "Backup JSON ready to save or share!"
			});
		} catch (err) {
			showToast(`Export failed: ${err.message}`, "error");
		}
	};
	const handleExportCsv = async () => {
		if (refills.length === 0) {
			showToast("No refills to export.", "info");
			return;
		}
		const headers = [
			"Refill ID",
			"Date",
			"Time",
			"Amount ML",
			"Lighter",
			"Canister / Bottle",
			"Notes"
		];
		const rows = refills.map((r) => {
			const d = new Date(r.timestamp);
			return [
				r.id,
				formatDisplayDate(d),
				formatDisplayTime(d),
				r.amountMl,
				`"${(r.lighterName || "Standard Zippo").replace(/"/g, "\"\"")}"`,
				`"${(r.bottleName || "Default Canister").replace(/"/g, "\"\"")}"`,
				`"${(r.notes || "").replace(/"/g, "\"\"")}"`
			].join(",");
		});
		const csvContent = [headers.join(","), ...rows].join("\n");
		const dateTag = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
		await saveAndShareFile({
			filename: `zippo-refills-${dateTag}.csv`,
			mimeType: "text/csv;charset=utf-8;",
			data: csvContent,
			title: "Zippo Refills Export",
			dialogTitle: "Export Refills CSV",
			successMessage: "Refills CSV ready to save or share!"
		});
	};
	const handleFileChange = (e) => {
		setParseError("");
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (event) => {
			try {
				const content = event.target?.result;
				const parsed = JSON.parse(content);
				if (!parsed || typeof parsed !== "object") throw new Error("File does not contain valid JSON data.");
				const refillCount = Array.isArray(parsed.refills) ? parsed.refills.length : 0;
				const bottleCount = Array.isArray(parsed.bottles) ? parsed.bottles.length : 0;
				const lighterCount = Array.isArray(parsed.lighters) ? parsed.lighters.length : 0;
				const serviceCount = Array.isArray(parsed.services) ? parsed.services.length : 0;
				if (refillCount === 0 && bottleCount === 0 && lighterCount === 0 && serviceCount === 0) throw new Error("No compatible Zippo Tracker records found in this file.");
				setPreview({
					refills: refillCount,
					bottles: bottleCount,
					lighters: lighterCount,
					services: serviceCount,
					rawJson: content
				});
				setIsImportModalOpen(true);
			} catch (err) {
				setParseError(err.message || "Failed to read backup file.");
				setPreview(null);
			}
		};
		reader.readAsText(file);
		e.target.value = "";
	};
	const handleConfirmImport = async () => {
		if (!preview) return;
		setIsImporting(true);
		try {
			const result = await importBackupJson(preview.rawJson);
			showToast(`Imported ${result.refills} refills, ${result.bottles} bottles, ${result.lighters} lighters!`, "success");
			setPreview(null);
			setIsImportModalOpen(false);
		} catch (err) {
			showToast(`Import error: ${err.message}`, "error");
		} finally {
			setIsImporting(false);
		}
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-6 pb-16 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-3 pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Database, { className: "w-5 h-5" })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-xl font-extrabold text-slate-900 dark:text-white leading-tight",
					children: "Backup & Restore"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[11px] text-slate-500 dark:text-slate-400",
					children: "Export your data for safekeeping or restore onto a new device"
				})] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
					children: "Stored Cloud Data"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid grid-cols-2 sm:grid-cols-4 gap-2.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block text-[10px] uppercase font-bold text-slate-400",
								children: "Refills"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-lg font-mono font-extrabold text-slate-900 dark:text-white",
								children: refills.length
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block text-[10px] uppercase font-bold text-slate-400",
								children: "Bottles"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-lg font-mono font-extrabold text-slate-900 dark:text-white",
								children: bottles.length
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block text-[10px] uppercase font-bold text-slate-400",
								children: "Lighters"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-lg font-mono font-extrabold text-slate-900 dark:text-white",
								children: lighters.length
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block text-[10px] uppercase font-bold text-slate-400",
								children: "Services"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-lg font-mono font-extrabold text-slate-900 dark:text-white",
								children: services.length
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
							children: "Export Data"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
						children: "Download your complete history. Backups include all canisters, lighters, refills, parts history, and custom layout configurations."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col sm:flex-row gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleExportJson,
							className: "flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileJson, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Export Backup (JSON)" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleExportCsv,
							className: "flex-1 py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileSpreadsheet, { className: "w-4 h-4 text-emerald-600 dark:text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Export Refills (CSV)" })]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "w-4 h-4 text-emerald-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Zero Security Risk:" }), " Password credentials and cryptographic salts are permanently excluded from JSON exports."] })]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400",
							children: "Restore From Backup"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed",
						children: "Select a previously exported Zippo Tracker JSON backup file. The app validates the format, previews the contents, and automatically skips existing records to prevent duplicates."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: fileInputRef,
						type: "file",
						accept: ".json,application/json",
						onChange: handleFileChange,
						className: "hidden"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => fileInputRef.current?.click(),
						className: "w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-500 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer bg-slate-50/50 dark:bg-slate-800/40",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Choose JSON Backup File" })]
					}),
					parseError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-4 h-4 text-rose-500 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: parseError })]
					})
				]
			}),
			preview && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TypedVerificationModal, {
				isOpen: isImportModalOpen,
				onClose: () => {
					setIsImportModalOpen(false);
					setPreview(null);
				},
				onConfirm: handleConfirmImport,
				actionType: "add",
				expectedWord: "add",
				summaryLine: `Import ${preview.refills} refills, ${preview.bottles} bottles, and ${preview.lighters} lighters`,
				toastMessage: "Data restored successfully",
				confirmLabel: isImporting ? "Importing..." : "Restore Data",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "space-y-3.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-300 space-y-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "font-bold flex items-center gap-1.5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "w-4 h-4 text-emerald-500 shrink-0" }), "Backup Validated"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] leading-relaxed text-slate-600 dark:text-slate-300",
							children: "The file was verified. Existing records with identical IDs are skipped automatically."
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-2 text-center text-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] text-slate-400 uppercase font-bold block",
									children: "Refills"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono font-bold text-slate-900 dark:text-white",
									children: preview.refills
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] text-slate-400 uppercase font-bold block",
									children: "Bottles"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono font-bold text-slate-900 dark:text-white",
									children: preview.bottles
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] text-slate-400 uppercase font-bold block",
									children: "Lighters"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono font-bold text-slate-900 dark:text-white",
									children: preview.lighters
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] text-slate-400 uppercase font-bold block",
									children: "Services"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-mono font-bold text-slate-900 dark:text-white",
									children: preview.services
								})]
							})
						]
					})]
				})
			})
		]
	});
}
export { BackupRestoreView };
