import { LineIcon } from "@/components/_atomic/atoms";
import { FactsTable, ListGroup, ListRow } from "@/components/_atomic/molecules";
import { ImageViewer } from "@/components/ui/ImageViewer/ImageViewer";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius, spacing } from "@/constants/tokens";
import { Image } from "expo-image";
import React, { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { linkLabel } from "../VerifyStoreScreen/verificationModels";
import type { SubmittedDocumentsProps } from "./SubmittedDocuments.types";

/**
 * "What you sent": the document photos as tiles that open full screen, the
 * details as a facts table, and the social link. An Edit link reopens the
 * form until the request is approved; after that it reads Locked.
 */
export function SubmittedDocuments({ documents, facts, link, locked, onEdit }: SubmittedDocumentsProps) {
  const [viewing, setViewing] = useState<number | null>(null);
  const sent = documents.filter((doc): doc is { label: string; uri: string } => !!doc.uri);
  const shortLink = linkLabel(link);

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        {/* overline = 11/14 bold caps, as on ListGroup */}
        <Typography variation="overline" style={styles.label} accessibilityRole="header">
          What you sent
        </Typography>
        {locked ? (
          <View style={styles.locked}>
            <LineIcon name="lock" size={13} color={colors.inkFaint} strokeWidth={2} />
            <Typography variation="caption" style={styles.label}>
              Locked
            </Typography>
          </View>
        ) : (
          <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button" accessibilityLabel="Edit what you sent">
            <Typography variation="label" style={styles.edit}>
              Edit
            </Typography>
          </Pressable>
        )}
      </View>

      <View style={styles.tiles}>
        {documents.map((doc) => {
          const index = doc.uri ? sent.findIndex((s) => s.uri === doc.uri) : -1;
          return (
            <Pressable
              key={doc.label}
              style={styles.tileSlot}
              disabled={index < 0}
              onPress={() => setViewing(index)}
              accessibilityRole="imagebutton"
              accessibilityLabel={doc.uri ? `View ${doc.label}` : `${doc.label} not sent`}
            >
              {({ pressed }) => (
                <View style={[styles.tile, pressed && styles.tilePressed]}>
                  {doc.uri ? (
                    <>
                      <Image source={{ uri: doc.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                      <View style={styles.zoom}>
                        <LineIcon name="eye" size={14} color={colors.ink} strokeWidth={2} />
                      </View>
                    </>
                  ) : (
                    <View style={styles.missing}>
                      <LineIcon name="cloud-up" size={20} color={colors.inkFaint} />
                      <Typography variation="caption" style={styles.label}>
                        Not sent
                      </Typography>
                    </View>
                  )}
                  <View style={styles.caption}>
                    <Typography variation="caption" style={styles.captionText} numberOfLines={1}>
                      {doc.label}
                    </Typography>
                  </View>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <FactsTable facts={facts} />

      {link && shortLink ? (
        <ListGroup>
          <ListRow
            icon="globe"
            label="Social link"
            value={shortLink}
            onPress={() => Linking.openURL(/^https?:\/\//i.test(link) ? link : `https://${link}`).catch(() => {})}
          />
        </ListGroup>
      ) : null}

      <ImageViewer
        visible={viewing !== null}
        images={sent.map((doc) => doc.uri)}
        initialIndex={viewing ?? 0}
        onClose={() => setViewing(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter + 4,
  },
  label: { color: colors.inkFaint },
  edit: { color: colors.caramel },
  locked: { flexDirection: "row", alignItems: "center", gap: 4 },
  tiles: { flexDirection: "row", gap: 12 },
  tileSlot: { flex: 1 },
  tile: {
    aspectRatio: 4 / 3,
    borderRadius: radius.img,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvasSunk,
    overflow: "hidden",
  },
  tilePressed: { opacity: 0.85 },
  zoom: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(colors.white, 0.92),
  },
  missing: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4 },
  caption: {
    position: "absolute",
    left: 8,
    bottom: 8,
    maxWidth: "85%",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.ink, 0.72),
  },
  captionText: { color: colors.white },
});
