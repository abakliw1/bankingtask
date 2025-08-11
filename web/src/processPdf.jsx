import { useState, useRef, useEffect } from "react";

export default function ProcessPdf({ user, onProcessingComplete }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [showForm, setShowForm] = useState(false);

    const API_BASE_URL = "http://localhost:5000/api";

    const pollIntervalRef = useRef(null);
    const timeoutRef = useRef(null);
    const processingRef = useRef(false);

    useEffect(()=>{
        return () =>{
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    },[]);

    const clearTimers = () =>{
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        pollIntervalRef.current = null;
        timeoutRef.current = null;
    }

    const startPolling = () =>{
        // Poll status every 2s
        pollIntervalRef.current = setInterval(async () =>{
            try {
                const res = await fetch(`${API_BASE_URL}/processing-status/${user.username}`);
                const data = await res.json();
                if (res.ok){
                    setStatus(data.message || "");
                    if (data.status === "completed"){
                        processingRef.current = false;
                        setIsProcessing(false);
                        setStatus("Processing completed successfully!");
                        clearTimers();
                        onProcessingComplete?.();

                        // reset the form a bit later (UI nicety)
                        setTimeout(()=>{
                            setShowForm(false);
                            setEmail("");
                            setPassword("");
                            setStatus("");
                        }, 1500);
                    } else if (data.status === "error"){
                        processingRef.current = false;
                        setIsProcessing(false);
                        setError(data.message || "An error occurred during processing.");
                        clearTimers();
                    }
                } else {
                    processingRef.current = false;
                    setIsProcessing(false);
                    setStatus("Processing completed!");
                    clearTimers();
                }
            } catch (e){
                console.error("Error polling status:", e);
                processingRef.current = false;
                setIsProcessing(false);
                setError("Error checking processing status");
                clearTimers();
            }
        }, 2000); // Poll every 2 seconds

        // Hard stop after 5 minutes
        timeoutRef.current = setTimeout(() =>{
            if (processingRef.current){
                processingRef.current = false;
                setIsProcessing(false);
                setError("Processing timed out. Please try again.");
                clearTimers();
            }
        }, 300000); // 5 minutes
    };

    const startProcessing = async () => {
        if (!email || !password) {
            setError("Please enter both email and password");
            return;
        }

        setIsProcessing(true);
        setError("");
        setStatus("Starting PDF processing...");
        processingRef.current = true;

        clearTimers();

        try {
            // Start the processing
            const response = await fetch(`${API_BASE_URL}/process-pdf`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    username: user.username,
                    email: email,
                    password: password,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to start processing");
            }

            setStatus("Processing started. Checking status...");
            startPolling();

        } catch (err) {
            processingRef.current = false;
            setError(err.message);
            setIsProcessing(false);
            setStatus("");
            clearTimers();
        }
    };

    const cancelProcessing = async () => {
        try {
            await fetch(`${API_BASE_URL}/clear-status/${user.username}`, {
                method: "DELETE",
            });
        } catch (err) {
            console.error("Error canceling processing:", err);
        }

        processingRef.current = false;
        setIsProcessing(false);
        setStatus("");
        setError("");
        clearTimers();
    };

    return (
        <div style={{
            background: "#fff",
            border: "1px solid #eee",
            borderRadius: 12,
            padding: 20,
            marginBottom: 20
        }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Process PDF Receipts</h3>
                <button
                    onClick={() => setShowForm(s => !s)}
                    style={{
                        padding: "8px 16px",
                        borderRadius: 8,
                        border: "1px solid #ddd",
                        background: "#fff",
                        cursor: "pointer"
                    }}
                >
                    {showForm ? "Hide" : "Process PDFs"}
                </button>
            </div>

            {showForm && (
                <div>
                    <p style={{ color: "#666", marginBottom: 16, fontSize: 14 }}>
                        Enter your Gmail credentials to process PDF receipts from your email.
                        Make sure to use an App Password, not your regular Gmail password.
                    </p>

                    <div style={{ marginBottom: 16 }}>
                        <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                            Email Address
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your.email@gmail.com"
                            disabled={isProcessing}
                            style={{
                                width: "100%",
                                padding: "10px 12px",
                                borderRadius: 8,
                                border: "1px solid #ddd",
                                marginBottom: 12
                            }}
                        />
                    </div>

                    <div style={{ marginBottom: 16 }}>
                        <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                            App Password
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Your Gmail App Password"
                            disabled={isProcessing}
                            style={{
                                width: "100%",
                                padding: "10px 12px",
                                borderRadius: 8,
                                border: "1px solid #ddd"
                            }}
                        />
                    </div>

                    {error && (
                        <div style={{
                            background: "#fde8e8",
                            border: "1px solid #f5b5b5",
                            padding: 12,
                            borderRadius: 8,
                            color: "#a30000",
                            marginBottom: 16,
                            fontSize: 14
                        }}>
                            {error}
                        </div>
                    )}

                    {status && (
                        <div style={{
                            background: "#f0f9ff",
                            border: "1px solid #bae6fd",
                            padding: 12,
                            borderRadius: 8,
                            color: "#0369a1",
                            marginBottom: 16,
                            fontSize: 14
                        }}>
                            {status}
                        </div>
                    )}

                    <div style={{ display: "flex", gap: 12 }}>
                        <button
                            onClick={startProcessing}
                            disabled={isProcessing || !email || !password}
                            style={{
                                padding: "10px 20px",
                                borderRadius: 8,
                                border: "1px solid #111",
                                background: "#111",
                                color: "#fff",
                                cursor: isProcessing || !email || !password ? "not-allowed" : "pointer",
                                opacity: isProcessing || !email || !password ? 0.6 : 1
                            }}
                        >
                            {isProcessing ? "Processing..." : "Start Processing"}
                        </button>

                        {isProcessing && (
                            <button
                                onClick={cancelProcessing}
                                style={{
                                    padding: "10px 20px",
                                    borderRadius: 8,
                                    border: "1px solid #dc2626",
                                    background: "#fff",
                                    color: "#dc2626",
                                    cursor: "pointer"
                                }}
                            >
                                Cancel
                            </button>
                        )}
                    </div>

                    <div style={{ marginTop: 12, fontSize: 12, color: "#666" }}>
                        <strong>Note:</strong> Processing may take a few minutes depending on the number of emails.
                        The system will automatically fetch and process PDF attachments from your Gmail.
                    </div>
                </div>
            )}
        </div>
    );
} 