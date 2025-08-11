import { useState } from "react";
import { db } from "./firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import brcypt from "bcryptjs";

export default function SignUp({ onSignedIn, onSwitchToLogin }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [touched, setTouched] = useState(false);
    const [err, setErr] = useState("");

    const minLength = 16;
    const passOk = password.length >= minLength;

    async function submit(e){
        e.preventDefault();
        setTouched(true);
        setErr("");
        if (passOk) {
            try{
                const ref = doc(db, "users", username);
                const snap = await getDoc(ref);
                if (snap.exists()){
                    setErr("User already exists. Please choose a different username.");
                    return;
                }
                const hashedPassword = await brcypt.hash(password, 12);
                await setDoc(
                    ref,
                    {
                        username,
                        hashedPassword,
                        createdAt: serverTimestamp(),
                    }
                );
                onSignedIn({username})
            } catch(e){
                console.error("Error signing up:", e);
                setErr("Failed to sign up. Please try again later.");
                return;
            }
        } else {
            console.error("Password must be at least 16 characters long.");
        }
    }

    return (
        <div style={{minHeight: "100vh", display: "grid", placeItems: "center", background: "#f7f7f7", padding: 24 }}>
            <form onSubmit={submit} style={{width: 420, background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: 24, boxShadow: "0 6px 24px rgba(0,0,0,0.06)"}}>
                <h1 style={{fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Sign Up</h1>
                <p style={{color: "#555", marginBottom: 16}}>
                    Enter your Gmail's Email ID and <strong>App Password</strong> you generated in your Google Account settings and not your personal gmail password.
                </p>
                <label style={{display: "block", fontSize: 13, marginBottom: 6}} htmlFor="Username">User Name</label>
                <input 
                    type="text"
                    value={username}
                    onChange={(e)=>setUsername(e.target.value)}
                    placeholder="Your Gmail Username"
                    autoComplete="username"
                    required
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd", marginBottom: 12 }} 
                />
                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }} htmlFor="Password">Password</label>
                <input 
                    type="password" 
                    value={password}
                    onChange={(e)=>setPassword(e.target.value)}
                    placeholder="Your App Password and not Personal Password"
                    minLength={minLength}
                    required
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #ddd" }}
                />
                {touched && !passOk && (
                    <div style={{ marginTop: 8, color: "#b00020", fontSize: 13 }}>
                        Password must be at least {minLength} characters long.
                    </div>
                )}
                {err && <div style={{ marginTop: 8, color: "#b00020", fontSize: 13 }}>{err}</div>}

                <button type="submit" disabled= {!username || !passOk}
                    style={{ marginTop: 16, width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #111", background: "#111", color: "#fff", fontWeight: 600 }}>
                        Continue
                </button>

                <div style={{ marginTop: 16, textAlign: "center" }}>
                    <button type="button" onClick={onSwitchToLogin} style={{ background: "none", border: "none", color: "#0066cc", cursor: "pointer", textDecoration: "underline" }}>
                        Already have an account? Log in
                    </button>
                </div>

                <p style={{ fontSize: 12, color: "#777", marginTop: 12 }}>
                    <strong>Note:</strong> This is a demo app. Your credentials are not stored anywhere and are only used to fetch your emails.
                </p>
            </form>
        </div>
    );
}