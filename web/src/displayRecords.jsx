import { useState, useMemo, useEffect, use } from "react";
import Papa from "papaparse";

export default function App() {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState({ key: "bill_date", dir: "desc" });
    const [page, setPage] = useState(1);
    const pageSize = 20;

    useEffect(() => {
        setLoading(true);
        setError("");
        Papa.parse(csvUrl, {
            download: true,
            header: true,
            skipEmptyLines: true,
            complete: (results) =>{
                const data = (results.data ?? []).map((r,i)=>({
                    id: i + 1,
                    file: r.file ?? "",
                    supplier: r.supplier ?? "",
                    bill_date: r.bill_date ? new Date(r.bill_date) : new Date(),
                    amount: parseFloat(r.amount) || 0,
                }));
                setRows(data);
                setPage(1);
                setLoading(false);
            },
            error: (err) => {
                setError("Failed to load data: " + err.message);
                setLoading(false);
            },
        });
    }, [csvUrl]);

    function normalizedData(s){
        if (!s || typeof s !== "string") return s;
        let t = s.replace(/([A-Za-z])(?=\\d)/g, "$1 ").replace(/,(?=\\d{4})/g, ", ");
        return t.replace(/\\s+/g, " ").trim();
    }
    function toNumber(v){
        if (typeof v === "number") return v;
        if (!v) return null;
        const n = parseFloat(String(v).replace(/[^0-9.\\-]/g, ""));
        return Number.isFinite(n) ? n : null;
    }
    function onHeaderClick(key){
        setSort((s) => (s.key !== key ? { key, dir: "asc" } : { key, dir: s.dir === "asc" ? "desc" : "asc" }));
    }

    const filtered = useMemo(()=>{
        const q = query.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter((r)=>
            [r.file, r.supplier, r.bill_date, r.amount?.toString()].some((v)=>(v ?? "").toString().toLowerCase().incluses(q))
        );
    }, [rows, query]);

    const sorted = useMemo(()=>{
        const { key, dir } = sort;
        const mult = dir === "asc" ? 1 : -1;
        const arr = [...filtered];
        arr.sort((a,b)=>{
            const va = a[key];
            const vb = b[key];
            if(key==="amount"){
                const na = typeof va === "number" ? va: Number(va) || -Infinity;
                const nb = typeof vb === "number" ? vb: Number(vb) || -Infinity;
                return (na-nb) * mult;
            }
            if(key==="bill_date"){
                const da = new Date(va || 0).getTime();
                const db = new Date(vb || 0).getTime();
                return (da - db) * mult;
            }
            return String(va ?? "").localeCompare(String(vb ?? "")) * mult;
        });
        return arr;
    }, [filtered, sort]);
    
    const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
    const paged = useMemo(()=>{
        const start = (page - 1) * pageSize;
        return sorted.slice(start, start + pageSize);
    }, [sorted, page, pageSize]);

    useEffect(()=>{
        if(page>totalPages)
            setPage(totalPages);
    }, [totalPages, page]);

    return (
        <div style={{ fontFamily: "Inter, system-ui, sans-serif", padding: 24, background: "#f7f7f7", minHeight: "100vh" }}>
            <div style={{ maxWidth: 1100, margin: "0 auto" }}>
                <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 8 }}>Receipts Viewer</h1>
                <p style={{ color: "#555", marginBottom: 16 }}>Reading <code>financial_data.csv</code> from the app</p>

                <div style={{display: "flex", gap: 12, marginBottom: 16 }}>
                    <input
                        value={query}
                        onChange={(e)=>setQuery(e.target.value)}
                        placeholder="Search Supplier, Date or Amount"
                        style={{ padding: "10px 12px", borderRadius: 12, border: "1px solid #ddd", flex: 1 }} 
                    />
                    <button 
                        onClick={()=>window.location.reload()}
                        style={{ padding: "10px 12px", borderRadius: 12, border: "1px solid #ddd", background: "#fff" }} 
                    >
                        Refresh CSV
                    </button>
                </div>

                {error && (
                    <div style={{ background: "#fde8e8", border: "1px solid #f5b5b5", padding: 12, borderRadius: 12, color: "#a30000", marginBottom: 12 }}>
                        {error}
                    </div>
                )}

                <div style={{ overflow: "hidden", borderRadius: 16, border: "1px solid #eee", background: "#fff" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                        <thead style={{ background: "#f2f2f2" }}>
                            <tr>
                                {[
                                    { key: "file", label: "File" },
                                    { key: "supplier", label: "Supplier" },
                                    { key: "bill_date", label: "Bill Date" },
                                    { key: "amount_due", label: "Amount Due" },
                                ].map(col=>(
                                    <th
                                        key={col.key}
                                        onClick={(onHeaderClick(col.key))}
                                        style={{ textAlign: "left", padding: "12px 16px", cursor: "pointer", userSelect: "none" }}
                                        title="Click to sort" >
                                            {col.label} {sort.key === col.key ? (sort.dir === "asc" ? "↑" : "↓") : ""}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {paged.length === 0 ? (
                                <tr><td colSpan={4} style={{ padding: 28, textAlign: "center", color: "#777" }}>{loading ? "Loading...": "No Rows"}</td></tr>
                            ):(
                                paged.map(r=>(
                                    <tr key={`${r.id}-${r.file}`} style={{ borderTop: "1px solid #f3f3f3" }}>
                                        <td style={{ padding: "10px 16px" }}>{r.supplier || "-"}</td>
                                        <td style={{ padding: "10px 16px" }}>{r.bill_date || "-"}</td>
                                        <td style={{ padding: "10px 16px" }}>
                                            {typeof r.amount === "number" ? r.amount.toLocaleString(undefined, { style: "currency", currency: "USD" }): "-"}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
                    <small style={{ color: "#666" }}>Showing {paged.length} of {sorted.length} rows</small>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <button disabled={page<=1} onClick={(setPage(p=>Math.max(1,p-1)))}>Prev</button>
                        <span>{page} / {totalPages}</span>
                        <button disabled={page >= totalPages} onClick={setPage(p=>Math.min(totalPages,p+1))}>Next</button>
                    </div>
                </div>
            </div>
        </div>
    );
}