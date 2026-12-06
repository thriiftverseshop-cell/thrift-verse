import { suggestSubcategory as sendSubcategory } from "@/lib/brand-api";
import {
  authenticityProblem,
  brandColumns,
  brandProblem,
  brandRequired,
  brandsReady,
  type BrandChoice,
  type OriginalAnswer,
} from "@/lib/brands";
import type { Category } from "@/lib/types/database";
import { subcategoryAdded } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { useCallback, useState } from "react";

/**
 * The Brand field, "Is it original?" and the "Other…" sub-category (075) for
 * add and edit listing. Before 075 is applied `ready` is false: the forms
 * hide the fields and `columns()` adds nothing to the save.
 */
export function useListingBrand(category: Category | undefined, isNewListing: boolean) {
  const dispatch = useAppDispatch();
  const [choice, setChoice] = useState<BrandChoice>(null);
  const [answer, setAnswer] = useState<OriginalAnswer | null>(null);
  const [brandError, setBrandError] = useState<string | undefined>(undefined);
  const [answerError, setAnswerError] = useState<string | undefined>(undefined);
  const ready = brandsReady(category);

  /** Back to empty, or to a listing's saved answers. */
  const reset = useCallback((nextChoice: BrandChoice = null, nextAnswer: OriginalAnswer | null = null) => {
    setChoice(nextChoice);
    setAnswer(nextAnswer);
    setBrandError(undefined);
    setAnswerError(undefined);
  }, []);

  /** Flags what's missing; true when the brand fields are fine. */
  const validate = (): boolean => {
    const brand = brandProblem(category, choice, isNewListing);
    const original = authenticityProblem(category, choice, answer);
    setBrandError(brand);
    setAnswerError(original);
    return !brand && !original;
  };

  /**
   * Sends a typed sub-category for approval and adds it to this seller's
   * chips. Resolves to its id; throws an Error with a message to show.
   */
  const suggestSubcategory = async (name: string): Promise<string> => {
    if (!category) throw new Error("Pick a category first");
    const row = await sendSubcategory(category.id, name);
    dispatch(
      subcategoryAdded({
        id: row.id,
        category_id: category.id,
        name: row.name,
        slug: "",
        icon: null,
        sort_order: Number.MAX_SAFE_INTEGER,
        is_active: row.status === "approved",
        status: row.status,
      }),
    );
    return row.id;
  };

  return {
    /** 075 is applied: show the brand fields and the "Other…" sub-category chip. */
    ready,
    /** The label says "(optional)" when this is false. */
    required: brandRequired(category, isNewListing),
    choice,
    setChoice: (next: BrandChoice) => {
      setChoice(next);
      if (next) setBrandError(undefined);
      if (next?.kind !== "brand") setAnswerError(undefined);
    },
    answer,
    setAnswer: (next: OriginalAnswer) => {
      setAnswer(next);
      setAnswerError(undefined);
    },
    brandError,
    answerError,
    reset,
    validate,
    /** brand_id + authenticity for the insert/update — nothing before 075. */
    columns: () => brandColumns(category, choice, answer),
    suggestSubcategory,
  };
}
