"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { API_ENDPOINTS } from "@/lib/apiConfig";
import { apiClient } from "@/lib/apiClient";
import { usePwaInstall } from "@/components/PwaRegistrar";

type AuthMode = "login" | "forgot-request" | "forgot-reset";

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="24" />
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { canInstall, triggerInstall } = usePwaInstall();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [showMfa, setShowMfa] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const payloadBase64 = token.split(".")[1];
      if (!payloadBase64) return;
      const base64 = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(base64));
      if (payload?.exp && payload.exp * 1000 > Date.now() + 10_000) {
        router.replace("/admin/applications");
      } else {
        localStorage.removeItem("token");
      }
    } catch {
      // Ignore malformed token and allow manual sign in
    }
  }, [router]);

  const switchMode = (nextMode: AuthMode) => {
    setError("");
    setSuccessMessage("");
    setShowMfa(false);
    setMode(nextMode);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setIsLoading(true);

    try {
      const payload: any = { email, password };
      if (showMfa) {
        payload.mfaCode = parseInt(mfaCode, 10);
      }

      const res = await apiClient.post(API_ENDPOINTS.auth.login, payload);
      
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        if (data?.mfaRequired) {
          setShowMfa(true);
          throw new Error("MFA Code is required for this account.");
        }
        throw new Error(data?.message || data?.error || "Invalid email or password");
      }

      // Save the JWT token and user info
      localStorage.setItem("token", data.token);
      localStorage.setItem("email", data.email || "");
      localStorage.setItem("firstName", data.firstName || "");
      localStorage.setItem("lastName", data.lastName || "");
      const fullName = ((data.firstName || "") + (data.lastName ? " " + data.lastName : "")).trim();
      localStorage.setItem("userName", fullName || data.email || "Admin User");

      const role = (data.accessProfiles && data.accessProfiles.length > 0)
        ? data.accessProfiles[0]
        : (data.authorities && data.authorities.includes("users:manage") ? "SUPERADMIN" : "User");
      localStorage.setItem("userRole", role);
      localStorage.setItem("authorities", JSON.stringify(data.authorities));

      // Redirect to the dashboard
      router.push("/admin/applications");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const requestResetCode = async () => {
    setError("");
    setSuccessMessage("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.auth.forgotPasswordRequest, {
        email: trimmedEmail,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to send reset code");
      }
      setSuccessMessage(
        data?.message || `A 6-digit reset code has been sent to ${trimmedEmail}.`
      );
      setMode("forgot-reset");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestResetCode();
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    if (resetCode.trim().length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.auth.forgotPasswordReset, {
        email: email.trim(),
        resetCode: resetCode.trim(),
        newPassword,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to reset password");
      }

      setPassword("");
      setResetCode("");
      setNewPassword("");
      setConfirmPassword("");
      setMode("login");
      setSuccessMessage(
        data?.message || "Password reset successfully! You can now sign in."
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const subtitle =
    mode === "login"
      ? "Sign in to continue"
      : mode === "forgot-request"
      ? "Reset your password"
      : "Enter verification code & new password";

  return (
    <div
      suppressHydrationWarning
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "100vh",
        width: "100vw",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Ambient Glassmorphic Background Orbs */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          overflow: "hidden",
          zIndex: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "12%",
            left: "22%",
            width: "500px",
            height: "500px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(228, 82, 27, 0.24) 0%, transparent 70%)",
            filter: "blur(80px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "12%",
            right: "20%",
            width: "600px",
            height: "600px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(99, 102, 241, 0.18) 0%, transparent 70%)",
            filter: "blur(90px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "400px",
            height: "400px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255, 145, 77, 0.12) 0%, transparent 70%)",
            filter: "blur(70px)",
          }}
        />
      </div>

      <div className="loginScreen" suppressHydrationWarning>
      <div className="logoContainer" suppressHydrationWarning>
        <Image 
          src="/Image_v1/Primary-Logo.png" 
          alt="KodeToMates Logo" 
          className="logoImage"
          width={64}
          height={64}
          priority
          style={{ width: "auto", height: "64px", objectFit: "contain" }}
        />
        <h1>Admin Portal</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginTop: "10px" }}>
          {subtitle}
        </p>
      </div>

      {error && (
        <div style={{ backgroundColor: "rgba(255, 0, 0, 0.1)", color: "#ff4444", padding: "10px", borderRadius: "5px", marginBottom: "15px", fontSize: "0.9rem" }}>
          {error}
        </div>
      )}

      {successMessage && (
        <div style={{ backgroundColor: "rgba(34, 197, 94, 0.12)", color: "#4ade80", border: "1px solid rgba(34, 197, 94, 0.28)", padding: "10px", borderRadius: "5px", marginBottom: "15px", fontSize: "0.9rem" }}>
          {successMessage}
        </div>
      )}

      {mode === "login" && (
      <form onSubmit={handleLogin} autoComplete="off">

        {!showMfa ? (
          <>
            <div className="formGroup" suppressHydrationWarning>
              <label>Email Address</label>
              <input 
                type="email" 
                name="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                placeholder="Enter your email"
                required 
              />
            </div>
            <div className="formGroup" suppressHydrationWarning>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <label style={{ marginBottom: 0 }}>Password</label>
                <button
                  type="button"
                  onClick={() => switchMode("forgot-request")}
                  disabled={isLoading}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "#FF7A30",
                    fontSize: "0.82rem",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div
                suppressHydrationWarning
                style={{ position: "relative", display: "flex", alignItems: "center" }}
              >
                <input 
                  type={showPassword ? "text" : "password"} 
                  name="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  placeholder="Enter your password"
                  style={{ paddingRight: "44px" }}
                  required 
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                  style={{
                    position: "absolute",
                    right: "12px",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "4px",
                    borderRadius: "4px",
                    transition: "color 0.2s"
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-main)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="formGroup">
            <label>Authenticator Code (6-digit)</label>
            <input 
              type="text" 
              maxLength={6}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              disabled={isLoading}
              required 
              autoFocus
              placeholder="123456"
              style={{ letterSpacing: "5px", textAlign: "center", fontSize: "1.2rem" }}
            />
          </div>
        )}

        <button type="submit" className="btn" disabled={isLoading}>
          {isLoading ? "Signing in..." : (showMfa ? "Verify Code" : "Sign In")}
        </button>
      </form>
      )}

      {mode === "forgot-request" && (
        <form onSubmit={handleForgotRequest} autoComplete="off">
          <div className="formGroup" suppressHydrationWarning>
            <label>Email Address</label>
            <input
              type="email"
              name="resetEmail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              placeholder="Enter your account email"
              autoFocus
              required
            />
          </div>
          <button type="submit" className="btn" disabled={isLoading}>
            {isLoading ? "Sending Reset Code..." : "Send Reset Code"}
          </button>
          <div style={{ textAlign: "center", marginTop: "14px" }}>
            <button
              type="button"
              onClick={() => switchMode("login")}
              disabled={isLoading}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              Back to Sign In
            </button>
          </div>
        </form>
      )}

      {mode === "forgot-reset" && (
        <form onSubmit={handleForgotReset} autoComplete="off">
          <div className="formGroup" suppressHydrationWarning>
            <label>6-Digit Verification Code</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={resetCode}
              onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={isLoading}
              placeholder="000000"
              autoFocus
              required
              style={{ letterSpacing: "6px", textAlign: "center", fontSize: "1.2rem", fontFamily: "monospace" }}
            />
          </div>

          <div className="formGroup" suppressHydrationWarning>
            <label>New Password</label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isLoading}
                placeholder="At least 6 characters"
                style={{ paddingRight: "44px" }}
                required
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                aria-label={showNewPassword ? "Hide password" : "Show password"}
                tabIndex={-1}
                style={{
                  position: "absolute",
                  right: "12px",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  padding: "4px",
                }}
              >
                <EyeIcon visible={showNewPassword} />
              </button>
            </div>
          </div>

          <div className="formGroup" suppressHydrationWarning>
            <label>Confirm New Password</label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                placeholder="Re-enter new password"
                style={{ paddingRight: "44px" }}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                tabIndex={-1}
                style={{
                  position: "absolute",
                  right: "12px",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  display: "flex",
                  alignItems: "center",
                  padding: "4px",
                }}
              >
                <EyeIcon visible={showConfirmPassword} />
              </button>
            </div>
          </div>

          <button type="submit" className="btn" disabled={isLoading || resetCode.length !== 6}>
            {isLoading ? "Resetting Password..." : "Verify Code & Reset Password"}
          </button>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px" }}>
            <button
              type="button"
              onClick={requestResetCode}
              disabled={isLoading}
              style={{
                background: "none",
                border: "none",
                color: "#FF7A30",
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              Resend code
            </button>
            <button
              type="button"
              onClick={() => switchMode("login")}
              disabled={isLoading}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                fontSize: "0.85rem",
                cursor: "pointer",
              }}
            >
              Back to Sign In
            </button>
          </div>
        </form>
      )}
      {canInstall && (
        <div style={{ marginTop: "18px", paddingTop: "14px", borderTop: "1px solid var(--border-color)", textAlign: "center" }}>
          <button
            type="button"
            onClick={triggerInstall}
            style={{
              background: "rgba(228, 82, 27, 0.12)",
              border: "1px solid rgba(228, 82, 27, 0.3)",
              color: "#FF7A30",
              borderRadius: "999px",
              padding: "8px 16px",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <i className="fa-solid fa-download"></i>
            Install Admin Portal App
          </button>
        </div>
      )}
    </div>
    </div>
  );
}
