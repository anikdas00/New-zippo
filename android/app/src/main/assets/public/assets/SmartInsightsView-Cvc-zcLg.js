import { r as __toESM } from "./rolldown-runtime-SbdDWaPq.js";
import { P as require_react, g as isApiConfigured, i as X, k as require_jsx_runtime, m as fetchWithAuth, r as useToast, s as createLucideIcon, u as useData } from "./ToastContext-tojQj_6s.js";
import { n as ArrowLeft, t as Share2 } from "./share-2-CE_C12V6.js";
import { B as Download, G as ChevronRight, J as Calendar, L as Flame, P as Layers, W as Clock, b as Sparkles, f as formatDisplayDate, g as TrendingUp, h as TriangleAlert, n as shareText, t as saveAndShareFile } from "./index-xbW40MLs.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var DollarSign = createLucideIcon("dollar-sign", [["line", {
	x1: "12",
	x2: "12",
	y1: "2",
	y2: "22",
	key: "7eqyqh"
}], ["path", {
	d: "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
	key: "1b0p4s"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Gauge = createLucideIcon("gauge", [["path", {
	d: "m12 14 4-4",
	key: "9kzdfg"
}], ["path", {
	d: "M3.34 19a10 10 0 1 1 17.32 0",
	key: "19p75a"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var TrendingDown = createLucideIcon("trending-down", [["path", {
	d: "M16 17h6v-6",
	key: "t6n2it"
}], ["path", {
	d: "m22 17-8.5-8.5-5 5L2 7",
	key: "x473p"
}]]);
// src/components/MonthlyReportCardModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function MonthlyReportCardModal({ isOpen, onClose }) {
	const { refills, bottles, activeBottle, activeLighter, profile } = useData();
	const { showToast } = useToast();
	const canvasRef = (0, import_react.useRef)(null);
	const [selectedMonth, setSelectedMonth] = (0, import_react.useState)(() => {
		const d = /* @__PURE__ */ new Date();
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
	});
	const [imageUrl, setImageUrl] = (0, import_react.useState)("");
	const [imageBlob, setImageBlob] = (0, import_react.useState)(null);
	const availableMonths = import_react.useMemo(() => {
		const monthsSet = /* @__PURE__ */ new Set();
		const now = /* @__PURE__ */ new Date();
		monthsSet.add(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
		refills.forEach((r) => {
			if (r.timestamp) {
				const d = new Date(r.timestamp);
				if (!isNaN(d.getTime())) monthsSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
			}
		});
		return Array.from(monthsSet).sort().reverse();
	}, [refills]);
	const currency = profile?.currencySymbol || "৳";
	const monthStats = import_react.useMemo(() => {
		const [yearStr, monthStr] = selectedMonth.split("-");
		const year = parseInt(yearStr, 10);
		const month = parseInt(monthStr, 10) - 1;
		const monthRefills = refills.filter((r) => {
			const d = new Date(r.timestamp);
			return d.getFullYear() === year && d.getMonth() === month;
		});
		const totalMl = monthRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
		const refillCount = monthRefills.length;
		const avgRefillMl = refillCount > 0 ? (totalMl / refillCount).toFixed(1) : "0";
		const costPerMl = (activeBottle?.price || 450) / (activeBottle?.sizeMl || 130);
		const estimatedCost = Math.round(totalMl * costPerMl);
		const burnRatePerDay = (totalMl / new Date(year, month + 1, 0).getDate()).toFixed(1);
		return {
			monthName: new Date(year, month, 1).toLocaleDateString("en-US", {
				month: "long",
				year: "numeric"
			}),
			totalMl: Number(totalMl.toFixed(1)),
			refillCount,
			avgRefillMl,
			estimatedCost,
			burnRatePerDay,
			bottleRemaining: activeBottle?.currentLevelMl ?? 130
		};
	}, [
		selectedMonth,
		refills,
		activeBottle
	]);
	(0, import_react.useEffect)(() => {
		if (!isOpen) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const width = 1080;
		const height = 1350;
		canvas.width = width;
		canvas.height = height;
		const bgGrad = ctx.createLinearGradient(0, 0, width, height);
		bgGrad.addColorStop(0, "#090d16");
		bgGrad.addColorStop(.5, "#0e1626");
		bgGrad.addColorStop(1, "#070a12");
		ctx.fillStyle = bgGrad;
		ctx.fillRect(0, 0, width, height);
		const glow1 = ctx.createRadialGradient(200, 250, 10, 200, 250, 380);
		glow1.addColorStop(0, "rgba(245, 158, 11, 0.15)");
		glow1.addColorStop(1, "rgba(245, 158, 11, 0)");
		ctx.fillStyle = glow1;
		ctx.fillRect(0, 0, width, height);
		const glow2 = ctx.createRadialGradient(880, 1e3, 20, 880, 1e3, 450);
		glow2.addColorStop(0, "rgba(234, 88, 12, 0.12)");
		glow2.addColorStop(1, "rgba(234, 88, 12, 0)");
		ctx.fillStyle = glow2;
		ctx.fillRect(0, 0, width, height);
		ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
		ctx.lineWidth = 4;
		ctx.strokeRect(40, 40, 1e3, 1270);
		ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
		ctx.fillRect(60, 60, 960, 1230);
		ctx.textAlign = "center";
		ctx.font = "64px sans-serif";
		ctx.fillText("🔥", width / 2, 160);
		ctx.font = "bold 32px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#f59e0b";
		ctx.letterSpacing = "4px";
		ctx.fillText("ZIPPO REFILL TRACKER", width / 2, 220);
		ctx.font = "500 24px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#94a3b8";
		ctx.letterSpacing = "1px";
		ctx.fillText("MONTHLY FUEL PERFORMANCE REPORT", width / 2, 260);
		ctx.strokeStyle = "rgba(245, 158, 11, 0.2)";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(120, 300);
		ctx.lineTo(960, 300);
		ctx.stroke();
		ctx.font = "bold 56px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#ffffff";
		ctx.fillText(monthStats.monthName.toUpperCase(), width / 2, 380);
		const lighterText = `LIGHTER: ${(activeLighter?.name || "Standard Zippo").toUpperCase()} (${activeLighter?.finish || "BRUSHED CHROME"})`;
		ctx.font = "bold 22px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#fbbf24";
		ctx.fillText(lighterText, width / 2, 425);
		ctx.fillStyle = "rgba(245, 158, 11, 0.08)";
		ctx.beginPath();
		ctx.roundRect(140, 465, 800, 200, 32);
		ctx.fill();
		ctx.strokeStyle = "rgba(245, 158, 11, 0.4)";
		ctx.lineWidth = 2;
		ctx.stroke();
		ctx.font = "600 24px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#fbbf24";
		ctx.fillText("TOTAL FUEL CONSUMED", width / 2, 515);
		ctx.font = "bold 96px \"JetBrains Mono\", monospace, sans-serif";
		ctx.fillStyle = "#ffffff";
		ctx.fillText(`${monthStats.totalMl} ML`, width / 2, 615);
		[
			{
				label: "REFILL COUNT",
				val: `${monthStats.refillCount}`,
				sub: "Times Refilled",
				x: 140,
				y: 700
			},
			{
				label: "ESTIMATED COST",
				val: `${currency}${monthStats.estimatedCost}`,
				sub: "Fluid Expended",
				x: 550,
				y: 700
			},
			{
				label: "AVG REFILL SIZE",
				val: `${monthStats.avgRefillMl} ML`,
				sub: "Per Fill-up",
				x: 140,
				y: 890
			},
			{
				label: "CANISTER REMAINING",
				val: `${monthStats.bottleRemaining} ML`,
				sub: "Active Canister Level",
				x: 550,
				y: 890
			}
		].forEach((card) => {
			ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
			ctx.beginPath();
			ctx.roundRect(card.x, card.y, 390, 160, 24);
			ctx.fill();
			ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
			ctx.lineWidth = 1.5;
			ctx.stroke();
			ctx.textAlign = "left";
			ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
			ctx.fillStyle = "#94a3b8";
			ctx.fillText(card.label, card.x + 28, card.y + 44);
			ctx.font = "bold 44px \"JetBrains Mono\", monospace, sans-serif";
			ctx.fillStyle = "#f8fafc";
			ctx.fillText(card.val, card.x + 28, card.y + 102);
			ctx.font = "18px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
			ctx.fillStyle = "#64748b";
			ctx.fillText(card.sub, card.x + 28, card.y + 134);
		});
		ctx.textAlign = "center";
		ctx.strokeStyle = "rgba(245, 158, 11, 0.2)";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(120, 1100);
		ctx.lineTo(960, 1100);
		ctx.stroke();
		ctx.font = "bold 24px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#f59e0b";
		ctx.fillText("OFFICIAL ZIPPO FUEL REPORT", width / 2, 1160);
		ctx.font = "18px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif";
		ctx.fillStyle = "#64748b";
		ctx.fillText(`Generated on ${(/* @__PURE__ */ new Date()).toLocaleDateString("en-US", { dateStyle: "medium" })} • Personal Lighter Log`, width / 2, 1200);
		canvas.toBlob((blob) => {
			if (blob) {
				setImageBlob(blob);
				const url = URL.createObjectURL(blob);
				setImageUrl(url);
			}
		}, "image/png");
	}, [
		isOpen,
		selectedMonth,
		monthStats,
		activeLighter,
		currency
	]);
	if (!isOpen) return null;
	const handleShare = async () => {
		if (!imageBlob) return;
		await saveAndShareFile({
			filename: `zippo-report-${selectedMonth}.png`,
			mimeType: "image/png",
			data: imageBlob,
			title: `Zippo Fuel Report - ${monthStats.monthName}`,
			dialogTitle: "Share Monthly Report Card",
			successMessage: "Report card shared!"
		});
	};
	const handleDownload = async () => {
		if (!imageBlob) return;
		await saveAndShareFile({
			filename: `zippo-report-${selectedMonth}.png`,
			mimeType: "image/png",
			data: imageBlob,
			title: `Zippo Fuel Report - ${monthStats.monthName}`,
			dialogTitle: "Save Report Card",
			successMessage: "Report card saved!"
		});
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center px-4 safe-pt safe-pb bg-black/75 backdrop-blur-sm animate-in fade-in duration-150",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-5 space-y-4 safe-dialog-max-h overflow-y-auto",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between pb-2 border-b border-slate-800",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm font-bold text-white",
							children: "Monthly Report Card"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "w-4 h-4" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Calendar, { className: "w-3.5 h-3.5 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Select Month" })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
					value: selectedMonth,
					onChange: (e) => setSelectedMonth(e.target.value),
					className: "w-full px-3 py-2 text-xs rounded-xl border border-slate-700 bg-slate-800 text-white font-medium",
					children: availableMonths.map((m) => {
						const [y, mon] = m.split("-");
						const name = new Date(parseInt(y, 10), parseInt(mon, 10) - 1, 1).toLocaleDateString("en-US", {
							month: "long",
							year: "numeric"
						});
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
							value: m,
							children: name
						}, m);
					})
				})] }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
					ref: canvasRef,
					className: "hidden"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "rounded-2xl overflow-hidden border border-amber-500/30 shadow-lg bg-black/40",
					children: imageUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: imageUrl,
						alt: "Monthly Report Preview",
						className: "w-full h-auto object-contain max-h-72 rounded-2xl"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "h-64 flex items-center justify-center text-xs text-slate-500",
						children: "Generating report card..."
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex gap-2 pt-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleShare,
						className: "flex-1 py-3 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Share Card" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleDownload,
						className: "py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-xs border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Download" })]
					})]
				})
			]
		})
	});
}
// src/components/views/SmartInsightsView.tsx
function SmartInsightsView({ onBack, onNavigateSettings }) {
	const { profile, refills, bottles, activeBottle, updateProfileSettings, loading, lighters, activeLighter } = useData();
	const { showToast } = useToast();
	const [period, setPeriod] = (0, import_react.useState)("all");
	const [selectedLighterFilter, setSelectedLighterFilter] = (0, import_react.useState)("all");
	const [isReportCardOpen, setIsReportCardOpen] = (0, import_react.useState)(false);
	const [aiHighlights, setAiHighlights] = (0, import_react.useState)([]);
	const [loadingAi, setLoadingAi] = (0, import_react.useState)(false);
	const [suggestedRefillAmount, setSuggestedRefillAmount] = (0, import_react.useState)(null);
	const currency = profile?.currencySymbol || "৳";
	const defaultAmount = profile?.defaultRefillAmount || 9;
	const isAiEnabled = profile?.aiEnabled !== false;
	const now = Date.now();
	const filteredRefills = (0, import_react.useMemo)(() => {
		let list = refills;
		if (selectedLighterFilter !== "all") list = list.filter((r) => r.lighterId === selectedLighterFilter || !r.lighterId && selectedLighterFilter.includes("default"));
		if (period === "all") return list;
		const cutoff = now - (period === "7d" ? 7 : period === "30d" ? 30 : 90) * 24 * 60 * 60 * 1e3;
		return list.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
	}, [
		refills,
		period,
		now,
		selectedLighterFilter
	]);
	const sortedRefillsAsc = (0, import_react.useMemo)(() => {
		return [...filteredRefills].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
	}, [filteredRefills]);
	const refillIntervalsDays = (0, import_react.useMemo)(() => {
		if (sortedRefillsAsc.length < 2) return [];
		const intervals = [];
		for (let i = 1; i < sortedRefillsAsc.length; i++) {
			const days = (new Date(sortedRefillsAsc[i].timestamp).getTime() - new Date(sortedRefillsAsc[i - 1].timestamp).getTime()) / 864e5;
			if (days >= .05) intervals.push(days);
		}
		return intervals;
	}, [sortedRefillsAsc]);
	const avgRefillInterval = (0, import_react.useMemo)(() => {
		if (!refillIntervalsDays.length) return 0;
		const sum = refillIntervalsDays.reduce((a, b) => a + b, 0);
		return Number((sum / refillIntervalsDays.length).toFixed(1));
	}, [refillIntervalsDays]);
	const shortestRefillInterval = (0, import_react.useMemo)(() => {
		if (!refillIntervalsDays.length) return 0;
		return Number(Math.min(...refillIntervalsDays).toFixed(1));
	}, [refillIntervalsDays]);
	const longestRefillInterval = (0, import_react.useMemo)(() => {
		if (!refillIntervalsDays.length) return 0;
		return Number(Math.max(...refillIntervalsDays).toFixed(1));
	}, [refillIntervalsDays]);
	const medianRefillInterval = (0, import_react.useMemo)(() => {
		if (!refillIntervalsDays.length) return 0;
		const sorted = [...refillIntervalsDays].sort((a, b) => a - b);
		const mid = Math.floor(sorted.length / 2);
		if (sorted.length % 2 === 0) return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1));
		return Number(sorted[mid].toFixed(1));
	}, [refillIntervalsDays]);
	const sortedBottlesChronological = (0, import_react.useMemo)(() => {
		return [...bottles].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
	}, [bottles]);
	const bottleDurationData = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		const finishedDurations = [];
		for (let i = 0; i < sortedBottlesChronological.length; i++) {
			const current = sortedBottlesChronological[i];
			const next = sortedBottlesChronological[i + 1];
			const startTime = new Date(current.startDate).getTime();
			if (next) {
				const nextStart = new Date(next.startDate).getTime();
				const days = Math.max(1, Math.round((nextStart - startTime) / 864e5));
				map.set(current.id, {
					days,
					isOngoing: false
				});
				finishedDurations.push(days);
			} else if (current.endDate && current.endDate !== "In use") {
				const endTime = new Date(current.endDate).getTime();
				const days = Math.max(1, Math.round((endTime - startTime) / 864e5));
				map.set(current.id, {
					days,
					isOngoing: false
				});
				finishedDurations.push(days);
			} else {
				const days = Math.max(1, Math.floor((now - startTime) / 864e5));
				map.set(current.id, {
					days,
					isOngoing: true
				});
			}
		}
		return {
			map,
			finishedDurations
		};
	}, [sortedBottlesChronological, now]);
	const finishedBottles = (0, import_react.useMemo)(() => {
		return bottles.filter((b) => b.endDate && b.endDate !== "In use");
	}, [bottles]);
	const hasFinishedBottleHistory = bottleDurationData.finishedDurations.length > 0;
	const avgBottleLastsDays = (0, import_react.useMemo)(() => {
		if (!hasFinishedBottleHistory) return 38;
		const sum = bottleDurationData.finishedDurations.reduce((a, b) => a + b, 0);
		return Math.round(sum / bottleDurationData.finishedDurations.length);
	}, [hasFinishedBottleHistory, bottleDurationData.finishedDurations]);
	const bestBottleDays = (0, import_react.useMemo)(() => {
		if (!hasFinishedBottleHistory) return avgBottleLastsDays;
		return Math.max(...bottleDurationData.finishedDurations);
	}, [
		hasFinishedBottleHistory,
		bottleDurationData.finishedDurations,
		avgBottleLastsDays
	]);
	const shortestBottleDays = (0, import_react.useMemo)(() => {
		if (!hasFinishedBottleHistory) return avgBottleLastsDays;
		return Math.min(...bottleDurationData.finishedDurations);
	}, [
		hasFinishedBottleHistory,
		bottleDurationData.finishedDurations,
		avgBottleLastsDays
	]);
	const currentBottleElapsedDays = (0, import_react.useMemo)(() => {
		if (!activeBottle) return 1;
		const start = new Date(activeBottle.startDate).getTime();
		const days = Math.floor((now - start) / 864e5);
		return Math.max(1, days);
	}, [activeBottle, now]);
	const totalFuelUsedPeriod = (0, import_react.useMemo)(() => {
		return filteredRefills.reduce((sum, r) => sum + r.amountMl, 0);
	}, [filteredRefills]);
	const refillAmounts = (0, import_react.useMemo)(() => {
		return filteredRefills.map((r) => r.amountMl);
	}, [filteredRefills]);
	const avgMlPerRefill = (0, import_react.useMemo)(() => {
		if (!refillAmounts.length) return defaultAmount;
		return Number((totalFuelUsedPeriod / refillAmounts.length).toFixed(1));
	}, [
		totalFuelUsedPeriod,
		refillAmounts,
		defaultAmount
	]);
	const minMlPerRefill = (0, import_react.useMemo)(() => {
		if (!refillAmounts.length) return defaultAmount;
		return Math.min(...refillAmounts);
	}, [refillAmounts, defaultAmount]);
	const maxMlPerRefill = (0, import_react.useMemo)(() => {
		if (!refillAmounts.length) return defaultAmount;
		return Math.max(...refillAmounts);
	}, [refillAmounts, defaultAmount]);
	const periodDaysSpan = (0, import_react.useMemo)(() => {
		if (period === "7d") return 7;
		if (period === "30d") return 30;
		if (period === "90d") return 90;
		if (sortedRefillsAsc.length > 1) {
			const first = new Date(sortedRefillsAsc[0].timestamp).getTime();
			const last = new Date(sortedRefillsAsc[sortedRefillsAsc.length - 1].timestamp).getTime();
			return Math.max(1, Math.ceil((last - first) / 864e5));
		}
		return 30;
	}, [period, sortedRefillsAsc]);
	const fuelPerDay = (0, import_react.useMemo)(() => {
		if (periodDaysSpan <= 0) return 1.2;
		return Number((totalFuelUsedPeriod / periodDaysSpan).toFixed(2));
	}, [totalFuelUsedPeriod, periodDaysSpan]);
	const refillsPerDay = (0, import_react.useMemo)(() => {
		return Number((filteredRefills.length / periodDaysSpan).toFixed(2));
	}, [filteredRefills.length, periodDaysSpan]);
	const refillsPerWeek = (0, import_react.useMemo)(() => {
		return Number((refillsPerDay * 7).toFixed(1));
	}, [refillsPerDay]);
	const refillsPerMonth = (0, import_react.useMemo)(() => {
		return Number((refillsPerDay * 30.4).toFixed(1));
	}, [refillsPerDay]);
	const refillsPerBottle = (0, import_react.useMemo)(() => {
		if (finishedBottles.length > 0) {
			const totalRefillsFinished = finishedBottles.reduce((acc, b) => {
				return acc + refills.filter((r) => r.bottleId === b.id).length;
			}, 0);
			return Number((totalRefillsFinished / finishedBottles.length).toFixed(1));
		}
		const standardCapacity = activeBottle?.sizeMl || 130;
		return Number((standardCapacity / (avgMlPerRefill || defaultAmount)).toFixed(1));
	}, [
		finishedBottles,
		refills,
		activeBottle,
		avgMlPerRefill,
		defaultAmount
	]);
	const totalBottleMlAllTime = (0, import_react.useMemo)(() => {
		return bottles.reduce((sum, b) => sum + (b.sizeMl || b.totalCapacityMl || 130), 0);
	}, [bottles]);
	const totalSpentAllTime = (0, import_react.useMemo)(() => {
		return bottles.reduce((sum, b) => sum + (Number(b.price || b.pricePaid) || 0), 0);
	}, [bottles]);
	const costPerMl = (0, import_react.useMemo)(() => {
		if (totalBottleMlAllTime <= 0 || totalSpentAllTime <= 0) return 0;
		return Number((totalSpentAllTime / totalBottleMlAllTime).toFixed(2));
	}, [totalBottleMlAllTime, totalSpentAllTime]);
	const costPerRefill = (0, import_react.useMemo)(() => {
		return Number((costPerMl * avgMlPerRefill).toFixed(2));
	}, [costPerMl, avgMlPerRefill]);
	const costPerDay = (0, import_react.useMemo)(() => {
		return Number((costPerMl * fuelPerDay).toFixed(2));
	}, [costPerMl, fuelPerDay]);
	const costPerMonth = (0, import_react.useMemo)(() => {
		return Number((costPerDay * 30.4).toFixed(2));
	}, [costPerDay]);
	const currentMonthStart = new Date((/* @__PURE__ */ new Date()).getFullYear(), (/* @__PURE__ */ new Date()).getMonth(), 1).getTime();
	const prevMonthStart = new Date((/* @__PURE__ */ new Date()).getFullYear(), (/* @__PURE__ */ new Date()).getMonth() - 1, 1).getTime();
	const prevMonthEnd = currentMonthStart - 1;
	const thisMonthFuelMl = (0, import_react.useMemo)(() => {
		return refills.filter((r) => new Date(r.timestamp).getTime() >= currentMonthStart).reduce((sum, r) => sum + r.amountMl, 0);
	}, [refills, currentMonthStart]);
	const lastMonthFuelMl = (0, import_react.useMemo)(() => {
		return refills.filter((r) => {
			const t = new Date(r.timestamp).getTime();
			return t >= prevMonthStart && t <= prevMonthEnd;
		}).reduce((sum, r) => sum + r.amountMl, 0);
	}, [
		refills,
		prevMonthStart,
		prevMonthEnd
	]);
	const thisMonthSpent = (0, import_react.useMemo)(() => {
		return Number((thisMonthFuelMl * costPerMl).toFixed(2));
	}, [thisMonthFuelMl, costPerMl]);
	const lastMonthSpent = (0, import_react.useMemo)(() => {
		return Number((lastMonthFuelMl * costPerMl).toFixed(2));
	}, [lastMonthFuelMl, costPerMl]);
	const monthSpentDeltaPct = (0, import_react.useMemo)(() => {
		if (lastMonthSpent <= 0) return thisMonthSpent > 0 ? 100 : 0;
		return Math.round((thisMonthSpent - lastMonthSpent) / lastMonthSpent * 100);
	}, [thisMonthSpent, lastMonthSpent]);
	const activeRemainingMl = activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0;
	const estimatedDaysLeft = (0, import_react.useMemo)(() => {
		if (fuelPerDay <= 0) return 0;
		return Math.max(0, Math.floor(activeRemainingMl / fuelPerDay));
	}, [activeRemainingMl, fuelPerDay]);
	const runOutDateStr = (0, import_react.useMemo)(() => {
		if (estimatedDaysLeft <= 0) return "Canister empty";
		const date = new Date(now + estimatedDaysLeft * 24 * 60 * 60 * 1e3);
		return formatDisplayDate(date);
	}, [now, estimatedDaysLeft]);
	const nextRefillExpectedStr = (0, import_react.useMemo)(() => {
		if (refills.length === 0 || avgRefillInterval <= 0) return "Log 2+ refills";
		const nextTime = new Date(refills[0].timestamp).getTime() + avgRefillInterval * 24 * 60 * 60 * 1e3;
		const nextDate = new Date(nextTime);
		return formatDisplayDate(nextDate);
	}, [refills, avgRefillInterval]);
	const projected30DayUseMl = (0, import_react.useMemo)(() => {
		return Number((fuelPerDay * 30).toFixed(1));
	}, [fuelPerDay]);
	const projected30DaySpend = (0, import_react.useMemo)(() => {
		return Number((projected30DayUseMl * costPerMl).toFixed(2));
	}, [projected30DayUseMl, costPerMl]);
	const forecastConfidence = (0, import_react.useMemo)(() => {
		if (filteredRefills.length >= 6) return "High";
		if (filteredRefills.length >= 3) return "Medium";
		return "Low";
	}, [filteredRefills.length]);
	const dayOfWeekCounts = (0, import_react.useMemo)(() => {
		const counts = [
			0,
			0,
			0,
			0,
			0,
			0,
			0
		];
		for (const r of filteredRefills) {
			const day = new Date(r.timestamp).getDay();
			counts[day] += 1;
		}
		const dayNames = [
			"Mon",
			"Tue",
			"Wed",
			"Thu",
			"Fri",
			"Sat",
			"Sun"
		];
		const ordered = [
			counts[1],
			counts[2],
			counts[3],
			counts[4],
			counts[5],
			counts[6],
			counts[0]
		];
		return {
			dayNames,
			ordered,
			max: Math.max(...ordered, 1),
			busiestIdx: ordered.indexOf(Math.max(...ordered))
		};
	}, [filteredRefills]);
	const timeOfDayCounts = (0, import_react.useMemo)(() => {
		const counts = [
			0,
			0,
			0,
			0
		];
		const labels = [
			"Morning (6a-12p)",
			"Afternoon (12-6p)",
			"Evening (6-10p)",
			"Night (10p-6a)"
		];
		for (const r of filteredRefills) {
			const hour = new Date(r.timestamp).getHours();
			if (hour >= 6 && hour < 12) counts[0] += 1;
			else if (hour >= 12 && hour < 18) counts[1] += 1;
			else if (hour >= 18 && hour < 22) counts[2] += 1;
			else counts[3] += 1;
		}
		return {
			labels,
			counts,
			max: Math.max(...counts, 1),
			busiestIdx: counts.indexOf(Math.max(...counts))
		};
	}, [filteredRefills]);
	const oneWeekMs = 6048e5;
	const thisWeekRefills = (0, import_react.useMemo)(() => {
		const start = now - oneWeekMs;
		return refills.filter((r) => new Date(r.timestamp).getTime() >= start);
	}, [
		refills,
		now,
		oneWeekMs
	]);
	const lastWeekRefills = (0, import_react.useMemo)(() => {
		const start = now - 2 * oneWeekMs;
		const end = now - oneWeekMs;
		return refills.filter((r) => {
			const t = new Date(r.timestamp).getTime();
			return t >= start && t < end;
		});
	}, [
		refills,
		now,
		oneWeekMs
	]);
	const thisWeekMl = thisWeekRefills.reduce((s, r) => s + r.amountMl, 0);
	const lastWeekMl = lastWeekRefills.reduce((s, r) => s + r.amountMl, 0);
	const weekDiffCount = thisWeekRefills.length - lastWeekRefills.length;
	const monthlyBudget = profile?.monthlyBudget || 0;
	const budgetPct = monthlyBudget > 0 ? Math.min(100, Math.round(thisMonthSpent / monthlyBudget * 100)) : 0;
	const budgetExceeded = monthlyBudget > 0 && thisMonthSpent >= monthlyBudget;
	const budgetWarning = monthlyBudget > 0 && !budgetExceeded && budgetPct >= 80;
	(0, import_react.useEffect)(() => {
		if (!isAiEnabled) return;
		let isCancelled = false;
		const fetchHighlights = async () => {
			if (!isApiConfigured()) {
				setAiHighlights([]);
				return;
			}
			setLoadingAi(true);
			try {
				const recent5 = refills.slice(0, 5);
				const recent5Avg = recent5.length > 0 ? Number((recent5.reduce((s, r) => s + r.amountMl, 0) / recent5.length).toFixed(1)) : defaultAmount;
				const payload = {
					totalRefills: refills.length,
					totalFuelMl: totalFuelUsedPeriod,
					avgMlPerRefill,
					avgDaysBetween: avgRefillInterval,
					remainingFuelMl: activeRemainingMl,
					thisWeekRefillsCount: thisWeekRefills.length,
					lastWeekRefillsCount: lastWeekRefills.length,
					recentAvgMl: recent5Avg,
					currentDefaultMl: defaultAmount,
					period
				};
				const res = await fetchWithAuth("/api/ai/highlights", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(payload)
				});
				if (!res.ok) {
					if (!isCancelled) setAiHighlights([]);
					return;
				}
				const data = await res.json();
				if (!isCancelled) {
					if (Array.isArray(data.highlights) && data.highlights.length > 0) setAiHighlights(data.highlights.slice(0, 3));
					else if (data.insight) {
						const lines = String(data.insight).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 3);
						setAiHighlights(lines);
					} else setAiHighlights([]);
					if (data.suggestedDefaultMl && Math.abs(data.suggestedDefaultMl - defaultAmount) >= 1) setSuggestedRefillAmount(data.suggestedDefaultMl);
				}
			} catch (err) {
				if (!isCancelled) setAiHighlights([]);
			} finally {
				if (!isCancelled) setLoadingAi(false);
			}
		};
		fetchHighlights();
		return () => {
			isCancelled = true;
		};
	}, [
		isAiEnabled,
		period,
		refills.length,
		activeRemainingMl,
		defaultAmount
	]);
	const handleShare = async () => {
		const summaryText = [
			`🔥 Zippo Fuel Insights (${period.toUpperCase()}):`,
			`• 1 refill lasts ~${avgRefillInterval > 0 ? avgRefillInterval + " days" : "N/A"} (avg ${avgMlPerRefill} ML)`,
			`• Burn rate: ${fuelPerDay} ML / day (~${refillsPerWeek} refills/wk)`,
			`• Active canister: ${activeRemainingMl} ML left (~${estimatedDaysLeft} days remaining)`,
			`• Next refill expected: ${nextRefillExpectedStr}`,
			`• Cost rate: ${currency}${costPerMl}/ML (~${currency}${costPerRefill} per refill)`
		].join("\n");
		await shareText({
			title: "Zippo Fuel Tracker Insights",
			text: summaryText,
			dialogTitle: "Share Fuel Insights"
		});
	};
	const handleApplySuggestedDefault = async () => {
		if (!suggestedRefillAmount) return;
		await updateProfileSettings({ defaultRefillAmount: suggestedRefillAmount });
		setSuggestedRefillAmount(null);
		showToast(`Default refill updated to ${suggestedRefillAmount} ML!`);
	};
	if (loading) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 pb-16 animate-pulse",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-3 pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "w-36 h-5 rounded-md bg-slate-200 dark:bg-slate-800" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "w-48 h-3 rounded-md bg-slate-200 dark:bg-slate-800" })]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "w-16 h-8 rounded-xl bg-slate-200 dark:bg-slate-800" })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-10 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800/80 h-28" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 md:grid-cols-2 gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-64 border border-slate-200/60 dark:border-slate-800/60" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-64 border border-slate-200/60 dark:border-slate-800/60" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-56 border border-slate-200/60 dark:border-slate-800/60" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "rounded-3xl p-4 bg-slate-200/40 dark:bg-slate-800/40 h-56 border border-slate-200/60 dark:border-slate-800/60" })
				]
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-4 pb-16 animate-in fade-in duration-200",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center justify-between gap-3 pt-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onBack,
						className: "w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all shadow-xs",
						"aria-label": "Back to dashboard",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, { className: "w-5 h-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-xl font-extrabold text-slate-900 dark:text-white leading-tight",
						children: "Smart Fuel Insights"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[11px] text-slate-500 dark:text-slate-400",
						children: "Real-time analytics and lighter performance"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setIsReportCardOpen(true),
						className: "flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white transition-all text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Report Card" })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: handleShare,
						className: "flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 active:scale-95 transition-all text-xs font-bold border border-amber-500/20 shadow-xs cursor-pointer",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Share" })]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "sticky safe-sticky-subbar z-30 py-2 -mx-4 px-4 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/60 dark:border-slate-800/60 space-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300/60 dark:border-slate-800/80",
					children: [
						{
							id: "7d",
							label: "7 days"
						},
						{
							id: "30d",
							label: "30 days"
						},
						{
							id: "90d",
							label: "90 days"
						},
						{
							id: "all",
							label: "All time"
						}
					].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setPeriod(item.id),
						className: `py-1.5 px-2 rounded-xl text-xs font-bold transition-all text-center ${period === item.id ? "bg-amber-500 text-white shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"}`,
						children: item.label
					}, item.id))
				}), lighters.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar text-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-0.5",
							children: "Lighter:"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setSelectedLighterFilter("all"),
							className: `px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${selectedLighterFilter === "all" ? "bg-amber-500 text-white shadow-xs" : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"}`,
							children: [
								"All Lighters (",
								refills.length,
								")"
							]
						}),
						lighters.map((l) => {
							const count = refills.filter((r) => r.lighterId === l.id || !r.lighterId && l.id.includes("default")).length;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => setSelectedLighterFilter(l.id),
								className: `px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${selectedLighterFilter === l.id ? "bg-amber-500 text-white shadow-xs" : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-3 h-3" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: l.name }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "opacity-70 text-[10px]",
										children: [
											"(",
											count,
											")"
										]
									})
								]
							}, l.id);
						})
					]
				})]
			}),
			isAiEnabled && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-3xl p-4 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/30 shadow-xs space-y-2.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 text-amber-600 dark:text-amber-400",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { className: "w-4 h-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-extrabold uppercase tracking-wider",
								children: "✨ AI Highlights"
							})]
						}), loadingAi && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] text-amber-500/80 font-mono animate-pulse",
							children: "Analyzing burn curve..."
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-1.5",
						children: aiHighlights.length > 0 ? aiHighlights.map((line, idx) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-2 text-xs font-medium text-slate-800 dark:text-slate-200",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-amber-500 font-bold",
								children: "•"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: line })]
						}, idx)) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-slate-500 dark:text-slate-400 italic",
							children: loadingAi ? "Calculating insights for selected timeframe..." : !isApiConfigured() ? "AI needs an internet connection." : refills.length < 2 ? "Log 2+ refills to generate tailored fuel intelligence." : "AI needs an internet connection."
						})
					}),
					suggestedRefillAmount && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-2.5 pt-2.5 border-t border-amber-500/20 flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-[11px] text-amber-800 dark:text-amber-300",
							children: [
								"Your average refill is ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
									className: "font-bold",
									children: [avgMlPerRefill, " ML"]
								}),
								" (default is ",
								defaultAmount,
								" ML). Update default?"
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: handleApplySuggestedDefault,
							className: "shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-[11px] font-bold shadow-xs cursor-pointer",
							children: "Update"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex justify-end pt-1 border-t border-amber-500/10",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[10px] text-slate-400 italic",
							children: "AI-generated, may be wrong"
						})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-1 md:grid-cols-2 gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Flame, { className: "w-4 h-4 text-amber-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-xs font-bold uppercase tracking-wider",
								children: "A. Headline Averages"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2.5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 font-semibold",
											children: "1 Refill Lasts"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-lg font-black font-mono text-slate-900 dark:text-white",
											children: avgRefillInterval > 0 ? `${avgRefillInterval} days` : "Not enough data yet"
										}),
										refillIntervalsDays.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2 mt-1 text-[10px] text-slate-500 dark:text-slate-400 font-mono",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													"Min: ",
													shortestRefillInterval,
													"d"
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "•" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													"Median: ",
													medianRefillInterval,
													"d"
												] }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "•" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
													"Max: ",
													longestRefillInterval,
													"d"
												] })
											]
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-[10px] text-slate-400 mt-1",
											children: "Requires 2+ refills in selected period"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[11px] text-slate-500 dark:text-slate-400 font-semibold",
											children: "1 Bottle Lasts"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-lg font-black font-mono text-slate-900 dark:text-white",
											children: [
												"~",
												avgBottleLastsDays,
												" days ",
												hasFinishedBottleHistory ? "avg" : "(est.)"
											]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mt-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												"Best: ",
												hasFinishedBottleHistory ? `${bestBottleDays}d` : "—",
												" · Shortest: ",
												hasFinishedBottleHistory ? `${shortestBottleDays}d` : "—",
												" ",
												!hasFinishedBottleHistory && "(est.)"
											] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-semibold text-amber-600 dark:text-amber-400",
												children: [
													"Day ",
													currentBottleElapsedDays,
													" of ~",
													avgBottleLastsDays,
													" (estimated)"
												]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 gap-2 text-xs",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] text-slate-400 block font-semibold",
												children: "Fuel per day"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-slate-800 dark:text-slate-200",
												children: [fuelPerDay, " ML / day"]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] text-slate-400 block font-semibold",
												children: "Fuel per refill"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-slate-800 dark:text-slate-200",
												children: [
													avgMlPerRefill,
													" ML ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-[9px] font-normal text-slate-400",
														children: [
															"(",
															minMlPerRefill,
															"-",
															maxMlPerRefill,
															")"
														]
													})
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] text-slate-400 block font-semibold",
												children: "Refill frequency"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-slate-800 dark:text-slate-200",
												children: [
													refillsPerWeek,
													" / wk ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-[9px] font-normal text-slate-400",
														children: [
															"(",
															refillsPerMonth,
															"/mo)"
														]
													})
												]
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] text-slate-400 block font-semibold",
												children: "Refills per bottle"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "font-mono font-bold text-slate-800 dark:text-slate-200",
												children: [
													"~",
													refillsPerBottle,
													" refills"
												]
											})]
										})
									]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-4 h-4 text-emerald-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xs font-bold uppercase tracking-wider",
									children: "B. Cost & Efficiency"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2.5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase",
												children: "Cost per ML"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-base font-black font-mono text-slate-900 dark:text-white mt-0.5",
												children: [
													currency,
													costPerMl,
													" ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-xs font-normal text-slate-400",
														children: "/ ML"
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[10px] text-slate-400 mt-1",
												children: "Based on bottle canister purchases"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase",
												children: "Cost per Refill"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-base font-black font-mono text-slate-900 dark:text-white mt-0.5",
												children: [currency, costPerRefill]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-[10px] text-slate-400 mt-1",
												children: [
													"~",
													avgMlPerRefill,
													" ML standard draw"
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase",
												children: "Cost per Day"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-base font-black font-mono text-slate-900 dark:text-white mt-0.5",
												children: [currency, costPerDay]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-[10px] text-slate-400 mt-1",
												children: [
													currency,
													costPerMonth,
													" / month"
												]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase",
												children: "Total Spent"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-base font-black font-mono text-slate-900 dark:text-white mt-0.5",
												children: [currency, totalSpentAllTime.toFixed(0)]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-[10px] text-slate-400 mt-1",
												children: [
													"Across ",
													bottles.length,
													" bottle",
													bottles.length === 1 ? "" : "s"
												]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-semibold text-slate-500 dark:text-slate-400",
									children: "This Month vs Last Month"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5",
									children: [
										currency,
										thisMonthSpent,
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[10px] font-normal text-slate-400",
											children: [
												"vs ",
												currency,
												lastMonthSpent
											]
										})
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center gap-1 text-xs font-bold",
									children: monthSpentDeltaPct > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "flex items-center text-rose-500",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-3.5 h-3.5 mr-0.5" }),
											"+",
											monthSpentDeltaPct,
											"%"
										]
									}) : monthSpentDeltaPct < 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "flex items-center text-emerald-500",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingDown, { className: "w-3.5 h-3.5 mr-0.5" }),
											monthSpentDeltaPct,
											"%"
										]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-slate-400",
										children: "0%"
									})
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gauge, { className: "w-4 h-4 text-blue-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xs font-bold uppercase tracking-wider",
									children: "C. Canister Forecast"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: `px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${forecastConfidence === "High" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" : forecastConfidence === "Medium" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"}`,
								children: [forecastConfidence, " Confidence"]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-2 text-xs",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-blue-500/5 border border-blue-500/15",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] text-blue-600 dark:text-blue-400 font-semibold block uppercase",
											children: "Fuel Remaining"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-lg font-black font-mono text-slate-900 dark:text-white",
											children: [activeRemainingMl.toFixed(1), " ML"]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "text-[10px] text-slate-400 block mt-0.5",
											children: [
												"~",
												estimatedDaysLeft,
												" days left"
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] text-slate-400 font-semibold block uppercase",
											children: "Run-Out Date"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-sm font-black font-mono text-slate-900 dark:text-white mt-1 block",
											children: runOutDateStr
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] text-slate-400 block mt-0.5",
											children: "At current burn rate"
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] text-slate-400 font-semibold block uppercase",
										children: "Next Refill Expected"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-sm font-black font-mono text-slate-900 dark:text-white mt-1 block",
										children: nextRefillExpectedStr
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-[10px] text-slate-400 font-semibold block uppercase",
										children: "Projected 30-Day Use"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-sm font-black font-mono text-slate-900 dark:text-white mt-1 block",
										children: [
											projected30DayUseMl,
											" ML (",
											currency,
											projected30DaySpend,
											")"
										]
									})]
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, { className: "w-4 h-4 text-purple-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xs font-bold uppercase tracking-wider",
									children: "D. Refill Patterns"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "By Day of Week" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-purple-600 dark:text-purple-400 font-bold",
										children: ["Busiest: ", dayOfWeekCounts.dayNames[dayOfWeekCounts.busiestIdx]]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-7 gap-1.5 items-end h-20 pt-2 px-1",
									children: dayOfWeekCounts.ordered.map((cnt, i) => {
										const heightPct = Math.max(12, Math.round(cnt / dayOfWeekCounts.max * 100));
										const isBusiest = i === dayOfWeekCounts.busiestIdx && cnt > 0;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-col items-center gap-1 h-full justify-end",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[9px] font-mono font-semibold text-slate-400",
													children: cnt
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													style: { height: `${heightPct}%` },
													className: `w-full rounded-md transition-all ${isBusiest ? "bg-purple-500 dark:bg-purple-400 shadow-xs" : "bg-slate-200 dark:bg-slate-800"}`
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `text-[10px] font-bold ${isBusiest ? "text-purple-600 dark:text-purple-400" : "text-slate-400"}`,
													children: dayOfWeekCounts.dayNames[i]
												})
											]
										}, i);
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "By Time of Day" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-purple-600 dark:text-purple-400 font-bold",
										children: ["Busiest: ", timeOfDayCounts.labels[timeOfDayCounts.busiestIdx]?.split(" ")[0]]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid grid-cols-4 gap-2 items-end h-20 pt-2 px-1",
									children: timeOfDayCounts.counts.map((cnt, i) => {
										const heightPct = Math.max(12, Math.round(cnt / timeOfDayCounts.max * 100));
										const isBusiest = i === timeOfDayCounts.busiestIdx && cnt > 0;
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-col items-center gap-1 h-full justify-end",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[9px] font-mono font-semibold text-slate-400",
													children: cnt
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
													style: { height: `${heightPct}%` },
													className: `w-full rounded-md transition-all ${isBusiest ? "bg-amber-500 shadow-xs" : "bg-slate-200 dark:bg-slate-800"}`
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[9px] text-center font-medium text-slate-500 dark:text-slate-400 leading-tight",
													children: timeOfDayCounts.labels[i].split(" ")[0]
												})
											]
										}, i);
									})
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "w-4 h-4 text-orange-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "text-xs font-bold uppercase tracking-wider",
								children: "E. Canister History & Comparison"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "space-y-2 overflow-x-auto",
							children: bottles.slice(0, 5).map((b) => {
								const bottleRefills = refills.filter((r) => r.bottleId === b.id);
								const mlUsed = bottleRefills.reduce((s, r) => s + r.amountMl, 0);
								const durationInfo = bottleDurationData.map.get(b.id);
								const daysLasted = durationInfo ? durationInfo.days : 1;
								const isOngoing = durationInfo ? durationInfo.isOngoing : b.id === activeBottle?.id;
								const price = Number(b.price || b.pricePaid) || 0;
								const costPerDayBottle = daysLasted > 0 ? Number((price / daysLasted).toFixed(2)) : 0;
								const isBetterThanAvg = !isOngoing && daysLasted >= avgBottleLastsDays;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-bold text-slate-900 dark:text-white",
											children: b.name || `Bottle #${b.bottleNumber}`
										}), b.id === activeBottle?.id && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-amber-500 text-white",
											children: "Active"
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-[10px] text-slate-400 mt-0.5",
										children: [
											daysLasted,
											" day",
											daysLasted === 1 ? "" : "s",
											" ",
											isOngoing ? "(in use)" : "",
											" · ",
											bottleRefills.length,
											" refills · ",
											mlUsed,
											" ML drawn"
										]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-right",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "font-mono font-bold text-slate-800 dark:text-slate-200",
											children: [
												currency,
												costPerDayBottle,
												"/day"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `text-[9px] font-bold ${isBetterThanAvg ? "text-emerald-500" : "text-slate-400"}`,
											children: isBetterThanAvg ? "★ Above avg" : "Standard"
										})]
									})]
								}, b.id);
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "w-4 h-4 text-blue-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xs font-bold uppercase tracking-wider",
									children: "F. Weekly Trend"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] text-slate-400 font-semibold block uppercase",
											children: "This Week"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-base font-black font-mono text-slate-900 dark:text-white mt-1",
											children: [thisWeekRefills.length, " refills"]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[10px] text-slate-500 dark:text-slate-400 mt-0.5",
											children: [thisWeekMl, " ML consumed"]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-[10px] text-slate-400 font-semibold block uppercase",
											children: "Last Week"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-base font-black font-mono text-slate-900 dark:text-white mt-1",
											children: [lastWeekRefills.length, " refills"]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-[10px] text-slate-500 dark:text-slate-400 mt-0.5",
											children: [lastWeekMl, " ML consumed"]
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-slate-500 dark:text-slate-400 text-[11px]",
									children: "Pace change"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: `font-bold font-mono ${weekDiffCount > 0 ? "text-amber-500" : weekDiffCount < 0 ? "text-emerald-500" : "text-slate-400"}`,
									children: weekDiffCount > 0 ? `+${weekDiffCount} more refill${weekDiffCount === 1 ? "" : "s"}` : weekDiffCount < 0 ? `${weekDiffCount} fewer refills` : "Identical pace"
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-3xl p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 text-slate-700 dark:text-slate-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DollarSign, { className: "w-4 h-4 text-emerald-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-xs font-bold uppercase tracking-wider",
									children: "G. Monthly Fuel Budget"
								})]
							}), monthlyBudget > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-xs font-mono font-bold text-slate-800 dark:text-slate-200",
								children: [
									currency,
									thisMonthSpent,
									" / ",
									currency,
									monthlyBudget
								]
							})]
						}), monthlyBudget > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										style: { width: `${budgetPct}%` },
										className: `h-full rounded-full transition-all duration-500 ${budgetExceeded ? "bg-rose-500" : budgetWarning ? "bg-amber-500" : "bg-emerald-500"}`
									})
								}),
								budgetExceeded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5 p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-bold",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "100% Monthly fuel budget exceeded!" })]
								}),
								budgetWarning && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-1.5 p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, { className: "w-3.5 h-3.5 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										"80% of your monthly fuel budget reached (",
										budgetPct,
										"%)."
									] })]
								}),
								!budgetWarning && !budgetExceeded && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] text-slate-500 dark:text-slate-400",
									children: [100 - budgetPct, "% of monthly fuel budget remaining."]
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-center space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-slate-500 dark:text-slate-400",
								children: "No monthly spending budget configured yet."
							}), onNavigateSettings && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onNavigateSettings,
								className: "inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Set budget in Settings" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, { className: "w-3.5 h-3.5" })]
							})]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MonthlyReportCardModal, {
				isOpen: isReportCardOpen,
				onClose: () => setIsReportCardOpen(false)
			})
		]
	});
}
export { SmartInsightsView };
