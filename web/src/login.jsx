import { useState } from "react";
import { db } from "./firebase";
import { doc, getDoc } from "firebase/firestore";
import bcrypt from "bcryptjs";

export default function Login({ onSignedIn, onSwitchToSignUp }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    async function submit(e) {
        e.preventDefault();
        setErr("");
        setLoading(true);

        if (!username || !password) {
            setErr("Please fill in all fields");
            setLoading(false);
            return;
        }

        try {
            const ref = doc(db, "users", username);
            const snap = await getDoc(ref);

            if (!snap.exists()) {
                setErr("User not found. Please check your username or sign up.");
                setLoading(false);
                return;
            }

            const userData = snap.data();
            const isValidPassword = await bcrypt.compare(password, userData.hashedPassword);

            if (!isValidPassword) {
                setErr("Invalid password. Please try again.");
                setLoading(false);
                return;
            }

            onSignedIn({ username: userData.username });
        } catch (e) {
            console.error("Error logging in:", e);
            setErr("Failed to log in. Please try again later.");
            setLoading(false);
        }
    }

    return (
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f7f7f7", padding: 24 }}>
            <form onSubmit={submit} style={{ width: 420, background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: 24, boxShadow: "0 6px 24px rgba(0,0,0,0.06)" }}>
                <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Login</h1>
                <p style={{ color: "#555", marginBottom: 16 }}>
                    Enter your credentials to access your receipts.
                </p>

                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }} htmlFor="Username">Username</label>
                <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Your username"
                    autoComplete="username"
                    required
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", marginBottom: 12 }}
                />

                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }} htmlFor="Password">Password</label>
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    required
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd" }}
                />

                {err && <div style={{ marginTop: 8, color: "#b00020", fontSize: 13 }}>{err}</div>}

                <button
                    type="submit"
                    disabled={!username || !password || loading}
                    style={{
                        marginTop: 16,
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: "1px solid #111",
                        background: "#111",
                        color: "#fff",
                        fontWeight: 600,
                        opacity: (!username || !password || loading) ? 0.6 : 1,
                        cursor: (!username || !password || loading) ? "not-allowed" : "pointer"
                    }}
                >
                    {loading ? "Logging in..." : "Login"}
                </button>

                <div style={{ marginTop: 16, textAlign: "center" }}>
                    <button
                        type="button"
                        onClick={onSwitchToSignUp}
                        style={{
                            background: "none",
                            border: "none",
                            color: "#0066cc",
                            cursor: "pointer",
                            textDecoration: "underline",
                            fontSize: 14
                        }}
                    >
                        Don't have an account? Sign up
                    </button>
                </div>
            </form>
        </div>
    );
} 