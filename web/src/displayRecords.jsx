// web/displayRecords.jsx
import { useEffect, useMemo, useState } from "react";
import { UseCsvContext } from "./csvContext";
import { db } from "./firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";

/* ---------- helpers ---------- */

const fmtDate = (v) => {
    if (!v) return "";
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? new Date(v) : new Date(v);
    return Number.isFinite(d.getTime()) ? d.toLocaleDateString() : String(v);
};

const toEpoch = (v) => {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? new Date(v) : new Date(v); 
    return Number.isFinite(d.getTime()) ? d.getTime() : 0; 
};

const normalizeSupplier = (s) => String(s || "").replace(/\s+/g, " ").replace(/[^\w\s]/g, "").trim().toUpperCase();
const toCents = (n) => { const v = typeof n === "number" ? n : parseFloat(String(n).replace(/[^0-9.-]/g,"")); return Number.isFinite(v) ? Math.round(Math.abs(v)*100) : null; };
const makeKey = ({ supplier, bill_date_iso, amount_due_num }) => `${bill_date_iso || ""}|${normalizeSupplier(supplier)}|${toCents(amount_due_num) ?? "?"}`;

/* ---------- component ---------- */
export default function DisplayRecords({ user }) {
  // Ledger (Firestore)
    const [ledgerRows, setLedgerRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");

  // Uploaded CSV to compare (client-side only)
    const { csvRows } = UseCsvContext();

  // UI state
    const [queryText, setQueryText] = useState("");
    const [sort, setSort] = useState({ key: "bill_date_epoch", dir: "desc" });
    const [page, setPage] = useState(1);
    const [filter, setFilter] = useState("all"); // 'all' | 'match' | 'ledgerOnly' | 'csvOnly'
    const pageSize = 20;

  /* --- Load ledger from Firestore --- */
    useEffect(() => {
        if (!user?.username) return;
        setLoading(true);
        setErr("");

        const qy = query(collection(db, "receipts"), where("username", "==", user.username));
        const unsub = onSnapshot(qy,
            (snap) => {
                const data = snap.docs.map((d) => {
                    const v = d.data() || {};
                    const supplier = v.supplier || "";
                    const bill_date_iso = typeof v.bill_date === "string" ? v.bill_date : String(v.bill_date || "");
                    const amount_due_num = typeof v.amount_due === "number" ? v.amount_due : parseFloat(v.amount_due) || null;
                    return {
                        // shape for table
                        id: d.id,
                        supplier,
                        bill_date_iso,
                        bill_date_display: bill_date_iso ? fmtDate(bill_date_iso) : "",
                        bill_date_epoch: toEpoch(bill_date_iso),
                        amount_due_num,
                        amount_due_display: (typeof amount_due_num==="number") ? amount_due_num.toLocaleString(undefined,{style:"currency", currency:"USD"}) : "-",
                        source: v.source || "-",
                        created_display: v.created_at?.toDate?.() ? v.created_at.toDate().toLocaleString() : "",
                        created_epoch: v.created_at?.toDate?.() ? v.created_at.toDate().getTime() : 0,
                        origin: "ledger",
                        // matching
                        key: makeKey({ supplier, bill_date_iso, amount_due_num }),
                    };
                });
                setLedgerRows(data);
                setPage(1);
                setLoading(false);
            },
            (e) => {
                console.error(e);
                setErr(e.message || "Failed to load receipts");
                setLoading(false);
            }
        );
        return () => unsub();
    }, [user?.username]);

    // Build match sets (by key)
    const reconSets = useMemo(() => {
        const ledgerKeys = new Set(ledgerRows.map(r => r.key));
        const csvKeys = new Set(csvRows.map(r => makeKey(r)));
        const matchKeys = new Set([...ledgerKeys].filter(k => csvKeys.has(k)));
        return { ledgerKeys, csvKeys, matchKeys };
    }, [ledgerRows, csvRows]);

    // Apply reconciliation filter
    const baseRows = useMemo(() =>{
        const { ledgerKeys, csvKeys, matchKeys } = reconSets;
        if (filter === "all")       return ledgerRows;
        if (filter === "match")     return ledgerRows.filter(r => matchKeys.has(r.key));
        if (filter === "ledgerOnly")return ledgerRows.filter(r => !csvKeys.has(r.key));
        if (filter === "csvOnly")   return csvRows.filter(r => !ledgerKeys.has(makeKey(r))).map((r,i) => ({
            id: `csv-${i+1}`,
            supplier: r.supplier || "",
            bill_date_iso: r.bill_date_iso || "",
            bill_date_display: fmtDate(r.bill_date_iso),
            bill_date_epoch: toEpoch(r.bill_date_iso),
            amount_due_num: r.amount_due_num,
            amount_due_display: (typeof r.amount_due_num==="number") ? r.amount_due_num.toLocaleString(undefined,{style:"currency", currency:"USD"}) : "-",
            source: "Uploaded CSV",
            created_display: "-",
            created_epoch: 0,
            key: makeKey(r),
            origin: "csv",
        }));
        return ledgerRows;
    }, [filter, ledgerRows, csvRows, reconSets]);

    // Search, sort, paginate
    const searched = useMemo(() =>{
        const q = queryText.trim().toLowerCase();
        if(!q) return baseRows;
        return baseRows.filter((r) =>
            [r.supplier, r.bill_date_iso, r.amount_due_display, r.source, r.created_display].join(" ").toLowerCase().includes(q)
        );
    }, [baseRows, queryText]);

    const onHeaderClick = (key) => setSort(s => (s.key!==key ? {key, dir:"asc"} : {key, dir: s.dir==="asc"?"desc":"asc"}));

    const sorted = useMemo(() =>{
        const { key, dir } = sort; const mult = dir==="asc" ? 1 : -1;
        const arr = [...searched];
        arr.sort((a,b) =>{
            if (key==="amount_due_num" || key==="bill_date_epoch" || key==="created_epoch")
                return ((a[key]??-Infinity) - (b[key]??-Infinity)) * mult;
            return String(a[key]??"").localeCompare(String(b[key]??"")) * mult;
        });
        return arr;
    }, [searched, sort]);

    const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
    const paged = useMemo(()=>sorted.slice((page-1)*pageSize, (page-1)*pageSize + pageSize), [sorted, page, pageSize]);
    useEffect(()=>{ if(page>totalPages) setPage(totalPages); }, [totalPages, page]);

    // Counts for filter chips
    const counts = useMemo(() => {
        const { ledgerKeys, csvKeys, matchKeys } = reconSets;
        const matchCount      = [...ledgerRows].filter(r => matchKeys.has(r.key)).length;     // ledger side
        const ledgerOnlyCount = [...ledgerRows].filter(r => !csvKeys.has(r.key)).length;      // ledger side
        const csvOnlyCount    = [...csvRows].filter(r => !ledgerKeys.has(makeKey(r))).length; // csv side
        return { all: ledgerRows.length, match: matchCount, ledgerOnly: ledgerOnlyCount, csvOnly: csvOnlyCount };
    }, [reconSets, ledgerRows, csvRows]);

    return (
        <div style={{ fontFamily: "Inter, system-ui, sans-serif", padding: 24, background: "#f7f7f7", minHeight: "100vh", color: "#111" }}>
            <div style={{ maxWidth: 1100, margin: "0 auto" }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 8 }}>Receipts Viewer</h1>
                <p style={{ color: "#555", marginBottom: 16 }}>
                    Ledger from Firestore for <b>{user?.username}</b>. Reconcile against a CSV you upload below (client-side only).
                </p>

                {/* Reconciliation controls (single-table filters) */}
                <div style={{ display:"flex", gap:12, marginBottom:16, flexWrap:"wrap", alignItems:"center" }}>
                    <div style={{ display:"flex", gap:8, alignItems:"center", background:"#fff", border:"1px solid #e5e7eb", borderRadius:12, padding:6 }}>
                        <button
                            onClick={() => setFilter("all")}
                            style={{ borderRadius: 8, border: "1px solid #ddd", background: filter === "all" ? "#111" : "#fff", color: filter === "all" ? "#fff" : "#111" }}
                        >
                            All ({counts.allCount})
                        </button>
                        <button
                            onClick={() => setFilter("match")}
                            style={{ borderRadius: 8, border: "1px solid #ddd", background: filter === "match" ? "#111" : "#fff", color: filter === "match" ? "#fff" : "#111" }}
                            title="Ledger rows that also appear in the uploaded CSV"
                        >
                            Match ({counts.matchCount})
                        </button>
                        <button
                            onClick={() => setFilter("ledgerOnly")}
                            style={{ borderRadius: 8, border: "1px solid #ddd", background: filter === "ledgerOnly" ? "#111" : "#fff", color: filter === "ledgerOnly" ? "#fff" : "#111" }}
                            title="Present only in ledger"
                        >
                            Only in ledger ({counts.ledgerOnlyCount})
                        </button>
                        <button
                            onClick={() => setFilter("csvOnly")}
                            style={{ borderRadius: 8, border: "1px solid #ddd", background: filter === "csvOnly" ? "#111" : "#fff", color: filter === "csvOnly" ? "#fff" : "#111" }}
                            title="Present only in uploaded CSV"
                        >
                            Only in uploaded CSV ({counts.csvOnlyCount})
                        </button>
                    </div>

                    <input 
                        value={queryText}
                        onChange={(e)=>setQueryText(e.target.value)}
                        placeholder="Search supplier, date, amount, or source"
                        style={{ padding:"10px 12px", borderRadius:12, border:"1px solid #ddd", flex:1, minWidth:240 }} 
                    />
                    <button onClick={()=>setQueryText("")} style={{ borderRadius:12, border:"1px solid #ddd", background:"#fff" }}>Clear</button>
                </div>
                {filter === "csvOnly" && csvRows.length === 0 && (
                    <div style={{ background:"#fff8e1", border:"1px solid #ffe58f", color:"#8a6d3b", padding:10, borderRadius:8, marginBottom:12 }}>
                        Load a CSV in the “Upload CSV” panel to see rows that are only in the CSV.
                    </div>
                )}
                {err && (
                    <div style={{ background:"#fde8e8", border:"1px solid #f5b5b5", padding:12, borderRadius:12, color:"#a30000", marginBottom:12 }}>
                        {err}
                    </div>
                )}

                <div style={{ overflow:"hidden", borderRadius:16, border:"1px solid #eee", background:"#fff" }}>
                    <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
                        <thead style={{ background:"#f2f2f2" }}>
                            <tr>
                                {[
                                    { key:"supplier", label:"Supplier" },
                                    { key:"bill_date_epoch", label:"Bill Date" },
                                    { key:"amount_due_num", label:"Amount" },
                                    { key:"source", label:"Source" },
                                    { key:"created_epoch", label:"Created" },
                                ].map(col=>(
                                    <th key={col.key} onClick={()=>onHeaderClick(col.key)} style={{ textAlign:"left", padding:"12px 16px", cursor:"pointer", userSelect:"none", whiteSpace:"nowrap" }}>
                                        {col.label} {sort.key===col.key ? (sort.dir==="asc"?"↑":"↓") : ""}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {paged.length===0 ? (
                                <tr><td colSpan={5} style={{ padding:28, textAlign:"center", color:"#777" }}>{loading ? "Loading..." : "No rows"}</td></tr>
                            ) : (
                                paged.map(r=>(
                                    <tr key={`${r.origin}-${r.id}`} style={{ borderTop:"1px solid #f3f3f3" }}>
                                        <td style={{ padding:"10px 16px" }}>{r.supplier || "-"}</td>
                                        <td style={{ padding:"10px 16px" }}>{r.bill_date_display || r.bill_date_iso || "-"}</td>
                                        <td style={{ padding:"10px 16px" }}>{r.amount_due_display}</td>
                                        <td style={{ padding:"10px 16px" }}>{r.origin==="csv" ? "Uploaded CSV" : (r.source || "Ledger")}</td>
                                        <td style={{ padding:"10px 16px" }}>{r.origin==="csv" ? "-" : (r.created_display || "-")}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", marginTop:12 }}>
                    <small style={{ color:"#666" }}>Showing {paged.length} of {sorted.length} rows</small>
                    <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                        <button disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Prev</button>
                        <span>{page} / {totalPages}</span>
                        <button disabled={page>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}>Next</button>
                    </div>
                </div>                    
            </div>
        </div>               
    );
}
