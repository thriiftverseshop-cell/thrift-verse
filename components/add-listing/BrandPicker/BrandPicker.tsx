import { LineIcon } from "@/components/_atomic/atoms";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { SearchInput } from "@/components/ui/SearchInput";
import { SelectTrigger } from "@/components/ui/Select";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import { getBrandOptions, searchBrands, suggestBrand } from "@/lib/brand-api";
import { cleanName, mergeBrandResults, UNBRANDED_LABEL } from "@/lib/brands";
import type { Brand } from "@/lib/types/database";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { SuggestNameForm } from "../SuggestNameForm";
import type { BrandPickerProps } from "./BrandPicker.types";

/** Wait this long after the last keystroke before searching every brand. */
export const SEARCH_DELAY_MS = 250;

const PENDING_NOTE = "Buyers see this brand on your listing now. It joins the brand list once our team checks it.";

interface OptionRowProps {
  label: string;
  description?: string;
  icon?: "tag" | "plus";
  selected?: boolean;
  onPress: () => void;
}

function OptionRow({ label, description, icon, selected = false, onPress }: OptionRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={label}>
      {({ pressed }) => (
        <View style={[styles.row, selected && styles.rowOn, pressed && !selected && styles.rowPressed]}>
          {icon ? (
            <View style={styles.rowIcon}>
              <LineIcon name={icon} size={iconSizes.sm} color={colors.ink} strokeWidth={2} />
            </View>
          ) : null}
          <View style={styles.rowText}>
            {/* body = 16/24 · caption = 12/16 */}
            <Typography variation="body" style={styles.rowLabel} numberOfLines={1}>
              {label}
            </Typography>
            {description ? (
              <Typography variation="caption" style={styles.rowDescription}>
                {description}
              </Typography>
            ) : null}
          </View>
          {selected ? <LineIcon name="check" size={iconSizes.sm} color={colors.ink} strokeWidth={2} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/**
 * Brand (075) on add and edit listing: a select row that opens a sheet with a
 * search box, two fixed choices — "Unbranded / Local" and "Other — type the
 * brand" — then the sub-category's own brands. Typing also searches every
 * brand. "Other" asks for the name and sends it for approval; the listing
 * uses it straight away.
 */
export function BrandPicker({ subcategoryId, value, onChange, label = "Brand", error, hint }: BrandPickerProps) {
  const { height: windowHeight } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [query, setQuery] = useState("");
  // The sub-category's list, tagged with the sub-category it belongs to.
  const [own, setOwn] = useState<{ forId: string | null; brands: Brand[] } | null>(null);
  // The latest all-brands search, tagged with the words it was for.
  const [found, setFound] = useState<{ forQuery: string; brands: Brand[] } | null>(null);

  useEffect(() => {
    if (!open || own?.forId === subcategoryId) return;
    let active = true;
    getBrandOptions(subcategoryId).then((brands) => {
      if (active) setOwn({ forId: subcategoryId, brands: brands ?? [] });
    });
    return () => {
      active = false;
    };
  }, [open, subcategoryId, own?.forId]);

  const term = cleanName(query);
  useEffect(() => {
    if (!open || !term) return;
    let active = true;
    const timer = setTimeout(() => {
      searchBrands(term).then((brands) => {
        if (active) setFound({ forQuery: term, brands });
      });
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, term]);

  const ownBrands = own?.forId === subcategoryId ? own.brands : null;
  const searchDone = !term || found?.forQuery === term;
  const brands = mergeBrandResults(ownBrands ?? [], term, found?.forQuery === term ? found.brands : []);
  const loading = ownBrands === null || !searchDone;

  const close = () => {
    setOpen(false);
    setTyping(false);
    setQuery("");
  };
  const pick = (choice: Parameters<typeof onChange>[0]) => {
    onChange(choice);
    close();
  };

  const pending = value?.kind === "brand" && value.pending;
  const valueLabel =
    value?.kind === "unbranded"
      ? UNBRANDED_LABEL
      : value?.kind === "brand"
        ? pending
          ? `${value.name} (waiting for approval)`
          : value.name
        : undefined;
  const note = error ? undefined : pending ? PENDING_NOTE : hint;

  const header = (
    <View>
      <OptionRow
        label={UNBRANDED_LABEL}
        description="No brand name, or made by a local tailor or shop."
        icon="tag"
        selected={value?.kind === "unbranded"}
        onPress={() => pick({ kind: "unbranded" })}
      />
      <OptionRow
        label="Other — type the brand"
        description="Not in the list? Add it."
        icon="plus"
        onPress={() => setTyping(true)}
      />
      <Typography variation="label" style={styles.section}>
        {term ? "Brands" : ownBrands && ownBrands.length > 0 ? "Brands for this sub-category" : "Type to search all brands"}
      </Typography>
    </View>
  );

  return (
    <View>
      <SelectTrigger
        label={label}
        placeholder="Pick the brand"
        valueLabel={valueLabel}
        errorMessage={error}
        onPress={() => setOpen(true)}
        accessibilityLabel={valueLabel ? `${label}, ${valueLabel}` : `${label}, pick the brand`}
      />
      {note ? (
        <Typography variation="caption" style={styles.note}>
          {note}
        </Typography>
      ) : null}

      <BottomSheet
        visible={open}
        onClose={close}
        title={typing ? "Add a brand" : "Pick the brand"}
        height={windowHeight * 0.8}
        scrollable={false}
        padded={false}
      >
        {typing ? (
          <View style={styles.typing}>
            <Pressable
              onPress={() => setTyping(false)}
              accessibilityRole="button"
              accessibilityLabel="Back to brands"
              hitSlop={8}
              style={styles.back}
            >
              <LineIcon name="chevron-left" size={iconSizes.sm} color={colors.inkSoft} strokeWidth={2} />
              <Typography variation="label" style={styles.backLabel}>
                Back to brands
              </Typography>
            </Pressable>
            <SuggestNameForm
              kind="brand"
              label="Brand name"
              placeholder="e.g. Goldstar"
              initialName={term}
              submitLabel="Use this brand"
              note="Your listing shows this brand now. It joins the brand list once our team checks it."
              onSubmit={async (name) => {
                const row = await suggestBrand(name, subcategoryId);
                pick({ kind: "brand", id: row.id, name: row.name, pending: row.status !== "approved" });
              }}
            />
          </View>
        ) : (
          <>
            <View style={styles.search}>
              <SearchInput value={query} onChangeText={setQuery} placeholder="Search brands" clearable autoCorrect={false} />
            </View>
            <FlatList
              data={brands}
              keyExtractor={(brand) => brand.id}
              renderItem={({ item }) => (
                <OptionRow
                  label={item.name}
                  selected={value?.kind === "brand" && value.id === item.id}
                  onPress={() => pick({ kind: "brand", id: item.id, name: item.name })}
                />
              )}
              ListHeaderComponent={header}
              ListEmptyComponent={
                loading ? (
                  <ActivityIndicator color={colors.ink} style={styles.empty} />
                ) : term ? (
                  <Typography variation="body-sm" style={styles.emptyText}>
                    {`No brand called "${term}". Tap Other to add it.`}
                  </Typography>
                ) : undefined
              }
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            />
          </>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: spacing.sm, color: colors.inkFaint },
  search: { paddingHorizontal: 20, paddingBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  rowOn: { backgroundColor: alpha(colors.amber, 0.15) },
  rowPressed: { backgroundColor: colors.canvas },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  rowText: { flex: 1 },
  rowLabel: { color: colors.ink },
  rowDescription: { color: colors.inkFaint },
  section: {
    marginTop: spacing.md,
    marginBottom: 4,
    paddingHorizontal: 12,
    color: colors.inkFaint,
    fontFamily: fonts.semibold,
  },
  empty: { marginTop: 24 },
  emptyText: { marginTop: 16, paddingHorizontal: 12, color: colors.inkFaint },
  typing: { paddingHorizontal: 20, gap: spacing.md },
  back: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  backLabel: { color: colors.inkSoft },
});
