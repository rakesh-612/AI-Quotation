"use client";

import { authenticate, verifyOTP } from "@/app/slices/LoginSlice/LoginSlice";
import { setSession } from "@/app/shared/auth";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "react-hot-toast";

const LoginForm = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const [step, setStep] = useState("email"); // "email" | "otp"
  const [userForm, setUserForm] = useState({ userEmail: "" });
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [emailError, setEmailError] = useState("");
  const [loading, setLoading] = useState(false);

  const otpRefs = useRef([]);

  // ── Validation ──────────────────────────────────────────────
  const validateEmailFormat = (email) => {
    if (!email) return false;
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return false;
    const parts = trimmed.split("@");
    if (parts.length !== 2) return false;
    const domain = parts[1];
    const domainPattern =
      /^([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,6}$/;
    if (!domainPattern.test(domain)) return false;
    const tld = domain.split(".").at(-1);
    return /^[a-zA-Z]{2,6}$/.test(tld);
  };

  // ── Email step handlers ──────────────────────────────────────
  const onHandleUserDetails = (eve) => {
    const { name, value } = eve.target;
    setUserForm((prev) => ({ ...prev, [name]: value }));
    if (emailError) setEmailError("");
  };

  const handleSendOtp = (eve) => {
    eve.preventDefault();
    const email = userForm.userEmail.trim();
    if (!validateEmailFormat(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }
    setEmailError("");
    setLoading(true);

    dispatch(
      authenticate({
        param: { email },                          // saga: NetworkManager.login({ email })
        onLoginAuthSuccess: (response) => {
          console.log("Login Auth Success:", response);
          setLoading(false);
          setStep("otp");
        },
        onLoginAuthFailure: () => {
          setLoading(false);
          toast.error("Failed to send OTP. Please try again.");
        },
        onLoginAuthError: () => setLoading(false),
      })
    );
  };

  // ── OTP step handlers ────────────────────────────────────────
  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const updated = [...otp];
    updated[index] = digit;
    setOtp(updated);
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    const updated = [...otp];
    pasted.split("").forEach((char, i) => (updated[i] = char));
    setOtp(updated);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleVerify = (eve) => {
    eve.preventDefault();
    const code = otp.join("");
    if (code.length < 6) return;
    setLoading(true);

    dispatch(
      verifyOTP({
        param: {
          email: userForm.userEmail.trim(),
          otp: code,
        },
        onVerifyOTPSuccess: (response) => {
          setLoading(false);

          // FIX (M-6): persist BOTH the access token and the new refresh
          // token (and the email) through the shared session helper, so the
          // 401 interceptor can silently refresh instead of forcing re-login
          // when the short-lived access token expires.
          setSession({
            token: response?.token,
            refreshToken: response?.refresh_token,
            email: userForm.userEmail.trim(),
          });

          toast.success(response?.message || "OTP verified successfully");

          setTimeout(() => {
            router.push("/dashboard");
          }, 1500);
        },
        onVerifyOTPFailure: (data) => {
          setLoading(false);
          // Surface the backend's uniform "Invalid or expired code" (H-5)
          // or the 429 attempt-cap message, instead of a generic string.
          toast.error(data?.detail || "Invalid OTP. Please try again.");
        },
        onVerifyOTPError: () => {
          setLoading(false);
          toast.error("Something went wrong. Please try again.");
        },
      })
    );
  };

  const handleBackToEmail = () => {
    setUserForm({
      userEmail: ""
    });
    setStep("email");
  };

  // ── Shared header ────────────────────────────────────────────
  const Header = () => (
    <div className="text-center mb-8">
      <h1 className="text-4xl font-semibold text-slate-800">Welcome Back</h1>
      <p className="text-slate-400 mt-2 text-sm">Login with Email OTP</p>
    </div>
  );

  // ── Render ───────────────────────────────────────────────────
  return (
    <div className="app-card-float w-full max-w-md">
      <Header />

      {step === "email" ? (
        <>
          <div className="mb-5">
            <label className="block mb-2 text-sm text-slate-500">
              Email Address
            </label>
            <input
              type="email"
              placeholder="Enter your email"
              name="userEmail"
              value={userForm.userEmail}
              onChange={onHandleUserDetails}
              className="app-input bg-slate-50 border-slate-200 placeholder:text-slate-300"
            />
            {emailError && (
              <p className="mt-1 text-sm text-red-500">{emailError}</p>
            )}
          </div>

          <button
            className="app-btn-muted"
            onClick={handleSendOtp}
            disabled={!userForm.userEmail.trim() || loading}
          >
            {loading ? "Sending..." : "Send OTP"}
          </button>
        </>
      ) : (
        <>
          {/* OTP boxes */}
          <div className="flex justify-between gap-3 mb-6" onPaste={handleOtpPaste}>
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (otpRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(index, e)}
                className="
                  w-12 h-14 text-center text-xl font-semibold
                  rounded-2xl border-2 border-blue-200
                  bg-blue-50/60 text-slate-700
                  outline-none transition
                  focus:border-blue-400 focus:ring-4 focus:ring-blue-100
                "
              />
            ))}
          </div>

          {/* Info text */}
          <p className="text-center text-sm text-slate-400 mb-6 leading-relaxed">
            A 6-digit One-Time Password (OTP) has been sent to your
            email. Please enter it below.
          </p>

          <button
            className="app-btn-muted tracking-widest uppercase text-sm"
            onClick={handleVerify}
            disabled={otp.join("").length < 6 || loading}
          >
            {loading ? "Verifying..." : "Verify & Log In"}
          </button>

          <div onClick={handleBackToEmail} className="mt-5 flex items-center justify-center underline cursor-pointer">Back to email</div>
        </>
      )}
    </div>
  );
};

export default LoginForm;