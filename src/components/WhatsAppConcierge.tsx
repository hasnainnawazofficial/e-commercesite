import { useState } from 'react';
import { MessageCircle, X, ArrowUpRight } from 'lucide-react';

interface WhatsAppConciergeProps {
  whatsappNumber: string;
}

export function WhatsAppConcierge({ whatsappNumber }: WhatsAppConciergeProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(
    'Hello Véron Genève Concierge, I would like assistance selecting a timepiece.'
  );

  const digitsOnly = whatsappNumber.replace(/[^0-9]/g, '');
  const href = `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {open && (
        <div className="mb-3 w-72 sm:w-80 bg-[#0A0A0B] text-[#FAF9F6] border border-[#C8A253]/40 shadow-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs uppercase tracking-[0.16em] text-[#C8A253] font-semibold">
              Horology Concierge
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp concierge"
              className="p-1 text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-zinc-300 mb-3">
            Speak directly with a Geneva watch specialist via WhatsApp.
          </p>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label="WhatsApp inquiry message"
            className="w-full p-2.5 bg-[#141416] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C8A253] mb-3"
          />
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#C8A253] text-[#0A0A0B] text-xs font-semibold tracking-wider uppercase hover:bg-[#D8B464] transition-colors"
          >
            <span>Open WhatsApp Chat</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Contact Concierge on WhatsApp"
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A0A0B] text-[#FAF9F6] border border-[#C8A253]/50 shadow-lg hover:bg-[#141416] transition-colors text-xs font-medium tracking-wider uppercase"
      >
        <MessageCircle className="w-4 h-4 text-[#C8A253]" />
        <span className="hidden sm:inline">WhatsApp Concierge</span>
      </button>
    </div>
  );
}
