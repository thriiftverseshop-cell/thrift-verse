import { FilterGroup, SelectableChip } from "@/components/_atomic/molecules";
import { CATEGORY_ICONS } from "@/components/buyer-home/HomeCategories";
import { CLOTHING_SIZES } from "@/lib/size-preference";
import { asksClothingSize, asksShoeSize, PICKABLE_CATEGORIES, SHOE_SIZES } from "@/lib/shopping-preferences";
import React from "react";
import type { ShoppingPicksFormProps } from "./ShoppingPicksForm.types";

/**
 * The picks themselves, one tap each: category chips (several), then one
 * clothing size and one EU shoe size (tap again to clear). A size row shows
 * only while its category is picked, or nothing is. Used by the Home sheet
 * and the Settings screen.
 */
export function ShoppingPicksForm({ picks, onChange }: ShoppingPicksFormProps) {
  const { categories } = picks;

  return (
    <>
      <FilterGroup label="I shop for">
        {PICKABLE_CATEGORIES.map((category) => {
          const on = categories.includes(category);
          return (
            <SelectableChip
              key={category}
              role="checkbox"
              label={category}
              icon={CATEGORY_ICONS[category]}
              selected={on}
              onPress={() =>
                onChange({
                  ...picks,
                  categories: on
                    ? categories.filter((c) => c !== category)
                    : PICKABLE_CATEGORIES.filter((c) => c === category || categories.includes(c)),
                })
              }
            />
          );
        })}
      </FilterGroup>

      {asksClothingSize(categories) ? (
        <FilterGroup label="Clothes size">
          {CLOTHING_SIZES.map((size) => (
            <SelectableChip
              key={size}
              label={size}
              selected={picks.clothingSize === size}
              onPress={() => onChange({ ...picks, clothingSize: picks.clothingSize === size ? null : size })}
              accessibilityLabel={`Clothing size ${size}`}
            />
          ))}
        </FilterGroup>
      ) : null}

      {asksShoeSize(categories) ? (
        <FilterGroup label="Shoe size · EU">
          {SHOE_SIZES.map((size) => (
            <SelectableChip
              key={size}
              label={size}
              selected={picks.shoeSize === size}
              onPress={() => onChange({ ...picks, shoeSize: picks.shoeSize === size ? null : size })}
              accessibilityLabel={`Shoe size EU ${size}`}
            />
          ))}
        </FilterGroup>
      ) : null}
    </>
  );
}
