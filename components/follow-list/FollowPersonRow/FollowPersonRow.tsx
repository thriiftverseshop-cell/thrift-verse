import { StoreResultRow } from "@/components/_atomic/molecules";
import { personMeta } from "@/lib/follow-model";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import React from "react";
import type { FollowPersonRowProps } from "./FollowPersonRow.types";

/** One person in a Followers or Following list, on the row Explore already uses for stores. */
export function FollowPersonRow({ person, following, isSelf, onToggleFollow, onPress }: FollowPersonRowProps) {
  return (
    <StoreResultRow
      name={person.name || (person.username ? `@${person.username}` : "Thriftverse member")}
      avatarUri={person.avatar ? getProfileImageUrl(person.avatar) : null}
      verified={person.verified}
      meta={personMeta(person)}
      following={following}
      followsYou={person.followsYou}
      onToggleFollow={isSelf ? undefined : onToggleFollow}
      onPress={onPress}
    />
  );
}
