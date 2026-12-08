import { useState, useEffect } from 'react';
import { X, Table, RotateCcw, Check, AlertCircle } from 'lucide-react';
import Swal from 'sweetalert2';

export const DEFAULT_TABLE_COLUMN_WIDTHS = {
    '@TOP_URLS_LIST': {
        col1: 10,
        col2: 70,
        col3: 20
    },
    '@TOP_IPS_LIST': {
        col1: 70,
        col2: 30
    },
    '@TOP_RULES_LIST': {
        col1: 70,
        col2: 30
    },
    '@TOP_ATTACKERS_LIST': {
        col1: 30,
        col2: 25,
        col3: 25,
        col4: 20
    },
    '@TOP_SOURCES_LIST': {
        col1: 70,
        col2: 30
    }
};

export const TABLE_CONFIGS = [
    {
        key: '@TOP_URLS_LIST',
        label: 'Top URLs Table (@TOP_URLS_LIST)',
        desc: 'ตาราง 3 อันดับ URL ยอดนิยม',
        columns: [
            { id: 'col1', label: 'ลำดับ', default: 10 },
            { id: 'col2', label: 'รายการ (URL)', default: 70 },
            { id: 'col3', label: 'จำนวน (Count)', default: 20 }
        ]
    },
    {
        key: '@TOP_IPS_LIST',
        label: 'Top Client IPs Table (@TOP_IPS_LIST)',
        desc: 'ตาราง 3 อันดับ Client IP',
        columns: [
            { id: 'col1', label: 'Client IP', default: 70 },
            { id: 'col2', label: 'จำนวน (Count)', default: 30 }
        ]
    },
    {
        key: '@TOP_RULES_LIST',
        label: 'Top WAF Rules Table (@TOP_RULES_LIST)',
        desc: 'ตาราง 3 อันดับ WAF Rules ที่ถูกใช้มากที่สุด',
        columns: [
            { id: 'col1', label: 'Rule Name (ID)', default: 70 },
            { id: 'col2', label: 'จำนวน (Count)', default: 30 }
        ]
    },
    {
        key: '@TOP_ATTACKERS_LIST',
        label: 'Top 5 Attackers Table (@TOP_ATTACKERS_LIST)',
        desc: 'ตาราง 5 อันดับ ผู้โจมตีสูงสุด',
        columns: [
            { id: 'col1', label: 'IP', default: 30 },
            { id: 'col2', label: 'ประเทศ (Country)', default: 25 },
            { id: 'col3', label: 'จำนวน (Count)', default: 25 },
            { id: 'col4', label: 'ประเภท (Type)', default: 20 }
        ]
    },
    {
        key: '@TOP_SOURCES_LIST',
        label: 'Top Security Sources Table (@TOP_SOURCES_LIST)',
        desc: 'ตาราง 5 อันดับ Security Source',
        columns: [
            { id: 'col1', label: 'Type (Security Source)', default: 70 },
            { id: 'col2', label: 'จำนวน (Count)', default: 30 }
        ]
    }
];

export const PAGE_WIDTH_CM = 21; // A4 (matches @page Section1 size in the exported report)
export const MAX_ROW_PADDING_PT = 30;
export const LEGACY_PADDING_PT = { top: 4.5, bottom: 18.65 }; // what rows get today when nothing is set
export const emptyPad = () => ({ head: { top: '', bottom: '' }, body: { top: '', bottom: '' } });
export const DEFAULT_TABLE_LAYOUT = { fullWidth: true, totalCm: '', pad: emptyPad() };

// Layout is stored per table: { '@TOP_URLS_LIST': { fullWidth, totalCm }, ... }.
// Older saves were a single { fullWidth, totalCm } for all tables: apply that to every table.
export const normalizeTableLayouts = (stored) => {
    const out = {};
    const legacy = stored && typeof stored === 'object' && 'fullWidth' in stored ? stored : null;
    for (const key of Object.keys(DEFAULT_TABLE_COLUMN_WIDTHS)) {
        const src = legacy || (stored && stored[key]) || {};
        out[key] = { ...DEFAULT_TABLE_LAYOUT, ...src, pad: {
            head: { ...emptyPad().head, ...(src.pad && src.pad.head) },
            body: { ...emptyPad().body, ...(src.pad && src.pad.body) },
        } };
    }
    return out;
};

// Printable width = page width - left/right margins (this is what "full width" resolves to).
export const getMaxTableWidthCm = (marginsKey = 'gdcc:page-margins') => {
    let left = 2.54, right = 2.54;
    if (typeof window !== 'undefined') {
        try {
            const m = JSON.parse(localStorage.getItem(marginsKey) || 'null');
            if (m) {
                const l = parseFloat(m.left), r = parseFloat(m.right);
                if (!isNaN(l)) left = l;
                if (!isNaN(r)) right = r;
            }
        } catch (e) {}
    }
    return Math.max(0, Math.round((PAGE_WIDTH_CM - left - right) * 100) / 100);
};

// CSS width for one table: '100%' when fullWidth, else custom cm clamped to the full-width size.
export const resolveTableWidthCss = (tableKey, layoutKey = 'gdcc:table-layout', marginsKey = 'gdcc:page-margins') => {
    let layout = DEFAULT_TABLE_LAYOUT;
    if (typeof window !== 'undefined') {
        try {
            const stored = localStorage.getItem(layoutKey);
            if (stored) layout = normalizeTableLayouts(JSON.parse(stored))[tableKey] || DEFAULT_TABLE_LAYOUT;
        } catch (e) {}
    }
    const cm = parseFloat(layout.totalCm);
    if (layout.fullWidth !== false || isNaN(cm) || cm <= 0) return '100%';
    return `${Math.min(cm, getMaxTableWidthCm(marginsKey))}cm`;
};

// Row padding (pt) for one table: { head:{top,bottom}, body:{top,bottom} } with null = untouched; null if nothing is set.
export const resolveTablePadding = (tableKey, layoutKey = 'gdcc:table-layout') => {
    if (typeof window === 'undefined') return null;
    try {
        const stored = localStorage.getItem(layoutKey);
        if (!stored) return null;
        const pad = normalizeTableLayouts(JSON.parse(stored))[tableKey]?.pad;
        if (!pad) return null;
        const num = (v) => {
            const n = parseFloat(v);
            return isNaN(n) || n < 0 ? null : Math.min(n, MAX_ROW_PADDING_PT);
        };
        const out = {
            head: { top: num(pad.head.top), bottom: num(pad.head.bottom) },
            body: { top: num(pad.body.top), bottom: num(pad.body.bottom) },
        };
        const any = [out.head.top, out.head.bottom, out.body.top, out.body.bottom].some(v => v !== null);
        return any ? out : null;
    } catch (e) { return null; }
};

export default function TableSettingsModal({ isOpen, onClose, theme, storageKey = 'gdcc:table-column-widths', layoutKey = 'gdcc:table-layout', marginsKey = 'gdcc:page-margins' }) {
    const [widths, setWidths] = useState(DEFAULT_TABLE_COLUMN_WIDTHS);
    const [layouts, setLayouts] = useState(() => normalizeTableLayouts(null));
    const [maxCm, setMaxCm] = useState(() => getMaxTableWidthCm(marginsKey));

    useEffect(() => {
        if (!isOpen) return;
        if (typeof window !== 'undefined') {
            setMaxCm(getMaxTableWidthCm(marginsKey));
            try {
                const stored = localStorage.getItem(storageKey);
                if (stored) {
                    const parsed = JSON.parse(stored);
                    setWidths({ ...DEFAULT_TABLE_COLUMN_WIDTHS, ...parsed });
                }
                const storedLayout = localStorage.getItem(layoutKey);
                setLayouts(normalizeTableLayouts(storedLayout ? JSON.parse(storedLayout) : null));
            } catch (e) {
                console.error('Failed to load table column widths:', e);
            }
        }
    }, [isOpen, storageKey, layoutKey, marginsKey]);

    const handleColumnChange = (tableKey, colId, val) => {
        const intVal = parseFloat(val);
        setWidths(prev => ({
            ...prev,
            [tableKey]: {
                ...(prev[tableKey] || DEFAULT_TABLE_COLUMN_WIDTHS[tableKey]),
                [colId]: isNaN(intVal) ? '' : intVal
            }
        }));
    };

    const updatePad = (tableKey, grp, side, value) => {
        setLayouts(prev => {
            const cur = prev[tableKey] || DEFAULT_TABLE_LAYOUT;
            const pad = cur.pad || emptyPad();
            return { ...prev, [tableKey]: { ...cur, pad: { ...pad, [grp]: { ...pad[grp], [side]: value } } } };
        });
    };

    const updateLayout = (tableKey, patch) => {
        setLayouts(prev => ({ ...prev, [tableKey]: { ...(prev[tableKey] || DEFAULT_TABLE_LAYOUT), ...patch } }));
    };

    const handleSave = () => {
        const finalWidths = {};
        for (const config of TABLE_CONFIGS) {
            const tableKey = config.key;
            const tableCols = widths[tableKey] || DEFAULT_TABLE_COLUMN_WIDTHS[tableKey];
            finalWidths[tableKey] = {};
            
            let tableTotal = 0;
            for (const col of config.columns) {
                const val = parseFloat(tableCols[col.id]);
                if (isNaN(val) || val <= 0) {
                    Swal.fire({
                        title: 'กรุณากรอกตัวเลขที่ถูกต้อง',
                        text: `กรุณาระบุเปอร์เซ็นต์ (> 0) ให้กับ ${config.label} - ${col.label}`,
                        icon: 'error',
                        background: '#111827',
                        color: '#fff'
                    });
                    return;
                }
                tableTotal += val;
                finalWidths[tableKey][col.id] = val;
            }

            if (Math.abs(tableTotal - 100) > 0.01) {
                Swal.fire({
                    title: 'ผลรวมเปอร์เซ็นต์ไม่เท่ากับ 100%',
                    text: `ตาราง "${tableKey}" มีผลรวมความกว้างคอลัมน์เท่ากับ ${tableTotal}% (ต้องรวมกันได้ 100% พอดีจึงจะสามารถบันทึกได้)`,
                    icon: 'warning',
                    background: '#111827',
                    color: '#fff'
                });
                return;
            }
        }

        const finalLayouts = {};
        for (const config of TABLE_CONFIGS) {
            const l = layouts[config.key] || DEFAULT_TABLE_LAYOUT;
            const fullWidth = l.fullWidth !== false;
            finalLayouts[config.key] = { fullWidth, totalCm: '', pad: emptyPad() };
            for (const grp of ['head', 'body']) {
                for (const side of ['top', 'bottom']) {
                    const raw = l.pad?.[grp]?.[side];
                    if (raw === '' || raw === undefined || raw === null) continue;
                    const n = parseFloat(raw);
                    if (isNaN(n) || n < 0 || n > MAX_ROW_PADDING_PT) {
                        Swal.fire({
                            title: 'ระยะห่างแถวไม่ถูกต้อง',
                            text: `${config.key} (${grp === 'head' ? 'แถวหัวข้อ' : 'แถวรายการ'} ${side === 'top' ? 'บน' : 'ล่าง'}): ใส่ตัวเลข 0 - ${MAX_ROW_PADDING_PT} pt หรือเว้นว่างเพื่อใช้ค่าเดิม`,
                            icon: 'error',
                            background: '#111827',
                            color: '#fff'
                        });
                        return;
                    }
                    finalLayouts[config.key].pad[grp][side] = n;
                }
            }
            if (fullWidth) continue;
            const cm = parseFloat(l.totalCm);
            if (isNaN(cm) || cm <= 0) {
                Swal.fire({
                    title: 'กรุณากรอกความกว้างตาราง',
                    text: `ระบุความกว้างตารางทั้งหมด (cm) ที่มากกว่า 0 ให้ ${config.key}`,
                    icon: 'error',
                    background: '#111827',
                    color: '#fff'
                });
                return;
            }
            if (cm > maxCm + 0.0001) {
                Swal.fire({
                    title: 'ความกว้างเกินหน้ากระดาษ',
                    text: `${config.key}: ความกว้างตารางต้องไม่เกิน ${maxCm} cm (ขนาดเมื่อขยายเต็มหน้ากระดาษ)`,
                    icon: 'warning',
                    background: '#111827',
                    color: '#fff'
                });
                return;
            }
            finalLayouts[config.key].totalCm = cm;
        }

        if (typeof window !== 'undefined') {
            try {
                localStorage.setItem(storageKey, JSON.stringify(finalWidths));
                localStorage.setItem(layoutKey, JSON.stringify(finalLayouts));
                Swal.fire({
                    title: 'Saved!',
                    text: 'Table column settings saved successfully.',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false,
                    background: '#111827',
                    color: '#fff'
                });
                onClose();
            } catch (e) {
                Swal.fire('Error', 'Failed to save settings', 'error');
            }
        }
    };

    const handleReset = () => {
        setLayouts(normalizeTableLayouts(null));
        setWidths(DEFAULT_TABLE_COLUMN_WIDTHS);
    };

    if (!isOpen) return null;

    const t = theme || {
        modalOverlay: 'bg-black/70 backdrop-blur-sm',
        modalBg: 'bg-gray-900',
        modalBorder: 'border-gray-800',
        modalHeaderBg: 'bg-gray-950/50',
        modalTitle: 'text-white',
        modalCloseIcon: 'text-gray-400 hover:text-white',
        iconAccent: 'text-blue-400',
        buttonPrimary: 'bg-blue-600 hover:bg-blue-500 text-white',
        subText: 'text-gray-400',
        card: 'bg-gray-800/40 border-gray-700/50',
        text: 'text-gray-200',
        button: 'bg-gray-800 text-gray-300'
    };

    return (
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${t.modalOverlay}`}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={`${t.modalBg} border ${t.modalBorder} rounded-xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[85vh]`}>
                {/* Header */}
                <div className={`flex items-center justify-between p-4 border-b ${t.modalBorder} ${t.modalHeaderBg} rounded-t-xl`}>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                            <Table className={`w-5 h-5 ${t.iconAccent || 'text-blue-400'}`} />
                        </div>
                        <div>
                            <h2 className={`text-base font-bold ${t.modalTitle}`}>Table Column Settings</h2>
                            <p className={`text-xs ${t.subText}`}>Configure column width percentages for all table variables</p>
                        </div>
                    </div>
                    <button onClick={onClose} className={`p-2 hover:bg-white/10 rounded-lg transition-colors ${t.modalCloseIcon}`}>
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {TABLE_CONFIGS.map((table) => {
                        const tableCols = widths[table.key] || DEFAULT_TABLE_COLUMN_WIDTHS[table.key];
                        const totalPct = table.columns.reduce((sum, col) => sum + (parseFloat(tableCols[col.id]) || 0), 0);
                        const is100 = Math.abs(totalPct - 100) < 0.1;
                        const tLayout = layouts[table.key] || DEFAULT_TABLE_LAYOUT;

                        return (
                            <div key={table.key} className={`p-4 border ${t.card || 'border-gray-800 bg-gray-900/50'} rounded-xl space-y-3`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className={`text-sm font-semibold ${t.text || 'text-gray-200'}`}>{table.label}</h3>
                                        <p className={`text-xs ${t.subText || 'text-gray-400'}`}>{table.desc}</p>
                                    </div>
                                    <div className={`text-xs px-2.5 py-1 rounded-full flex items-center gap-1 font-medium ${is100 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                                        {is100 ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                                        Total: {totalPct}%
                                    </div>
                                </div>

                                {/* Whole-table width (this table only) */}
                                <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-950/60 p-2.5 rounded-lg border border-gray-800/80">
                                    <div>
                                        <div className="text-xs font-medium text-gray-200">ขยายตารางเต็มหน้ากระดาษ</div>
                                        <div className="text-[11px] text-gray-500">เปิด = เต็มหน้า ({maxCm} cm) · ปิด = กำหนดความกว้างทั้งตารางเอง (ไม่เกิน {maxCm} cm)</div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        {tLayout.fullWidth === false && (
                                            <div className="relative flex items-center w-28">
                                                <input
                                                    type="number"
                                                    value={tLayout.totalCm}
                                                    onChange={(e) => {
                                                        const v = parseFloat(e.target.value);
                                                        updateLayout(table.key, { totalCm: isNaN(v) ? '' : Math.min(v, maxCm) });
                                                    }}
                                                    className="w-full bg-gray-900 border border-gray-700 rounded px-2.5 py-1 text-xs text-white pr-9 focus:outline-none focus:border-blue-500"
                                                    placeholder={String(maxCm)}
                                                    min="0.1"
                                                    max={maxCm}
                                                    step="0.1"
                                                />
                                                <span className="absolute right-2 text-xs text-gray-500 font-medium">cm</span>
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={tLayout.fullWidth !== false}
                                            onClick={() => updateLayout(table.key, { fullWidth: !(tLayout.fullWidth !== false) })}
                                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${tLayout.fullWidth !== false ? 'bg-blue-600' : 'bg-gray-600'}`}
                                        >
                                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${tLayout.fullWidth !== false ? 'translate-x-6' : 'translate-x-1'}`} />
                                        </button>
                                    </div>
                                </div>

                                {/* Row padding (top / bottom) : header row and body rows are independent */}
                                <div className="bg-gray-950/60 p-2.5 rounded-lg border border-gray-800/80 space-y-2">
                                    <div>
                                        <div className="text-xs font-medium text-gray-200">ระยะห่างบน-ล่างของแถว (padding, หน่วย pt)</div>
                                        <div className="text-[11px] text-gray-500">เว้นว่าง = ค่าเดิม (บน {LEGACY_PADDING_PT.top} / ล่าง {LEGACY_PADDING_PT.bottom}) · ต่ำสุด 0 สูงสุด {MAX_ROW_PADDING_PT} · แถวจะไม่เตี้ยกว่าตัวหนังสือ (Word ขยายแถวตามตัวอักษรเสมอ)</div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {[['head', 'แถวหัวข้อ'], ['body', 'แถวรายการข้อความ']].map(([grp, label]) => (
                                            <div key={grp} className="flex items-center gap-2">
                                                <span className="text-[11px] text-gray-300 w-28 shrink-0">{label}</span>
                                                {[['top', 'บน'], ['bottom', 'ล่าง']].map(([side, sideLabel]) => (
                                                    <div key={side} className="relative flex items-center w-24">
                                                        <span className="absolute left-2 text-[10px] text-gray-500">{sideLabel}</span>
                                                        <input
                                                            type="number"
                                                            data-pad={`${grp}-${side}`}
                                                            value={tLayout.pad?.[grp]?.[side] ?? ''}
                                                            onChange={(e) => updatePad(table.key, grp, side, e.target.value === '' ? '' : e.target.value)}
                                                            className="w-full bg-gray-900 border border-gray-700 rounded pl-7 pr-6 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
                                                            placeholder={String(LEGACY_PADDING_PT[side])}
                                                            min="0"
                                                            max={MAX_ROW_PADDING_PT}
                                                            step="0.5"
                                                        />
                                                        <span className="absolute right-2 text-[10px] text-gray-500">pt</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-1">
                                    {table.columns.map((col, idx) => (
                                        <div key={col.id} className="flex flex-col gap-1 bg-gray-950/60 p-2.5 rounded-lg border border-gray-800/80">
                                            <label className="text-[11px] font-medium text-gray-300 truncate" title={col.label}>
                                                {col.label}
                                            </label>
                                            <div className="relative flex items-center">
                                                <input
                                                    type="number"
                                                    value={tableCols[col.id] !== undefined ? tableCols[col.id] : col.default}
                                                    onChange={(e) => handleColumnChange(table.key, col.id, e.target.value)}
                                                    className="w-full bg-gray-900 border border-gray-700 rounded px-2.5 py-1 text-xs text-white pr-7 focus:outline-none focus:border-blue-500"
                                                    placeholder={String(col.default)}
                                                    min="1"
                                                    max="100"
                                                    step="1"
                                                />
                                                <span className="absolute right-2 text-xs text-gray-500 font-medium">%</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Footer */}
                <div className={`flex items-center justify-between p-4 border-t ${t.modalBorder} ${t.modalHeaderBg} rounded-b-xl`}>
                    <button
                        onClick={handleReset}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg hover:bg-white/10 transition-colors ${t.subText}`}
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset to Defaults
                    </button>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={onClose}
                            className={`px-4 py-1.5 text-xs font-medium rounded-lg hover:bg-white/10 transition-colors ${t.button || 'bg-gray-800 text-gray-300'}`}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            className={`px-4 py-1.5 text-xs font-medium rounded-lg shadow-lg shadow-blue-500/20 transition-all ${t.buttonPrimary || 'bg-blue-600 hover:bg-blue-500 text-white'}`}
                        >
                            Save Settings
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
