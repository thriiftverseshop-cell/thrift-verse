import { SuccessMark } from "@/components/_atomic/atoms";
import { CopyChip, FormSection, NoticeCard, PhotoStrip, PriceRangeFields, SelectableChip } from "@/components/_atomic/molecules";
import { GuestGate } from "@/components/guest/GuestGate";
import { SettingsPage } from "@/components/settings-screens/SettingsPage";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/TextareaInput";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useBuyerRequestForm } from "@/hooks/useBuyerRequestForm";
import {
  MAX_REQUEST_PHOTOS,
  REQUEST_BUDGET_PRESETS,
  REQUEST_DESCRIPTION_MAX,
  REQUEST_TITLE_MAX,
  REQUEST_URGENCIES,
  requestDateLabel,
  requestFormHref,
  requestManageUrl,
  type RequestField,
} from "@/lib/buyer-requests";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useMemo, useRef } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from "react-native";
import type { BuyerRequestFormProps } from "./BuyerRequestForm.types";

/** Where each error scrolls to: the block the field sits in. */
const BLOCKS = ["title", "category", "description", "budget", "urgency", "contact", "consent"] as const;
type Block = (typeof BLOCKS)[number];
const BLOCK_FOR: Record<RequestField, Block> = {
  title: "title",
  category: "category",
  description: "description",
  budget: "budget",
  urgency: "urgency",
  name: "contact",
  phone: "contact",
  email: "contact",
  consent: "consent",
};

const npr = (amount: number) => `NPR ${amount.toLocaleString("en-IN")}`;

/**
 * "Make a request": the website's request form, in the app. Tell us what you
 * want, your budget and how soon; we pass it to sellers and message you on
 * WhatsApp. After posting the form gives way to the website's thank-you: the
 * reference, the manage link (extend or close the post on the website), the
 * board, and back to shopping. There's no list of your requests in the app.
 */
export function BuyerRequestForm({ query = "", category = "", source = null }: BuyerRequestFormProps) {
  const router = useRouter();
  const { isGuest } = useAuth();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const insets = useSafeAreaInsets();
  const blockY = useRef<Partial<Record<Block, number>>>({});

  const scrollTo = (field: RequestField | null) => {
    const y = field ? (blockY.current[BLOCK_FOR[field]] ?? 0) : 0;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
  };
  // One onLayout per block, made once: each remembers where its block starts.
  const measure = useMemo(() => {
    const handlers = {} as Record<Block, (event: LayoutChangeEvent) => void>;
    for (const block of BLOCKS) {
      handlers[block] = (event) => {
        blockY.current[block] = event.nativeEvent.layout.y;
      };
    }
    return handlers;
  }, []);
  const form = useBuyerRequestForm({ query, category, source, onError: scrollTo });
  const { values, set, errors } = form;

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to make a request"
        description="Tell us what you can't find. Sellers offer theirs and we message you on WhatsApp."
        icon="search"
        onBack={() => router.back()}
        returnTo={requestFormHref({ source: source ?? "app_explore", query, category })}
      />
    );
  }


  if (form.posted) {
    const until = requestDateLabel(form.posted.expiresAt);
    const manageUrl = form.posted.manageToken ? requestManageUrl(form.posted.manageToken) : null;
    return (
      <SettingsPage title="Make a request">
        <View style={styles.thanks}>
          <SuccessMark size={72} />
          {/* h1 = 24 · body-sm = 15/21 */}
          <Typography variation="h1" style={styles.thanksTitle} accessibilityRole="header">
            Posted
          </Typography>
        </View>
        <CopyChip label="Your reference" value={form.posted.publicCode} />
        {until ? (
          // caption = 12/16
          <Typography variation="caption" style={styles.until}>
            {`Stays open until ${until}.`}
          </Typography>
        ) : null}
        {/* The website's thank-you, word for word. */}
        <Typography variation="body-sm" style={styles.thanksBody}>
          {(form.posted.onBoard
            ? "Your post is live now, where sellers can see it. "
            : "It's in. It'll go live once we've had a quick look. ") +
            "We'll message you on WhatsApp as soon as we find a seller with a match." +
            (manageUrl ? " Keep this link to extend or close your post any time." : "")}
        </Typography>
        {manageUrl ? <CopyChip label="Your link" value={manageUrl} /> : null}
        <View style={styles.thanksActions}>
          <Button
            label={form.posted.onBoard ? "See it on the board" : "See what others are looking for"}
            size="hero"
            fullWidth
            noShadow
            onPress={() => router.replace("/buyer-requests" as never)}
          />
          <Button label="Back to shopping" variant="secondary" size="large" fullWidth noShadow onPress={() => router.back()} />
        </View>
      </SettingsPage>
    );
  }

  const maxBudget = Number(values.budgetMax);
  const urgencyHint = REQUEST_URGENCIES.find((u) => u.value === values.urgency)?.hint;

  return (
    <SettingsPage
      title="Make a request"
      scrollRef={scrollRef}
    >
      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        Tell us what you want. We&apos;ll find a seller and reach out on WhatsApp.
      </Typography>

      {form.submitError ? <NoticeCard tone="error" title="Couldn't post your request" lines={[form.submitError]} /> : null}

      <View onLayout={measure.title}>
        <Input
          label="What are you looking for?"
          placeholder="e.g. Black Dr. Martens boots"
          value={values.title}
          onChangeText={(text) => set("title", text)}
          maxLength={REQUEST_TITLE_MAX}
          errorMessage={errors.title}
          returnKeyType="next"
        />
      </View>

      <View onLayout={measure.category}>
        <FormSection label="Category">
          <View style={styles.chips} accessibilityRole="radiogroup">
            {form.categories.map((name) => (
              <SelectableChip
                key={name}
                label={name}
                size="sm"
                selected={values.category === name}
                onPress={() => set("category", name)}
              />
            ))}
          </View>
          {errors.category ? <FieldError message={errors.category} /> : null}
        </FormSection>
      </View>

      <View onLayout={measure.description}>
        <Textarea
          label="Details"
          placeholder="Colour, style, condition, anything that helps a seller find it."
          value={values.description}
          onChangeText={(text) => set("description", text)}
          maxLength={REQUEST_DESCRIPTION_MAX}
          numberOfLines={4}
          errorMessage={errors.description}
        />
      </View>

      <FormSection label="Reference photos (optional)" hint={`Up to ${MAX_REQUEST_PHOTOS} photos, 5MB each.`}>
        <PhotoStrip
          uris={form.photos}
          max={MAX_REQUEST_PHOTOS}
          onAdd={form.addPhotos}
          onRemove={form.removePhoto}
          disabled={form.submitting}
        />
      </FormSection>

      <View onLayout={measure.budget}>
        <FormSection label="Your budget (NPR)">
          {/* Open to offers sends no budget, like the website's greyed-out boxes. */}
          <View style={[styles.budget, values.openToOffers && styles.dimmed]} pointerEvents={values.openToOffers ? "none" : "auto"}>
            <View style={styles.chips}>
              {REQUEST_BUDGET_PRESETS.map((preset) => (
                <SelectableChip
                  key={preset.label}
                  label={preset.label}
                  size="sm"
                  role="radio"
                  selected={
                    !values.openToOffers &&
                    values.budgetMin === String(preset.min) &&
                    values.budgetMax === String(preset.max)
                  }
                  onPress={() => form.setBudget(preset.min, preset.max)}
                />
              ))}
            </View>
            <PriceRangeFields
              min={values.budgetMin ? Number(values.budgetMin) : null}
              max={values.budgetMax ? Number(values.budgetMax) : null}
              onChange={({ min, max }) => form.setBudget(min, max)}
              minPlaceholder=""
              maxPlaceholder=""
            />
            {!values.openToOffers && maxBudget > 0 ? (
              <Typography variation="caption" style={styles.hint}>
                {`Up to ${npr(maxBudget)}`}
              </Typography>
            ) : null}
          </View>
          <Checkbox
            checked={values.openToOffers}
            onPress={(checked) => set("openToOffers", checked)}
            label="I'm open to offers"
          />
          {errors.budget ? <FieldError message={errors.budget} /> : null}
        </FormSection>
      </View>

      <View onLayout={measure.urgency}>
        <FormSection label="How soon do you need it?">
          <View style={styles.chips} accessibilityRole="radiogroup">
            {REQUEST_URGENCIES.map((urgency) => (
              <SelectableChip
                key={urgency.value}
                label={urgency.label}
                size="sm"
                selected={values.urgency === urgency.value}
                onPress={() => set("urgency", urgency.value)}
                accessibilityLabel={`${urgency.label}, ${urgency.hint}`}
              />
            ))}
          </View>
          {urgencyHint ? (
            <Typography variation="caption" style={styles.hint}>
              {urgencyHint}
            </Typography>
          ) : null}
          {errors.urgency ? <FieldError message={errors.urgency} /> : null}
        </FormSection>
      </View>

      <View onLayout={measure.contact}>
        <FormSection label="How can we reach you?">
          <Input
            label="Your name"
            placeholder="Your name"
            value={values.name}
            onChangeText={(text) => set("name", text)}
            autoComplete="name"
            maxLength={100}
            errorMessage={errors.name}
          />
          <Input
            label="WhatsApp number"
            placeholder="98XXXXXXXX"
            value={values.phone}
            onChangeText={(text) => set("phone", text)}
            keyboardType="phone-pad"
            autoComplete="tel"
            errorMessage={errors.phone}
          />
          <Input
            label="Email (optional)"
            placeholder="you@example.com"
            value={values.email}
            onChangeText={(text) => set("email", text)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            errorMessage={errors.email}
          />
          <Input
            label="City (optional)"
            placeholder="e.g. Kathmandu"
            value={values.city}
            onChangeText={(text) => set("city", text)}
            maxLength={80}
          />
        </FormSection>
      </View>

      <View onLayout={measure.consent} style={styles.consent}>
        <Checkbox
          checked={values.consent}
          onPress={(checked) => set("consent", checked)}
          errorMessage={errors.consent}
          label={
            <Typography variation="body-sm" style={styles.consentText}>
              I accept Thriftverse{" "}
              <Typography
                variation="body-sm"
                style={styles.link}
                onPress={() => router.push("/policies/terms" as never)}
                accessibilityRole="link"
              >
                terms and conditions
              </Typography>
              .
            </Typography>
          }
        />
      </View>

      {/* The last thing in the form: fill it in, scroll down, post. */}
      <View style={[styles.submit, { paddingBottom: insets.bottom }]}>
        <Button
          label={form.submitting ? "Posting…" : "Post my request"}
          size="hero"
          fullWidth
          isLoading={form.submitting}
          onPress={form.submit}
        />
      </View>
    </SettingsPage>
  );
}

function FieldError({ message }: { message: string }) {
  // caption = 12/16, the same red line Input shows under a field.
  return (
    <Typography variation="caption" style={styles.error} accessibilityLiveRegion="polite">
      {message}
    </Typography>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
  submit: { marginTop: spacing.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  budget: { gap: 12 },
  dimmed: { opacity: 0.4 },
  hint: { color: colors.inkSoft },
  error: { color: colors.error },
  consent: { paddingTop: spacing.xs, paddingBottom: spacing.sm },
  consentText: { color: colors.ink },
  link: { fontFamily: fonts.bold, color: colors.caramel, textDecorationLine: "underline" },
  thanks: { alignItems: "center", gap: 6, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  thanksTitle: { marginTop: spacing.md, color: colors.ink, textAlign: "center" },
  thanksBody: { color: colors.ink, paddingHorizontal: 4, paddingTop: spacing.sm },
  until: { color: colors.inkFaint, textAlign: "center" },
  thanksActions: { gap: 10, marginTop: spacing.sm },
});
