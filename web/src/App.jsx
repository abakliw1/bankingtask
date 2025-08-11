import { useState } from "react";
import SignUp from "./signUp";
import Login from "./login";
import DisplayRecords from "./displayRecords";
import ProcessPdf from "./processPdf";
import UploadCsv from "./uploadCsv";
import { CsvContextProvider, UseCsvContext } from "./csvContext";
import Papa from "papaparse";

const API_BASE_URL = (import.meta.env?.VITE_API_URL
    ? `${String(import.meta.env.VITE_API_URL).replace(/\/+$/, "")}/api`
    : "http://localhost:5000/api");

/* Build a minimal CSV from parsed rows if the original File is gone */
function buildCsvBlobFromRows(rows) {
  if (!rows?.length) return null;
  const minimal = rows.map((r) => ({
    Date: r.bill_date_iso,       // ISO string we parsed earlier
    Description: r.supplier,
    Amount: r.amount_due_num,    // number
  }));
  const csvText = Papa.unparse(minimal);
  return new Blob([csvText], { type: "text/csv" });
}

function AuthedApp({user, onSignedOut}){
  const { csvFile, csvRows, clearCsv } = UseCsvContext();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const handleSignOut = async () => {
    try{
      setBusy(true);
      // Prefer the real File; if missing (e.g., hot-reload), rebuild from rows.
      let fileToSend = csvFile;
      if (!fileToSend && csvRows?.length){
        const blob = buildCsvBlobFromRows(csvRows);
        if (blob) fileToSend = new File([blob], "uploaded.csv", {type: "text/csv"});
      }

      if (fileToSend){
        setMsg("Saving CSV to ledger…");
        const form = new FormData();
        form.append("csv_file", fileToSend);
        form.append("username", user.username);

        const res = await fetch(`${API_BASE_URL}/upload-csv`, { method: "POST", body: form });
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || "Upload failed");
        setMsg(`Saved ${data.transactions_processed} of ${data.total_transactions} transaction(s) to your ledger.`);
      }
    } catch(e){
      console.error(e);
      setMsg(e.message || "Failed to save CSV");
    } finally{
      clearCsv();       // clear local CSV state regardless of outcome
      setBusy(false);
      onSignedOut();    // actually sign out
    }
  };
  return (
    <div style={{ padding: 24, color: "#111" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
        <div>Signed in as <strong>{user.username}</strong></div>
        <button onClick={handleSignOut} disabled={busy} title="Saves any loaded CSV, then signs out">
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </div>

      {msg && (
        <div style={{ background:"#f0f9ff", border:"1px solid #bae6fd", padding:12, borderRadius:8, color:"#0369a1", marginBottom:12 }}>
          {msg}
        </div>
      )}

      <UploadCsv user={user} />
      <ProcessPdf user={user} onProcessingComplete={()=>{}} />
      <DisplayRecords user={user} />
    </div>
  );
}

function AppInner (){
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("login"); // or 'signup'

  if (!user){
    return mode === "login" ? (
      <Login onSignedIn={(u) => setUser(u)} onSwitchToSignUp={() => setMode("signup")} />
    ) : (
      <SignUp onSignedIn={(u) => setUser(u)} onSwitchToLogin={() => setMode("login")} />
    );
  }
  return <AuthedApp user={user} onSignedOut={()=>setUser(null)} />;
}

export default function App(){

  return(
    <CsvContextProvider>
      <AppInner />
    </CsvContextProvider>
  );
};