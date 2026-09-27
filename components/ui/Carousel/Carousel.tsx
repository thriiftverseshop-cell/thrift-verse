import React, { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";
import { colors } from "@/constants/tokens";

interface CarouselItem {
  id: string;
  [key: string]: any;
}

interface CarouselProps<T extends CarouselItem = CarouselItem> {
  data: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  itemWidth?: number;
  itemHeight?: number;
  /** Gap after each slide. Default 16. */
  itemSpacing?: number;
  /** Horizontal padding around the whole row. Default 16. */
  contentInset?: number;
  /**
   * "page" (default): native paging by viewport width — full-width slides.
   * "item": snaps slide by slide (itemWidth + itemSpacing), so slides narrower
   * than the screen with an inset still land aligned.
   */
  snapMode?: "page" | "item";
  autoPlayInterval?: number;
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
  showDots?: boolean;
  dotsContainerClassName?: string;
  /** e.g. absolute positioning to lay the dots over the slides. */
  dotsContainerStyle?: StyleProp<ViewStyle>;
  activeDotStyle?: StyleProp<ViewStyle>;
  inactiveDotStyle?: StyleProp<ViewStyle>;
  onItemChange?: (index: number) => void;
  snapToAlignment?: "start" | "center" | "end";
  decelerationRate?: number | "fast" | "normal";
}

const { width: screenWidth } = Dimensions.get("window");

/**
 * Carousel Component
 *
 * A reusable carousel component with auto-play and swipe functionality.
 * Features:
 * - Horizontal scrolling/swiping
 * - Auto-play with configurable interval (default 3 seconds)
 * - Pagination dots
 * - Customizable item renderer
 * - iOS and Android compatible
 *
 * @example
 * ```tsx
 * <Carousel
 *   data={items}
 *   renderItem={(item) => (
 *     <View className="bg-white rounded-lg">
 *       <Image source={{ uri: item.image }} className="w-full h-48" />
 *       <Text className="p-4">{item.title}</Text>
 *     </View>
 *   )}
 *   itemHeight={200}
 *   autoPlayInterval={3000}
 *   showDots
 * />
 * ```
 */
export function Carousel<T extends CarouselItem = CarouselItem>({
  data,
  renderItem,
  itemWidth = screenWidth - 32,
  itemHeight = 200,
  itemSpacing = 16,
  contentInset = 16,
  snapMode = "page",
  autoPlayInterval = 3000,
  containerClassName,
  containerStyle,
  showDots = true,
  dotsContainerClassName,
  dotsContainerStyle,
  activeDotStyle,
  inactiveDotStyle,
  onItemChange,
  snapToAlignment = "start",
  decelerationRate = "fast",
}: CarouselProps<T>) {
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const autoPlayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Auto-play holds off while a finger is on the row, so it never yanks a swipe.
  const draggingRef = useRef(false);
  const stride = itemWidth + itemSpacing;

  const scrollToSlide = (index: number) => {
    if (snapMode === "item") {
      flatListRef.current?.scrollToOffset({ offset: index * stride, animated: true });
    } else {
      flatListRef.current?.scrollToIndex({ index, animated: true });
    }
  };

  // Handle scroll event
  const handleScroll = (event: any) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / stride);

    if (index !== currentIndex && index < data.length) {
      setCurrentIndex(index);
      onItemChange?.(index);
    }
  };

  // Auto-play carousel
  useEffect(() => {
    if (autoPlayInterval === 0 || data.length <= 1) return;

    const startAutoPlay = () => {
      autoPlayTimerRef.current = setInterval(() => {
        if (draggingRef.current) return;
        scrollToSlide((currentIndex + 1) % data.length);
      }, autoPlayInterval);
    };

    startAutoPlay();

    return () => {
      if (autoPlayTimerRef.current) {
        clearInterval(autoPlayTimerRef.current);
      }
    };
  }, [currentIndex, autoPlayInterval, data.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View className={containerClassName} style={containerStyle}>
      {/* Carousel */}
      <FlatList
        ref={flatListRef}
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <View
            style={{
              width: itemWidth,
              height: itemHeight,
              marginRight: itemSpacing,
              justifyContent: "center",
            }}
          >
            {renderItem(item, index)}
          </View>
        )}
        horizontal
        pagingEnabled={snapMode === "page"}
        snapToInterval={snapMode === "item" ? stride : undefined}
        disableIntervalMomentum={snapMode === "item"}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        onScrollBeginDrag={() => {
          draggingRef.current = true;
        }}
        onScrollEndDrag={() => {
          draggingRef.current = false;
        }}
        snapToAlignment={snapToAlignment}
        decelerationRate={decelerationRate}
        contentContainerStyle={{
          paddingHorizontal: contentInset,
        }}
      />

      {/* Pagination Dots */}
      {/* `data.length > 0`, not `data?.length &&` — a bare 0 renders as text and crashes. */}
      {showDots && data.length > 0 && (
        <View
          className={
            dotsContainerClassName ||
            "flex-row justify-center items-center gap-2 mt-4"
          }
          style={dotsContainerStyle}
        >
          {data.map((_, index) => (
            <Pressable
              key={index}
              style={[
                {
                  borderRadius: 4,
                  backgroundColor:
                    index === currentIndex ? colors.ink : colors.lineStrong,
                },
                index === currentIndex
                  ? activeDotStyle || {
                      width: 32,
                      height: 10,
                    }
                  : inactiveDotStyle || {
                      width: 10,
                      height: 10,
                    },
              ]}
              onPress={() => scrollToSlide(index)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default Carousel;
