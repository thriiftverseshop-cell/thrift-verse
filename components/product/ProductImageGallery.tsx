import { Carousel } from "@/components/ui/Carousel";
import { ImageViewer } from "@/components/ui/ImageViewer/ImageViewer";
import { getProductImageUrl } from "@/lib/storage-helpers";
import React, { useMemo, useState } from "react";
import { Dimensions, Image, Pressable, View } from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface Props {
  images: string[];
}

export function ProductImageGallery({ images }: Props) {
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const resolvedUris = useMemo(
    () => images.map((img) => getProductImageUrl(img)),
    [images],
  );

  const carouselData = resolvedUris.map((uri, i) => ({
    id: String(i),
    uri,
  }));

  const openViewer = (index: number) => {
    setViewerIndex(index);
    setViewerVisible(true);
  };

  return (
    <View className="pt-4">
      <Carousel
        data={carouselData}
        itemWidth={SCREEN_WIDTH * 0.85}
        itemHeight={SCREEN_WIDTH * 0.85 * 1.25}
        autoPlayInterval={0}
        showDots={images.length > 1}
        snapToAlignment="center"
        renderItem={(item, index) => (
          <Pressable
            onPress={() => openViewer(index)}
            accessibilityRole="imagebutton"
            accessibilityLabel="View image fullscreen"
            style={{ width: "100%", height: "100%" }}
          >
            <Image
              source={{ uri: item.uri }}
              style={{ width: "100%", height: "100%", borderRadius: 16 }}
              resizeMode="cover"
            />
          </Pressable>
        )}
      />

      <ImageViewer
        visible={viewerVisible}
        images={resolvedUris}
        initialIndex={viewerIndex}
        onClose={() => setViewerVisible(false)}
      />
    </View>
  );
}
