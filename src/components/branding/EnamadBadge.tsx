import React from 'react';

/**
 * کامپوننت نماد اعتماد الکترونیکی (اینماد)
 *
 * نکته بسیار مهم طبق دستورالعمل اینماد:
 * ۱. کد اینماد باید دقیقاً و بدون تغییر قرار گیرد.
 * ۲. عبارت rel="noopener noreferrer" نباید در تگ <a> وجود داشته باشد تا Referrer به درستی ارسال شود.
 * ۳. به همین دلیل از dangerouslySetInnerHTML استفاده شده است تا خروجی دقیقاً منطبق بر پنل اینماد باشد.
 */
export function EnamadBadge({ className = '' }: { className?: string }) {
  const enamadHtml = `<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=8993814&Code=FX6qZRcmfTMQCLwYZHbalzpt1i0G1Nwv'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=8993814&Code=FX6qZRcmfTMQCLwYZHbalzpt1i0G1Nwv' alt='' style='cursor:pointer' code='FX6qZRcmfTMQCLwYZHbalzpt1i0G1Nwv'></a>`;

  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <div
        className="inline-flex items-center justify-center p-2 rounded-2xl bg-white shadow-sm border border-brand-100/60 hover:shadow-md transition-shadow"
        dangerouslySetInnerHTML={{ __html: enamadHtml }}
      />
      <span className="mt-1 text-[11px] font-medium text-brand-400">
        نماد اعتماد الکترونیکی (اینماد)
      </span>
    </div>
  );
}
