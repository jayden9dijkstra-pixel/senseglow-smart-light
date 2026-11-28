import { useState } from "react";
import { Link } from "react-router-dom";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { boxContents, productQuestions } from "@/lib/productQuestions";
import { trackSiteEvent } from "@/lib/siteAnalytics";
import { useOfferDate } from "@/hooks/useOfferDate";
import { useI18n } from "@/i18n/I18nProvider";

export function ProductQuestions({ descriptionHtml }: { descriptionHtml?: string }) {
  const now = useOfferDate();
  const { locale, localizePath } = useI18n();
  const [opened, setOpened] = useState<string[]>([]);
  const faqs = productQuestions(descriptionHtml, now, locale);
  const contents = boxContents(descriptionHtml);
  return (
    <section id="vragen" className="scroll-mt-24 space-y-2">
      <h2 className="text-xl font-semibold text-foreground">Veelgestelde vragen</h2>
      <Accordion type="multiple" value={opened} onValueChange={(next) => {
        for (const id of next) if (!opened.includes(id)) void trackSiteEvent("faq_open", { questionId: id });
        setOpened(next);
      }} className="divide-y divide-foreground/10 border-y border-foreground/10">
        {faqs.map((f) => (
          <AccordionItem key={f.id} value={f.id} className="border-0">
            <AccordionTrigger className="min-h-12 py-4 text-left text-lg font-semibold hover:no-underline">{f.question}</AccordionTrigger>
            <AccordionContent className="pb-4 text-[17px] leading-relaxed text-foreground">
              {f.answer}
              {f.returnsLink && <Link to={localizePath("/retourneren")} onClick={() => void trackSiteEvent("returns_info_click")} className="ml-1 inline-flex min-h-11 items-center text-primary underline">Retourbeleid bekijken</Link>}
            </AccordionContent>
          </AccordionItem>
        ))}
        {contents.length > 0 && <AccordionItem value="in-the-box" className="border-0">
          <AccordionTrigger className="min-h-12 py-4 text-left text-lg font-semibold hover:no-underline">In de doos</AccordionTrigger>
          <AccordionContent className="pb-4 text-[17px] leading-relaxed text-foreground"><ul className="list-disc pl-5">{contents.map((s) => <li key={s}>{s}</li>)}</ul></AccordionContent>
        </AccordionItem>}
      </Accordion>
    </section>
  );
}