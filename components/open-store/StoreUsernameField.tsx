import { CheckIcon } from "@/components/icons";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography/Typography";
import { alpha, colors } from "@/constants/tokens";
import { checkUsernameExists } from "@/lib/database-helpers";
import { storeHostFor } from "@/lib/open-store";
import { DNS_LABEL_REGEX, RESERVED_USERNAMES } from "@/lib/validations/signup-step4";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import {
  Controller,
  FieldPath,
  FieldValues,
  UseControllerProps,
} from "react-hook-form";

export type UsernameStatus =
  | "idle"
  | "checking"
  | "available"
  | "taken"
  | "invalid";

const DEBOUNCE_MS = 450;
const CHECK_SIZE = 26;

interface StoreUsernameFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends UseControllerProps<TFieldValues, TName> {
  label?: string;
  placeholder?: string;
  /** Lets the parent block Continue until the name is confirmed free. */
  onStatusChange?: (status: UsernameStatus) => void;
  /** The user's current username, if any — theirs is not "taken". */
  currentUsername?: string | null;
}

/**
 * Store username, checked against the database as the user types.
 *
 * The username becomes a real subdomain, so it is the one field in the flow
 * that can fail for a reason the user cannot see coming. Finding out at submit
 * — or worse, three screens later — means retyping a name they had already
 * committed to, so the check runs live and the field says plainly whether the
 * link is theirs.
 *
 * The lookup is debounced: it fires per keystroke otherwise, and a half-typed
 * name is always "available", which flickers green on the way to a real answer.
 */
export function StoreUsernameField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  control,
  name,
  rules,
  label = "Store username",
  placeholder = "rimathrift",
  onStatusChange,
  currentUsername,
}: StoreUsernameFieldProps<TFieldValues, TName>) {
  const [status, setStatus] = useState<UsernameStatus>("idle");
  // Every lookup is stamped; only the newest may write a result. Without this a
  // slow early request lands after a fast later one and reports the previous
  // name's verdict against the text now on screen.
  const requestRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  const runCheck = (raw: string) => {
    const value = raw.trim().toLowerCase();
    const ticket = ++requestRef.current;

    if (!value) {
      setStatus("idle");
      return;
    }
    // Client-side rules first — no point asking the server about a name the
    // schema will reject anyway.
    if (
      value.length < 3 ||
      !DNS_LABEL_REGEX.test(value) ||
      RESERVED_USERNAMES.has(value)
    ) {
      setStatus("invalid");
      return;
    }
    if (currentUsername && value === currentUsername.toLowerCase()) {
      setStatus("available");
      return;
    }

    setStatus("checking");
    checkUsernameExists(value)
      .then((exists) => {
        if (ticket !== requestRef.current) return;
        setStatus(exists ? "taken" : "available");
      })
      .catch(() => {
        if (ticket !== requestRef.current) return;
        // Network failure is not a verdict — fall back to submit-time checking
        // rather than blocking a name that may well be free.
        setStatus("idle");
      });
  };

  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => {
        const text = (value ?? "") as string;

        const handleChange = (next: string) => {
          onChange(next);
          if (timerRef.current) clearTimeout(timerRef.current);
          setStatus(next.trim() ? "checking" : "idle");
          timerRef.current = setTimeout(() => runCheck(next), DEBOUNCE_MS);
        };

        // The live verdict, phrased for display. The schema's own message wins
        // when the form has an opinion (a bad character, a reserved word).
        const liveError =
          status === "taken"
            ? "That username is taken — try another"
            : undefined;
        const message = error?.message ?? liveError;

        return (
          <View>
            <Input
              label={label}
              placeholder={placeholder}
              value={text}
              onChangeText={handleChange}
              onBlur={onBlur}
              // Input drives its red border + message off `errorMessage`; the
              // green "available" border has no variant behind it, so it comes
              // through containerStyle, which is merged over the computed
              // border colour.
              errorMessage={message}
              containerStyle={
                !message && status === "available"
                  ? { borderColor: colors.success }
                  : undefined
              }
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={63}
              rightIcon={
                status === "checking" ? (
                  <ActivityIndicator size="small" color={colors.inkFaint} />
                ) : status === "available" && !message ? (
                  <View
                    className="items-center justify-center"
                    style={{
                      width: CHECK_SIZE,
                      height: CHECK_SIZE,
                      borderRadius: CHECK_SIZE / 2,
                      backgroundColor: alpha(colors.success, 0.14),
                    }}
                  >
                    <CheckIcon width={14} height={14} color={colors.success} />
                  </View>
                ) : undefined
              }
            />

            {!message && status === "available" ? (
              <Typography
                variation="body-sm"
                className="mt-2 font-sans-semibold"
                style={{ color: colors.success }}
              >
                {storeHostFor(text.trim().toLowerCase())} is available
              </Typography>
            ) : null}
          </View>
        );
      }}
    />
  );
}

export default StoreUsernameField;
