import React from "react";
import { Text, type TextStyle } from "react-native";
import { TYPOGRAPHY_VARIANTS } from "../../../constants/theme";
import { TYPOGRAPHY_CONFIG, type TypographyProps } from "./Typography.types";

/** Does the caller's className set the font family itself? */
const SETS_FONT = /(?:^|\s)font-/;

export const Typography = React.forwardRef<Text, TypographyProps>(
  (
    {
      variation = "body",
      intent = "default",
      children,
      className = "",
      style,
      numberOfLines,
      ...rest
    },
    ref,
  ) => {
    const config = TYPOGRAPHY_CONFIG[variation];
    const intentClass = TYPOGRAPHY_VARIANTS[intent];

    // NativeWind ranks the inline `style` prop ABOVE every className rule
    // (react-native-css-interop sets inlineSpecificity[Inline] = 1, className
    // rules 0, and specificityCompare sorts inline last). So anything we put in
    // `textStyle` silently overrides the caller's utilities.
    //
    // Weight is the one authors routinely set that way — ~137 call sites pass
    // `font-sans-bold` / `-semibold` next to a variation — so when the class
    // list sets a font, hand fontFamily back to it instead of forcing the
    // variation's default. Everything else (size, line height, letter spacing)
    // stays owned by the variation.
    const { fontFamily, ...withoutFont } = config;
    const textStyle = (
      SETS_FONT.test(className) ? withoutFont : config
    ) as TextStyle;

    // Merge intent variant with custom className
    const mergedClassName = `${intentClass} ${className}`.trim();

    return (
      <Text
        ref={ref}
        numberOfLines={numberOfLines}
        className={mergedClassName}
        style={[textStyle, style]}
        {...rest}
      >
        {children}
      </Text>
    );
  },
);

Typography.displayName = "Typography";

export default Typography;
