import { Check } from 'lucide-react';

import { PLANS, checkoutUrl, contactAddress } from '../lib/plans.js';
import { useI18n } from '../i18n.jsx';
import { Button } from './ui/button.jsx';
import { Card } from './ui/card.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog.jsx';

/**
 * What the product costs and how to buy it. The CTAs read the deployment's
 * checkout links; when none is configured they are disabled with a plain
 * explanation rather than a dead link or a fake purchase flow.
 */
export default function PricingModal({ open, onClose }) {
  const { copy } = useI18n();
  const reportUrl = checkoutUrl('report');
  const institutionalUrl = checkoutUrl('institutional');
  const mail = contactAddress();

  const priceLabel = (plan) => {
    if (plan.price === 0) return copy.pricing.free;
    if (plan.price === null) return copy.pricing.custom;
    return `$${plan.price}`;
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="flex max-h-[88vh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="text-lg font-semibold">{copy.pricing.title}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="grid gap-3 md:grid-cols-3">
            {PLANS.map((plan) => {
              const text = copy.pricing.plans[plan.id];
              return (
                <Card
                  key={plan.id}
                  className={`flex flex-col gap-2 p-4 ${plan.id === 'report' ? 'border-sky-400/40' : ''}`}
                >
                  <h3 className="text-sm font-semibold text-foreground">{text.name}</h3>
                  <p className="font-mono text-2xl text-foreground">{priceLabel(plan)}</p>
                  <p className="text-[11px] text-muted-foreground">{text.tagline}</p>
                  <ul className="flex-1 space-y-1">
                    {text.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-1.5 text-[12px] text-foreground/80">
                        <Check className="mt-0.5 size-3 shrink-0 text-emerald-400" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  {plan.id === 'map' && (
                    <Button variant="outline" onClick={onClose}>
                      {copy.pricing.openMap}
                    </Button>
                  )}

                  {plan.id === 'report' && (
                    reportUrl ? (
                      <Button render={<a href={reportUrl} target="_blank" rel="noopener noreferrer" />}>
                        {copy.pricing.buy}
                      </Button>
                    ) : (
                      <>
                        <Button disabled>{copy.pricing.buy}</Button>
                        <p className="text-[10px] text-muted-foreground">{copy.pricing.checkoutUnavailable}</p>
                      </>
                    )
                  )}

                  {plan.id === 'institutional' && (
                    institutionalUrl ? (
                      <Button variant="outline" render={<a href={institutionalUrl} target="_blank" rel="noopener noreferrer" />}>
                        {copy.pricing.contact}
                      </Button>
                    ) : mail ? (
                      <Button variant="outline" render={<a href={`mailto:${mail}`} />}>
                        {copy.pricing.contact}
                      </Button>
                    ) : (
                      <>
                        <Button variant="outline" disabled>{copy.pricing.contact}</Button>
                        <p className="text-[10px] text-muted-foreground">{copy.pricing.contactUnavailable}</p>
                      </>
                    )
                  )}
                </Card>
              );
            })}
          </div>

          <p className="mt-4 text-[11px] text-muted-foreground">{copy.pricing.note}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
