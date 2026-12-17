import { Mail } from "lucide-react";
import { renderLinkedText } from "@/lib/platform/linkedText";

/**
 * The contact line that closes a public run screen.
 *
 * A form may write its own footer (Workflow → Footer); when it has none, the
 * default Future Studio contact line is shown unchanged.
 *
 * Extracted from the public submit page.
 */
export default function ContactFooter({ className = "text-center pt-8 border-t border-slate-800", text = "" }) {
  if (text) {
    return (
      <div className={className}>
        <p
          className="text-[10px] font-medium leading-relaxed text-slate-500 [&_a]:text-slate-300 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-orange-400"
          dangerouslySetInnerHTML={{ __html: renderLinkedText(text) }}
        />
      </div>
    );
  }

  return (
    <div className={className}>
      <a
        href="mailto:info@futurestudio.bj"
        className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-500 hover:text-orange-400 transition-colors"
      >
        <Mail className="w-3 h-3" /> info@futurestudio.bj
      </a>
    </div>
  );
}
