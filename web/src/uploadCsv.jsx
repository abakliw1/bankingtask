import { useState, useRef } from "react";
import Papa from "papaparse";
import { UseCsvContext } from "./csvContext";

const toISO = (y, m, d) => `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;

function parseDate(raw) {
    if(!raw) return null;
    const s = String(raw).trim();
    let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if(m) return toISO(+m[1],+m[2],+m[3]);
    m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if(m && +m[1]<=12 && +m[2]<=31){const yy=+m[3];return toISO(yy<100?2000+yy:yy,+m[1],+m[2]);}
    m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if(m){const yy=+m[3];return toISO(yy<100?2000+yy:yy,+m[2],+m[1]);}
    m = s.match(/([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})/);
    if(m){const months=["january","february","march","april","may","june","july","august","september","october","november","december"];const i=months.indexOf(m[1].toLowerCase());if(i>=0)return toISO(+m[3],i+1,+m[2]);}
    const d = new Date(s); return Number.isFinite(d.getTime())? toISO(d.getFullYear(), d.getMonth()+1, d.getDate()) : null;
}

const toCents = (n) => {
    const v = typeof n === "number" ? n : parseFloat(String(n).replace(/[^0-9.-]/g,""));
    if(!Number.isFinite(v)) return null;
    return Math.round(Math.abs(v)*100);
}

export default function UploadCsv({ user }) {
    const { csvFile, setCsvFile, csvRows, setCsvRows, clearCsv } = UseCsvContext();
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [preview, setPreview] = useState(null);
    const inputRef = useRef(null);

    const handleFileSelect = (event) =>{
        const f = event.target.files?.[0];
        setStatus(""); setError(""); setPreview(null);
        setCsvRows([]); setCsvFile(null);
        if(!f) return;

        if(f.type !== "text/csv" && !f.name.endsWith('.csv')){
            setError("Please select a valid CSV file");
            if (inputRef.current) inputRef.current.value = "";
            return;
        }

        // show a tiny preview
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result || "";
            const lines = String(text).split('\n').slice(0, 6); // Show first 5 lines
            setPreview(lines.join('\n'));
        };
        reader.readAsText(f);

        Papa.parse(f, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                try{
                    const rows = results.data.map((r) => {
                        const map = Object.fromEntries(Object.entries(r).map(([k,v])=>[k.toLowerCase().trim(), v]));
                        const dateVal = map.date || map["transaction date"] || map["posted date"] || map["bill_date"] || map["bill date"] || "";
                        const descVal = map.description || map.transaction || map.details || map.memo || map.payee || map.supplier || "";
                        const amtVal  = map.amount ?? map.debit ?? map.credit ?? map["amount due"] ?? map["amount_due"] ?? "";
                        const bill_date_iso = parseDate(dateVal);
                        const cents = toCents(amtVal);
                        const amount_due_num = cents==null ? null : cents/100;
                        return {
                            supplier: String(descVal||"").trim(),
                            bill_date_iso,
                            amount_due_num,
                        };
                    }).filter(r => r.supplier && r.bill_date_iso && r.amount_due_num!=null);
                    setCsvRows(rows);
                    setCsvFile(f);
                    setStatus(`Loaded ${rows.length} transaction(s). This CSV will be saved when you sign out.`);
                } catch(err){
                    console.error("Error parsing CSV:", err);
                    setError("Failed to parse CSV file. Please check the format.");
                }
            },
            error: (err) => {
                console.error("CSV parsing error:", err);
                setError("Failed to parse CSV file. Please check the format.");
                if (inputRef.current) inputRef.current.value = "";
            }
        });
    };

    const clear = () => {
        clearCsv();
        setStatus("");
        setError("");
        setPreview(null);
        if (inputRef.current) inputRef.current.value = "";
    };

    return (
        <div style={{ background:"#fff", border:"1px solid #eee", borderRadius:12, padding:20, marginBottom:20, color:"#111" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <h3 style={{ margin:0, fontSize:18, fontWeight:600 }}>Upload Bank Statement CSV</h3>
                <button
                    onClick={() => setShowForm(s=> !s)}
                    style={{
                        padding: "8px 16px",
                        borderRadius: 8,
                        border: "1px solid #ddd",
                        background: "#fff",
                        cursor: "pointer"
                    }}
                >
                    {showForm ? "Hide" : "Upload CSV"}
                </button>
            </div>

            {showForm && (
                <div>
                    <p style={{ color: "#666", marginBottom: 16, fontSize: 14 }}>
                        Upload a bank statement CSV file to add transactions to your receipts.
                        The CSV should contain columns for date, description, and amount.
                    </p>

                    <input type="file" ref={inputRef} accept=".csv,text/csv" onChange={handleFileSelect} />
                    { csvFile && (
                        <div style={{ fontSize:12, color:"#666", marginTop:8 }}>
                            Selected: {csvFile.name} • {csvRows.length} rows parsed
                        </div>
                    )}

                    {preview && (
                        <div style={{ marginTop:16 }}>
                            <label htmlFor="Preview" style={{ display:"block", fontSize:13, marginBottom:6 }}>CSS Preview</label>
                            <pre style={{ background:"#f8f9fa", border:"1px solid #e9ecef", borderRadius:6, padding:12, fontSize:12, maxHeight:150, overflow:"auto" }}>
                                {preview}
                            </pre>
                        </div>
                    )}

                    {status && <div style={{ background:"#f0f9ff", border:"1px solid #bae6fd", padding:12, borderRadius:8, color:"#0369a1", marginTop:12 }}>{status}</div>}
                    {error  && <div style={{ background:"#fde8e8", border:"1px solid #f5b5b5", padding:12, borderRadius:8, color:"#a30000", marginTop:12 }}>{error}</div>}

                    { csvFile && (
                        <div style={{ marginTop:12 }}>
                            <button onClick={clear} style={{ background:"#fff", color:"#111", border:"1px solid #6b7280" }}>Clear CSV</button>
                        </div>
                    )}

                    <div style={{ marginTop:12, fontSize:12, color:"#666" }}>
                        <strong>Note: </strong>We won’t write to your ledger until you sign out. This avoids accidental duplicates while you review.
                    </div>
                </div>
            )}
        </div>
    );
}