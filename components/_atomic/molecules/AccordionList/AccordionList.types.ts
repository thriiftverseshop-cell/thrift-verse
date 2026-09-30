export interface AccordionItem {
  id: string;
  question: string;
  answer: string;
}

export interface AccordionListProps {
  items: AccordionItem[];
}
