import React from "react";
import { Text, type TextInstance, type TextStyle } from "react-native";
import { TYPOGRAPHY_VARIANTS } from "../../../constants/theme";
import { TYPOGRAPHY_CONFIG, type TypographyProps } from "./Typography.types";

/** Does the caller's className set the font family itself? */
const SETS_FONT = /(?:^|\s)font-/;

/**
 * Does the caller's className set a text COLOR?
 *
 * `text-` is overloaded in Tailwind — size, alignment and wrapping use the same
 * prefix — so this matches `text-*` and then excludes the known non-color
 * utilities (including this design system's own size ramp).
 */
const SETS_COLOR =
  /(?:^|\s)text-(?!(?:xs|sm|base|lg|\d?xl|left|center|right|justify|start|end|ellipsis|clip|wrap|nowrap|balance|pretty|opacity-|display|h[1-5]|body|small|caption|overline|price)(?:\s|$|\/))/;

export const Typography = React.forwardRef<TextInstance, TypographyProps>(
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

    // The intent class and a caller's own `text-…` color are both className
    // rules of equal specificity, so which one wins comes down to stylesheet
    // order — i.e. it is a coin flip. Drop the intent when the caller has
    // stated a color, so `className="text-caramel"` actually renders caramel.
    // (254 call sites pass a color this way; 87 ask for something other than
    // the default ink.)
    const mergedClassName = (
      SETS_COLOR.test(className) ? className : `${intentClass} ${className}`
    ).trim();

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
