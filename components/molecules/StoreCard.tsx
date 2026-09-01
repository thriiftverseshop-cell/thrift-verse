import { ChevronRightIcon } from "@/components/icons";
import { Profile } from "@/lib/types/database";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, fonts } from "@/constants/tokens";

interface StoreCardProps {
  store: Profile;
  onPress?: () => void;
}

function StoreCardBase({ store, onPress }: StoreCardProps) {
  const router = useRouter();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push(`/store/${store.id}`);
    }
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.container}>
        {/* Store Image */}
        <View style={styles.imageContainer}>
          {store.profile_image ? (
            <Image
              source={{ uri: store.profile_image }}
              // Reset view content on list recycling so a previous store's
              // image never lingers/stacks behind the new one.
              recyclingKey={store.profile_image}
              style={styles.image}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
          ) : (
            <View style={styles.placeholderImage}>
              <Text style={styles.placeholderText}>
                {store.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        {/* Store Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.name} numberOfLines={1}>
            {store.name}
          </Text>
          <Text style={styles.username} numberOfLines={1}>
            @{store.store_username}
          </Text>
          {store.bio && (
            <Text style={styles.bio} numberOfLines={1}>
              {store.bio}
            </Text>
          )}
        </View>

        {/* Arrow Icon */}
        <View style={styles.arrowContainer}>
          <ChevronRightIcon width={18} height={18} color={colors.inkFaint} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const StoreCard = React.memo(StoreCardBase);

export default StoreCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.canvasSunk,
    marginBottom: 10,
  },
  container: {
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  imageContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    marginRight: 12,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.canvasSunk,
    justifyContent: "center",
    alignItems: "center",
  },
  placeholderText: {
    fontSize: 20,
    fontFamily: fonts.bold,
    color: colors.inkFaint,
  },
  infoContainer: {
    flex: 1,
    marginRight: 8,
  },
  name: {
    fontSize: 15,
    fontFamily: fonts.bold,
    color: colors.ink,
    marginBottom: 2,
  },
  username: {
    fontSize: 13,
    fontFamily: fonts.medium,
    color: colors.inkSoft,
  },
  bio: {
    fontSize: 13,
    fontFamily: fonts.regular,
    color: colors.inkFaint,
    marginTop: 2,
  },
  arrowContainer: {
    padding: 4,
  },
});
