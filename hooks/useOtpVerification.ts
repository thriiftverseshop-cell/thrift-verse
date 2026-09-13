import { useEffect, useRef, useState } from "react";
import {
  NativeSyntheticEvent,
  TextInput,
  TextInputKeyPressEventData,
} from "react-native";

interface UseOtpVerificationOptions {
  length?: number;
  initialSeconds?: number;
  /** Fires only when a keystroke is accepted — callers use it to clear a stale error. */
  onChange?: () => void;
}

/**
 * Six-cell OTP entry + resend countdown — the interaction mechanics shared by
 * every "enter the code we emailed you" screen. Owns no network logic: callers
 * keep their own verify/resend handlers and call `resetOtp`/`restartTimer` once
 * those succeed.
 */
export function useOtpVerification({
  length = 6,
  initialSeconds = 60,
  onChange,
}: UseOtpVerificationOptions = {}) {
  const [otp, setOtp] = useState<string[]>(Array(length).fill(""));
  const [timer, setTimer] = useState(initialSeconds);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleOtpChange = (value: string, index: number) => {
    if (value && !/^\d+$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    onChange?.();

    if (value && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number,
  ) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const resetOtp = () => {
    setOtp(Array(length).fill(""));
    inputRefs.current[0]?.focus();
  };

  const restartTimer = () => {
    setTimer(initialSeconds);
  };

  return {
    otp,
    otpCode: otp.join(""),
    inputRefs,
    handleOtpChange,
    handleKeyPress,
    resetOtp,
    timer,
    canResend: timer <= 0,
    restartTimer,
  };
}
