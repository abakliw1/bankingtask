import { createContext, useContext, useMemo, useState } from "react";

const Ctx = createContext();

export function CsvContextProvider({ children }) {
    const [csvFile, setCsvFile] = useState(null);
    const [csvRows, setCsvRows] = useState([]);

    const value = useMemo(()=>({
        csvFile,
        setCsvFile,
        csvRows,
        setCsvRows,
        clearCsv: () =>{ setCsvFile(null); setCsvRows([]); }
    }), [csvFile, csvRows]);

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function UseCsvContext() {
    const context = useContext(Ctx);
    if (!context) {
        throw new Error("useCsvContext must be used within a CsvContextProvider");
    }
    return context;
}